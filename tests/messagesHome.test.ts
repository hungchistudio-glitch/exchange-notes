import type { PGlite } from "@electric-sql/pglite";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { listArchivedConversations, readMessagesHome } from "@/lib/friends";
import { encodeWordCardMessage } from "@/lib/messages/wordCard";

import { chainDatabase } from "./helpers/chainDatabase";

/* =========================================================
   The messages list, in one answer (Chi, 2026-12-29)

   The phone asked twelve questions, one after the other, before the list
   appeared. The database answers once now (*_messages_in_one_answer.sql),
   so who is in the list, in what order and with what number is held here,
   against the real functions and the real policies.

   A friendship ends; its conversation stays (2026-10-24): a reader with one
   conversation used to see "Start your first conversation" once the other
   person was no longer a friend.
   ========================================================= */

/* The database is made from every migration here; alone it takes ten seconds. */
vi.setConfig({ testTimeout: 30_000, hookTimeout: 120_000 });

const person = (n: number) => `a${n}000000-0000-4000-8000-000000000000`;
const talk = (n: number) => `c${n}000000-0000-4000-8000-000000000000`;
const [ME, ANA, BEN, CAI, DAN, EVE, FAY, STRANGER] = [1, 2, 3, 4, 5, 6, 7, 8].map(person);

let db: PGlite;

/** supabase-js as one reader has it, with the database's own policies behind it. */
function clientOf(reader: string) {
  const asked: string[] = [];
  const client = {
    rpc: async (name: string, args: Record<string, unknown> = {}) => {
      asked.push(name);
      const names = Object.keys(args);
      const call = `public.${name}(${names.map((key, i) => `${key} => $${i + 1}`).join(", ")})`;
      const one = name === "messages_home";
      return db.transaction(async (tx) => {
        await tx.query(
          "select set_config('request.jwt.claims', $1, true), set_config('role', 'authenticated', true)",
          [JSON.stringify({ sub: reader, role: "authenticated" })],
        );
        const { rows } = await tx.query<{ v: unknown }>(
          one ? `select ${call} as v` : `select to_jsonb(r) as v from ${call} r`,
          names.map((key) => args[key]),
        );
        return { data: one ? rows[0].v : rows.map((row) => row.v), error: null };
      });
    },
  } as unknown as SupabaseClient;
  return { client, asked };
}

const homeOf = (reader: string) => readMessagesHome(clientOf(reader).client);

beforeAll(async () => {
  db = await chainDatabase();
  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${ME}', 'me@example.test', '{"display_name":"Me"}'), ('${ANA}', 'ana@example.test', '{"display_name":"Ana"}'),
      ('${BEN}', 'ben@example.test', '{"display_name":"Ben"}'), ('${CAI}', 'cai@example.test', '{"display_name":"Cai"}'),
      ('${DAN}', 'dan@example.test', '{"display_name":"Dan"}'), ('${EVE}', 'eve@example.test', '{"display_name":"Eve"}'),
      ('${FAY}', 'fay@example.test', '{"display_name":"Fay"}'), ('${STRANGER}', 'stranger@example.test', '{}');
    -- Ana, Dan and Eve are friends; Ben and Cai were once; Fay asks to be one.
    insert into public.friendships (user_one_id, user_two_id, created_at) values
      ('${ME}', '${EVE}', '2026-10-02'), ('${ME}', '${DAN}', '2026-10-01'), ('${ME}', '${ANA}', '2026-10-03');
    insert into public.friend_requests (sender_id, receiver_id, status) values
      ('${FAY}', '${ME}', 'pending'), ('${BEN}', '${ME}', 'declined');
    insert into public.conversations (id) values ('${talk(1)}'), ('${talk(2)}'), ('${talk(3)}');
    insert into public.conversation_members (conversation_id, user_id, last_read_at) values
      ('${talk(1)}', '${ME}', '2026-10-20T10:00:30Z'), ('${talk(1)}', '${ANA}', now()),
      ('${talk(2)}', '${ME}', null), ('${talk(2)}', '${BEN}', now()),
      ('${talk(3)}', '${ME}', now()), ('${talk(3)}', '${CAI}', now());
  `);
  const card = encodeWordCardMessage({ word: "árbol", translation: "tree" });
  for (const [where, who, body, at] of [
    [talk(1), ANA, "hola", "2026-10-20T10:00:00Z"],
    [talk(1), ANA, card, "2026-10-20T10:01:00Z"],
    [talk(1), ME, card, "2026-10-20T10:02:00Z"],
    [talk(1), ANA, "qué bonito", "2026-10-20T10:03:00Z"],
    [talk(2), BEN, "see you", "2026-10-22T10:00:00Z"],
  ]) {
    await db.query("insert into public.messages (conversation_id, sender_id, body, created_at) values ($1, $2, $3, $4)", [where, who, body, at]);
  }
});

describe("what the messages list opens with", () => {
  it("is one question", async () => {
    const { client, asked } = clientOf(ME);
    await readMessagesHome(client);
    expect(asked).toEqual(["messages_home"]);
  });

  it("is the people written to, newest first, then friends never written to, the oldest friend first", async () => {
    const { rows } = await homeOf(ME);
    expect(rows.map((row) => [row.friend.displayName, row.isFriend, row.conversationId])).toEqual([
      ["Ben", false, talk(2)],
      ["Ana", true, talk(1)],
      ["Dan", true, null],
      ["Eve", true, null],
    ]);
  });

  it("leaves out a former friend with nothing to read", async () => {
    expect((await homeOf(ME)).rows.some((row) => row.friend.displayName === "Cai")).toBe(false);
  });

  it("carries the newest message, what is unread and the words that changed hands", async () => {
    const [ben, ana, dan] = (await homeOf(ME)).rows;
    expect(ana).toMatchObject({
      lastMessage: { body: "qué bonito", senderId: ANA, attachmentType: null },
      unreadCount: 2,
      learningSignalCount: 2,
    });
    // Never opened: all of it is unread, as the dock's number has always had it.
    expect(ben).toMatchObject({ unreadCount: 1, lastReadAt: null, learningSignalCount: 0 });
    expect(dan).toMatchObject({ lastMessage: null, unreadCount: 0, learningSignalCount: 0 });

    const { client } = clientOf(ME);
    const { data } = await client.rpc("get_total_unread_count");
    expect(data).toEqual([ana.unreadCount + ben.unreadCount]);
  });

  it("says who is asking to be a friend, and only while they ask", async () => {
    const { incoming } = await homeOf(ME);
    expect(incoming.map((request) => [request.sender.id, request.sender.displayName])).toEqual([[FAY, "Fay"]]);
  });

  it("does not read out a message the reader took off their own screen", async () => {
    await db.query(
      "insert into public.hidden_messages (user_id, message_id) select $1, id from public.messages where body = 'qué bonito'",
      [ME],
    );
    const newestAt = async (reader: string, other: string) => {
      const row = (await homeOf(reader)).rows.find(({ friend }) => friend.id === other);
      return new Date(row?.lastMessage?.createdAt ?? 0).toISOString();
    };
    expect(await newestAt(ME, ANA)).toBe("2026-10-20T10:02:00.000Z");
    // The other person still has it.
    expect(await newestAt(ANA, ME)).toBe("2026-10-20T10:03:00.000Z");
  });

  it("puts an archived conversation on its own page, and counts it", async () => {
    await db.query("update public.conversation_members set hidden_at = now() where conversation_id = $1 and user_id = $2", [talk(1), ME]);
    const { rows, archived } = await homeOf(ME);
    // Still a friend, so still someone to write to.
    expect(rows.map((row) => [row.friend.displayName, row.conversationId])).toEqual([
      ["Ben", talk(2)], ["Dan", null], ["Eve", null], ["Ana", null],
    ]);
    expect(archived).toBe(1);
    const away = await listArchivedConversations(clientOf(ME).client);
    expect(away.map((row) => [row.friend.displayName, row.conversationId])).toEqual([["Ana", talk(1)]]);
  });

  it("is empty for someone with nobody, and closed to someone not signed in", async () => {
    expect(await homeOf(STRANGER)).toEqual({ rows: [], incoming: [], archived: 0 });
    for (const call of ["messages_home()", "list_conversations(false)"]) {
      await expect(
        db.transaction(async (tx) => {
          await tx.exec("set local role anon");
          await tx.query(`select public.${call}`);
        }),
      ).rejects.toThrow(/permission denied/);
    }
  });
});
