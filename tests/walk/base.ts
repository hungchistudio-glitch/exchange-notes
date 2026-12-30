import { createHash } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { Duplex } from "node:stream";

import type { PGlite, Transaction } from "@electric-sql/pglite";

import { NotKnown, callable, called, ordered, quoted, readCatalogue, wanted, where } from "./questions.ts";

/* =========================================================
   A stand-in for Supabase, over the app's own database (Chi, 2026-12-29)

   The app is walked by a made-up reader, who needs somewhere to be signed in
   and something to read. The tables, the rules about who may see which row
   and every function are the real ones: Postgres made from
   supabase/migrations (tests/helpers/chainDatabase.ts). This is only the
   door in front of it: as much of PostgREST, Auth, Storage and Realtime as
   the app uses.

   What it is asked and cannot answer is written down in `unknown`, and the
   walk fails on it. A page that calls a function no migration makes is
   exactly what this is here to catch, before a reader does.
   ========================================================= */

export const SERVICE_KEY = "walk-service-key";

type Who = { role: "anon" | "authenticated" | "service_role"; sub: string | null; claims: string };
type Failure = { code?: string; message?: string; detail?: string; hint?: string };

/** As PostgREST answers a database's error; anything else is the asker's own (400). */
const STATUS: Record<string, number> = { "42501": 403, "23503": 409, "23505": 409, "42883": 404, "42P01": 404, "57014": 500 };

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** What the app keeps in its cookie for someone signed in. Nothing checks the signature: this never leaves the machine. */
export function sessionFor(id: string, email: string) {
  const now = Math.floor(Date.now() / 1000);
  const token = [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: id, aud: "authenticated", role: "authenticated", iat: now, exp: now + 86_400, session_id: id, email }), encode("walk")].join(".");
  return {
    access_token: token, token_type: "bearer", expires_in: 86_400, expires_at: now + 86_400, refresh_token: id,
    user: { id, aud: "authenticated", role: "authenticated", email, app_metadata: { provider: "google" }, user_metadata: {}, created_at: "2026-09-01T00:00:00Z" },
  };
}

/** The cookies of someone signed in, as @supabase/ssr writes them: under the database's own name, in pieces of 3,180. */
export function sessionCookies(id: string, email: string): [name: string, value: string][] {
  const session = `base64-${encode(sessionFor(id, email))}`;
  const pieces = session.match(/.{1,3180}/g)!;
  return pieces.map((piece, i) => [pieces.length > 1 ? `sb-127-auth-token.${i}` : "sb-127-auth-token", piece]);
}

function whoAsks(request: IncomingMessage): Who {
  const token = (request.headers.authorization ?? "").replace(/^Bearer /, "");
  if (token === SERVICE_KEY) return { role: "service_role", sub: null, claims: JSON.stringify({ role: "service_role" }) };
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    if (claims.role === "authenticated") return { role: "authenticated", sub: claims.sub, claims: JSON.stringify(claims) };
  } catch {
    // No reader: the publishable key, or nothing at all.
  }
  return { role: "anon", sub: null, claims: JSON.stringify({ role: "anon" }) };
}

const PICTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="240" height="240" fill="#2a5bd7"/><circle cx="120" cy="96" r="44" fill="#e9eef4"/><path d="M30 240c10-70 60-90 90-90s80 20 90 90z" fill="#e9eef4"/></svg>`;

/** `door` answers what is asked outside Supabase's own addresses, if it knows it (walk.ts, --stay). */
export async function openBase(db: PGlite, port: number, door?: (url: URL, response: ServerResponse) => boolean) {
  const catalogue = await readCatalogue(db);
  const unknown = new Set<string>();
  /** What the database itself refused, for whoever reads why a page failed. */
  const refused: string[] = [];

  const as = <T>(who: Who, work: (tx: Transaction) => Promise<T>) => db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true), set_config('role', $2, true)", [who.claims, who.role]);
    return work(tx);
  });

  async function rest(request: IncomingMessage, response: ServerResponse, url: URL, body: string) {
    const who = whoAsks(request);
    const query = url.searchParams;
    const prefer = String(request.headers.prefer ?? "");
    const name = decodeURIComponent(url.pathname.replace(/^\/rest\/v1\//, ""));
    const method = request.method ?? "GET";
    const counting = /count=/.test(prefer);

    /** Rows on their way out: one of them where one was asked for. */
    const give = (rows: unknown[], status = 200, total?: number) => {
      if (/pgrst\.object/.test(String(request.headers.accept))) {
        if (rows.length === 1) return answer(response, status, rows[0]);
        return answer(response, 406, { code: "PGRST116", message: "Cannot coerce the result to a single JSON object", details: `The result contains ${rows.length} rows`, hint: null });
      }
      const from = Number(query.get("offset") ?? 0);
      const range = `${rows.length ? `${from}-${from + rows.length - 1}` : "*"}/${total ?? "*"}`;
      return answer(response, status, method === "HEAD" ? undefined : rows, { "content-range": range });
    };

    if (name.startsWith("rpc/")) {
      const args = (method === "POST" ? JSON.parse(body || "{}") : Object.fromEntries([...query].filter(([key]) => key.startsWith("p_")))) as Record<string, unknown>;
      const given = Object.keys(args);
      const fn = callable(catalogue, name.slice(4), given);
      if (!fn) throw new NotKnown(`the function ${name.slice(4)}(${given.join(", ")})`);
      const from = called(fn, given);
      const values = given.length ? [JSON.stringify(args)] : [];
      if (fn.rows && fn.many) {
        const sql = `select row_to_json(p) as row from (select ${wanted(query.get("select"), "", catalogue)} from (select r.* from ${from}) t ${where(query, given)} ${ordered(query)}) p`;
        const { rows } = await as(who, (tx) => tx.query<{ row: unknown }>(sql, values));
        return give(rows.map(({ row }) => row));
      }
      const { rows } = await as(who, (tx) => tx.query<{ value: unknown }>(`select ${fn.nothing ? "null" : `to_json(${fn.rows ? "r" : "r.r"})`} as value from ${from}`, values));
      if (fn.nothing) return answer(response, 204);
      return fn.many ? give(rows.map(({ value }) => value)) : answer(response, 200, rows[0]?.value ?? null);
    }

    if (!catalogue.tables.has(name)) throw new NotKnown(`the table ${name}`);
    const table = `public.${quoted(name)}`;
    const back = wanted(query.get("select"), name, catalogue);

    if (method === "GET" || method === "HEAD") {
      return as(who, async (tx) => {
        const { rows } = await tx.query<{ row: unknown }>(`select row_to_json(p) as row from (select ${back} from ${table} t ${where(query)} ${ordered(query)}) p`);
        const total = counting ? (await tx.query<{ n: number }>(`select count(*)::int as n from ${table} t ${where(query)}`)).rows[0].n : undefined;
        return give(rows.map(({ row }) => row), 200, total);
      });
    }

    const change = changeOf(method, table, name, body, query, prefer);
    if (/return=representation/.test(prefer)) {
      const { rows } = await as(who, (tx) => tx.query<{ row: unknown }>(`with changed as (${change.sql} returning ${back}) select row_to_json(changed) as row from changed`, change.values));
      return give(rows.map(({ row }) => row), method === "POST" ? 201 : 200);
    }
    await as(who, (tx) => tx.query(change.sql, change.values));
    return answer(response, method === "POST" ? 201 : 204);
  }

  function changeOf(method: string, table: string, name: string, body: string, query: URLSearchParams, prefer: string) {
    if (method === "DELETE") return { sql: `delete from ${table} t ${where(query)}`, values: [] };
    const sent = JSON.parse(body) as Record<string, unknown> | Record<string, unknown>[];
    const keys = [...new Set([sent].flat().flatMap((row) => Object.keys(row)))].map(quoted);
    const list = keys.join(", ");
    if (method === "PATCH") return { sql: `update ${table} t set (${list}) = (select ${list} from json_populate_record(null::${table}, $1::text::json)) ${where(query)}`, values: [JSON.stringify(sent)] };
    if (method !== "POST") throw new NotKnown(`${method} on ${name}`);
    const key = (query.get("on_conflict")?.split(",") ?? catalogue.tables.get(name)!).map(quoted).join(", ");
    const conflict = /merge-duplicates/.test(prefer) ? `on conflict (${key}) do update set ${keys.map((k) => `${k} = excluded.${k}`).join(", ")}`
      : /ignore-duplicates/.test(prefer) ? `on conflict (${key}) do nothing` : "";
    return { sql: `insert into ${table} as t (${list}) select ${list} from json_populate_recordset(null::${table}, $1::text::json) ${conflict}`, values: [JSON.stringify([sent].flat())] };
  }

  async function auth(request: IncomingMessage, response: ServerResponse, path: string, body: string) {
    if (path.startsWith(".well-known/")) return answer(response, 200, { keys: [] });
    if (path === "logout") return answer(response, 204);
    const id = path === "token" ? JSON.parse(body || "{}").refresh_token : path === "user" ? whoAsks(request).sub : undefined;
    if (id === undefined) throw new NotKnown(`auth/${path}`);
    const { rows: [user] } = await db.query<{ id: string; email: string }>("select id, email from auth.users where id::text = $1", [id ?? ""]);
    if (!user) return answer(response, 401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
    const session = sessionFor(user.id, user.email);
    return answer(response, 200, path === "token" ? session : session.user);
  }

  function storage(request: IncomingMessage, response: ServerResponse, path: string) {
    if (/^object\/(public|authenticated|sign)\//.test(path) && request.method === "GET") {
      response.writeHead(200, { ...open(request), "content-type": "image/svg+xml" });
      return response.end(PICTURE);
    }
    if (/^object\/sign\//.test(path)) return answer(response, 200, { signedURL: `/${path}?token=walk` });
    if (/^object\/list\//.test(path)) return answer(response, 200, []);
    throw new NotKnown(`${request.method} storage/${path}`);
  }

  const open = (request: IncomingMessage) => ({
    "access-control-allow-origin": request.headers.origin ?? "*",
    "access-control-allow-headers": String(request.headers["access-control-request-headers"] ?? "*"),
    "access-control-allow-methods": "GET, HEAD, POST, PATCH, DELETE",
    "access-control-expose-headers": "content-range",
  });
  function answer(response: ServerResponse, status: number, body?: unknown, headers: Record<string, string> = {}) {
    response.writeHead(status, { ...open(response.req), "content-type": "application/json", ...headers });
    response.end(body === undefined ? undefined : JSON.stringify(body));
  }

  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", async () => {
      const url = new URL(request.url ?? "/", "http://walk");
      const [, service, , ...path] = url.pathname.split("/");
      const body = Buffer.concat(chunks).toString();
      try {
        if (request.method === "OPTIONS") return answer(response, 204);
        if (service === "rest") return await rest(request, response, url, body);
        if (service === "auth") return await auth(request, response, path.join("/"), body);
        if (service === "storage") return storage(request, response, path.join("/"));
        if (door?.(url, response)) return;
        throw new NotKnown(url.pathname);
      } catch (error) {
        if (error instanceof NotKnown) {
          unknown.add(error.message);
          return answer(response, 404, { code: "PGRST202", message: `The stand-in does not know ${error.message}.`, details: null, hint: null });
        }
        const { code = "", message, detail = null, hint = null } = error as Failure;
        refused.push(`${request.method} ${url.pathname.replace("/rest/v1/", "")}: ${code} ${message}`);
        return answer(response, STATUS[code] ?? (code ? 400 : 500), { code, message, details: detail, hint });
      }
    });
  });

  server.on("upgrade", talk);
  await new Promise<void>((ready, failed) => server.once("error", failed).listen(port, "127.0.0.1", ready));
  return { unknown, refused, close: () => { server.closeAllConnections(); server.close(); } };
}

/**
 * Realtime, for as long as a page is looked at: every channel is let in and
 * nothing ever happens on it. Without an answer a channel is given up after
 * ten seconds, and the page would say it had lost the connection.
 */
function talk(request: IncomingMessage, socket: Duplex) {
  const accept = createHash("sha1").update(`${request.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64");
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.on("error", () => socket.destroy());
  let held = Buffer.alloc(0);
  socket.on("data", (chunk: Buffer) => {
    held = Buffer.concat([held, chunk]);
    // A browser's frame: two bytes, a longer length if it says so, four of mask, then the text.
    while (held.length >= 6) {
      const short = held[1] & 127;
      const start = short === 126 ? 4 : short === 127 ? 10 : 2;
      if (held.length < start) return;
      const length = short === 126 ? held.readUInt16BE(2) : short === 127 ? Number(held.readBigUInt64BE(2)) : short;
      if (held.length < start + 4 + length) return;
      const mask = held.subarray(start, start + 4);
      const text = Buffer.from(held.subarray(start + 4, start + 4 + length).map((byte, i) => byte ^ mask[i % 4])).toString();
      const kind = held[0] & 15;
      held = held.subarray(start + 4 + length);
      if (kind === 8) return socket.end();
      if (kind === 1) reply(socket, text);
    }
  });
}

function reply(socket: Duplex, text: string) {
  const said = JSON.parse(text);
  const asList = Array.isArray(said);
  const [join, ref, topic, event, payload] = asList ? said : [said.join_ref, said.ref, said.topic, said.event, said.payload];
  const changes = event === "phx_join" ? { postgres_changes: (payload?.config?.postgres_changes ?? []).map((change: object, i: number) => ({ ...change, id: i + 1 })) } : {};
  const answer = { status: "ok", response: changes };
  const out = Buffer.from(JSON.stringify(asList ? [join, ref, topic, "phx_reply", answer] : { join_ref: join, ref, topic, event: "phx_reply", payload: answer }));
  const head = out.length < 126 ? Buffer.from([129, out.length]) : Buffer.from([129, 126, out.length >> 8, out.length & 255]);
  socket.write(Buffer.concat([head, out]));
}
