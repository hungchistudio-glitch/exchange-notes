/* =========================================================
   Every row, a page at a time

   Supabase answers at most so many rows to one request (1,000 unless a
   project says otherwise) and says nothing when it stops there. A read of
   "all my words" that asked once was therefore complete up to 1,000 words
   and quietly missing the rest past it: from the review queue, from the
   duplicate check of a quick save, from the filling in of translations (the
   2026-12-27 audit; the largest library then held 971).

   Keyed because offset pages can overlap: a row added on another device
   between two pages pushes every later row down one, and the next page
   starts with the row the last one ended on. The same row is still one row.

   `page` must ask for a total order (end it with the id), or two pages can
   disagree about which rows they hold.
   ========================================================= */

export const PAGE_ROWS = 500;

type Page<Row> = PromiseLike<{ data: Row[] | null; error: unknown }>;

export async function readAllRows<Row>(
  page: (from: number, to: number) => Page<Row>,
  keyOf: (row: Row) => string,
): Promise<Row[]> {
  const rows = new Map<string, Row>();
  for (let from = 0; ; from += PAGE_ROWS) {
    const { data, error } = await page(from, from + PAGE_ROWS - 1);
    if (error) throw error;
    for (const row of data ?? []) {
      const key = keyOf(row);
      if (!rows.has(key)) rows.set(key, row);
    }
    if (!data || data.length < PAGE_ROWS) return [...rows.values()];
  }
}
