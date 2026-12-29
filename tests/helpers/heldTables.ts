import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown>;

/**
 * A few tables in memory behind the part of supabase-js that server code
 * asks: enough for a job that reads, claims and forgets rows, so its test can
 * say what is in the database rather than which calls were made.
 */
export function heldTables(tables: Record<string, Row[]>, keys: Record<string, string> = {}): SupabaseClient {
  const from = (table: string) => {
    const rows = () => (tables[table] ??= []);
    const tests: ((row: Row) => boolean)[] = [];
    const matching = (row: Row) => tests.every((test) => test(row));
    let act = (): Row[] => rows().filter(matching);
    const compared = (column: string, is: (a: string) => boolean) => {
      tests.push((row) => is(String(row[column])));
      return chain;
    };
    const chain = {
      select: () => chain,
      order: () => chain,
      limit: () => chain,
      eq: (column: string, value: unknown) => { tests.push((row) => row[column] === value); return chain; },
      is: (column: string, value: unknown) => { tests.push((row) => (row[column] ?? null) === value); return chain; },
      in: (column: string, values: unknown[]) => { tests.push((row) => values.includes(row[column])); return chain; },
      gte: (column: string, value: string) => compared(column, (a) => a >= value),
      lt: (column: string, value: string) => compared(column, (a) => a < value),
      delete: () => {
        act = () => {
          const gone = rows().filter(matching);
          tables[table] = rows().filter((row) => !matching(row));
          return gone;
        };
        return chain;
      },
      upsert: (given: Row | Row[], { ignoreDuplicates = false } = {}) => {
        act = () => [given].flat().flatMap((row) => {
          const key = keys[table];
          const held = rows().find((other) => other[key] === row[key]);
          if (held && ignoreDuplicates) return [];
          if (held) Object.assign(held, row);
          else rows().push({ ...row });
          return [row];
        });
        return chain;
      },
      maybeSingle: async () => ({ data: act()[0] ?? null, error: null }),
      then: (done: (answer: { data: Row[]; count: number; error: null }) => unknown, failed?: (problem: unknown) => unknown) =>
        Promise.resolve().then(() => {
          const data = act();
          return { data, count: data.length, error: null } as const;
        }).then(done, failed),
    };
    return chain;
  };
  return { from } as unknown as SupabaseClient;
}
