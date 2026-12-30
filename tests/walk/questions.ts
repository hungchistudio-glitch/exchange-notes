import type { PGlite } from "@electric-sql/pglite";

/* =========================================================
   The questions supabase-js asks, as SQL

   As much of PostgREST's language as the app speaks (its filters, `or`,
   JSON paths, joins, counts and upserts), so that base.ts can put them to a
   real Postgres. Every value goes in as a quoted literal and takes its type
   from the column, as PostgREST does it.

   Whatever is not known here throws `NotKnown`, and the walk fails on it: a
   question answered with a guess would hide what this is for.
   ========================================================= */

export class NotKnown extends Error {}

type Relation = { from: string; to: string; columns: string[]; keys: string[] };
type Argument = { name: string; type: string };
type Callable = { name: string; args: Argument[]; required: string[]; many: boolean; nothing: boolean; rows: boolean };
export type Catalogue = { tables: Map<string, string[]>; relations: Relation[]; functions: Callable[] };

/** What the migrations made: tables with their keys, how they join, and what can be called. */
export async function readCatalogue(db: PGlite): Promise<Catalogue> {
  const tables = await db.query<{ name: string; key: string[] | null }>(`
    select c.relname as name, (
      select array_agg(a.attname::text order by k.n) from pg_index i, unnest(i.indkey::int[]) with ordinality k(attnum, n), pg_attribute a
      where i.indrelid = c.oid and i.indisprimary and a.attrelid = c.oid and a.attnum = k.attnum) as key
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p')`);
  const named = (which: string, of: string) =>
    `(select array_agg(a.attname::text order by k.n) from unnest(c.${which}) with ordinality k(attnum, n) join pg_attribute a on a.attrelid = c.${of} and a.attnum = k.attnum)`;
  const relations = await db.query<Relation>(`
    select f.relname as "from", t.relname as "to", ${named("conkey", "conrelid")} as columns, ${named("confkey", "confrelid")} as keys
    from pg_constraint c join pg_class f on f.oid = c.conrelid join pg_class t on t.oid = c.confrelid
    where c.contype = 'f' and f.relnamespace = 'public'::regnamespace and t.relnamespace = 'public'::regnamespace`);
  const functions = await db.query<{ name: string; args: string; defaults: number; many: boolean; nothing: boolean; rows: boolean }>(`
    select p.proname as name, pg_get_function_identity_arguments(p.oid) as args, p.pronargdefaults as defaults, p.proretset as many,
      p.prorettype = 'void'::regtype as nothing, (t.typtype = 'c' or p.prorettype = 'record'::regtype or 't' = any (p.proargmodes)) as rows
    from pg_proc p join pg_type t on t.oid = p.prorettype
    where p.pronamespace = 'public'::regnamespace and p.prorettype <> 'trigger'::regtype`);
  return {
    tables: new Map(tables.rows.map((table) => [table.name, table.key ?? []])),
    relations: relations.rows,
    functions: functions.rows.map(({ args, defaults, ...rest }) => {
      const all = args ? args.split(", ").map((arg) => ({ name: arg.slice(0, arg.indexOf(" ")), type: arg.slice(arg.indexOf(" ") + 1) })) : [];
      return { ...rest, args: all, required: all.slice(0, all.length - defaults).map((arg) => arg.name) };
    }),
  };
}

export const quoted = (name: string) => `"${name.replace(/"/g, '""')}"`;
const literal = (value: string) => `'${value.replace(/'/g, "''")}'`;
const unquoted = (value: string) => (/^"[^]*"$/.test(value) ? value.slice(1, -1).replace(/\\(.)/g, "$1") : value);

/** Splits at the commas that stand outside brackets and quotes. */
function parts(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let inQuotes = false;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"' && text[i - 1] !== "\\") inQuotes = !inQuotes;
    else if (inQuotes) continue;
    else if (char === "(") depth += 1;
    else if (char === ")") depth -= 1;
    else if (char === "," && depth === 0) {
      out.push(text.slice(from, i));
      from = i + 1;
    }
  }
  return [...out, text.slice(from)].map((part) => part.trim()).filter(Boolean);
}

/** `card->titles->>en`, as Postgres writes it. */
function column(path: string, of: string): string {
  const [first, ...steps] = path.split(/(->>?)/);
  let sql = `${of}.${quoted(first)}`;
  for (let i = 0; i < steps.length; i += 2) sql += `${steps[i]}${literal(steps[i + 1])}`;
  return sql;
}

const COMPARE: Record<string, string> = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike", cs: "@>", cd: "<@", ov: "&&" };

function condition(path: string, test: string): string {
  if (test.startsWith("not.")) return `not (${condition(path, test.slice(4))})`;
  const dot = test.indexOf(".");
  const [how, value] = [test.slice(0, dot), test.slice(dot + 1)];
  if (how === "is" && /^(null|true|false|unknown)$/i.test(value)) return `${column(path, "t")} is ${value}`;
  if (how === "in") {
    const values = parts(value.slice(1, -1)).map(unquoted);
    return values.length ? `${column(path, "t")} in (${values.map(literal).join(", ")})` : "false";
  }
  if (!(how in COMPARE)) throw new NotKnown(`the filter "${how}"`);
  return `${column(path, "t")} ${COMPARE[how]} ${literal(how.endsWith("like") ? value.replace(/\*/g, "%") : value)}`;
}

function tree(text: string, all: boolean): string {
  const each = parts(text.replace(/^\(|\)$/g, "")).map((part) => {
    const inner = /^(not\.)?(and|or)(\([^]*\))$/.exec(part);
    if (inner) return `${inner[1] ? "not " : ""}${tree(inner[3], inner[2] === "and")}`;
    const leaf = /^((?:[^."]|"[^"]*")+)\.([^]*)$/.exec(part);
    if (!leaf) throw new NotKnown(`the condition "${part}"`);
    const test = /^((?:not\.)?\w+\.)("[^]*")$/.exec(leaf[2]);
    return condition(leaf[1], test ? test[1] + unquoted(test[2]) : leaf[2]);
  });
  return `(${each.join(all ? " and " : " or ")})`;
}

const WORDS = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

/** The `where` of a question; for a function's, its own arguments are left out. */
export function where(query: URLSearchParams, notThese: string[] = []): string {
  const tests = [...query].filter(([key]) => !WORDS.has(key) && !notThese.includes(key))
    .map(([key, value]) => (key === "or" || key === "and" ? tree(value, key === "and") : condition(key, value)));
  return tests.length ? `where ${tests.join(" and ")}` : "";
}

export function ordered(query: URLSearchParams): string {
  const order = parts(query.get("order") ?? "").map((part) => {
    const [path, ...words] = part.split(".");
    return `${column(path, "t")}${words.includes("desc") ? " desc" : ""}${words.includes("nullsfirst") ? " nulls first" : words.includes("nullslast") ? " nulls last" : ""}`;
  });
  // PostgREST answers with a thousand rows at most and says nothing of the rest.
  const limit = Math.min(Number(query.get("limit") ?? 1000), 1000);
  return `${order.length ? `order by ${order.join(", ")}` : ""} limit ${limit} offset ${Number(query.get("offset") ?? 0)}`;
}

/** What to give back, other tables' rows among it (`note_interpretations(id,tone)`, `…(count)`). */
export function wanted(select: string | null, table: string, catalogue: Catalogue, of = "t"): string {
  return parts(select ?? "*").map((part) => {
    if (part === "*") return `${of}.*`;
    const join = /^(?:(\w+):)?(\w+)(?:!\w+)*\(([^]*)\)$/.exec(part);
    if (!join) {
      const [, alias, path, type] = /^(?:(\w+):(?!:))?(.+?)(?:::(\w+))?$/.exec(part)!;
      return `${column(path, of)}${type ? `::${type}` : ""} as ${quoted(alias ?? path.split(/->>?/).pop()!)}`;
    }
    const [, alias, other, inner] = join;
    const inside = `${of}_${other}`;
    const down = catalogue.relations.find((relation) => relation.from === other && relation.to === table);
    const up = catalogue.relations.find((relation) => relation.from === table && relation.to === other);
    const on = (mine: string[], theirs: string[]) => mine.map((name, i) => `${inside}.${quoted(theirs[i])} = ${of}.${quoted(name)}`).join(" and ");
    const as = quoted(alias ?? other);
    if (down && inner === "count") return `(select json_build_array(json_build_object('count', count(*))) from public.${quoted(other)} ${inside} where ${on(down.keys, down.columns)}) as ${as}`;
    if (down) return `(select coalesce(json_agg(row_to_json(e)), '[]') from (select ${wanted(inner, other, catalogue, inside)} from public.${quoted(other)} ${inside} where ${on(down.keys, down.columns)}) e) as ${as}`;
    if (up) return `(select row_to_json(e) from (select ${wanted(inner, other, catalogue, inside)} from public.${quoted(other)} ${inside} where ${on(up.columns, up.keys)}) e) as ${as}`;
    throw new NotKnown(`how ${table} joins ${other}`);
  }).join(", ");
}

/** The function a call means: the one that takes these arguments and needs no others. */
export function callable(catalogue: Catalogue, name: string, given: string[]): Callable | null {
  return catalogue.functions.find((fn) => fn.name === name
    && given.every((key) => fn.args.some((arg) => arg.name === key))
    && fn.required.every((key) => given.includes(key))) ?? null;
}

/** A call, its arguments taken from one JSON object as PostgREST takes them ($1). */
export function called(fn: Callable, given: string[]): string {
  const call = `public.${quoted(fn.name)}(${given.map((key) => `${quoted(key)} => a.${quoted(key)}`).join(", ")})`;
  if (!given.length) return `${call} r`;
  const types = given.map((key) => `${quoted(key)} ${fn.args.find((arg) => arg.name === key)!.type}`).join(", ");
  return `json_to_record($1::text::json) as a(${types}), lateral ${call} r`;
}
