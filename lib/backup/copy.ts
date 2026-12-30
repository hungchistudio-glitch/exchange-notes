/* =========================================================
   What a night's copy looks like inside (Chi, 2026-12-29: 每晚自動加密備份)

   Plain text, so that it can be read without this app: opened with the
   restore key (`age -d`) and unpacked (`gunzip`), it is a line for every row,
   as the database wrote it, between lines that begin with # and say what
   follows:

     #{"copy":1,"takenAt":"2026-12-29T18:10:04.000Z","app":"3f2a…","from":"https://….supabase.co"}
     #{"table":"public.messages"}
     {"id":1,"body":"…"}
     #{"rows":1}
     #{"structure":[["bucket","avatars","public 5242880 …"], …]}
     #{"files":[{"at":"files/9c…","bucket":"avatars","name":"…"}]}
     #{"whole":true,"tables":70,"rows":1200}

   Rows are carried as text and never through JSON.parse: a number longer
   than JavaScript can hold would come back as another number. A copy without
   its last line was cut short, and is refused.
   ========================================================= */

/** A file readers put in, and the sealed copy of it (`at`, in the store). */
export type CopiedFile = { at: string; bucket: string; name: string };
/** One thing the database is made of: what kind, its name, what it says. */
export type StructureLine = readonly [kind: string, name: string, says: string];

export type NightCopy = {
  takenAt: string;
  /** The commit that was live: its migrations make the database these rows fit. */
  app: string;
  /** The project it was copied from. Rows hold whole addresses of pictures there. */
  from: string;
  /** Every table's rows, one JSON text each. */
  tables: Map<string, string[]>;
  structure: StructureLine[];
  files: CopiedFile[];
  rows: number;
};

export class CopyUnreadable extends Error {}

const said = (what: object) => `#${JSON.stringify(what)}\n`;

export const copyLines = {
  open: (takenAt: string, app: string, from: string) => said({ copy: 1, takenAt, app, from }),
  table: (name: string) => said({ table: name }),
  tableEnd: (rows: number) => said({ rows }),
  structure: (lines: readonly StructureLine[]) => said({ structure: lines }),
  files: (files: readonly CopiedFile[]) => said({ files }),
  close: (tables: number, rows: number) => said({ whole: true, tables, rows }),
};

/** Reads an opened, unpacked copy; throws rather than hand over part of one. */
export function readCopy(text: string): NightCopy {
  const copy: NightCopy = { takenAt: "", app: "", from: "", tables: new Map(), structure: [], files: [], rows: 0 };
  let table: { name: string; rows: string[] } | null = null;
  let whole = false;

  for (const line of text.split("\n")) {
    if (!line) continue;
    if (whole) throw new CopyUnreadable("There is more after the end.");
    if (line[0] !== "#") {
      if (!table) throw new CopyUnreadable("A row outside any table.");
      table.rows.push(line);
      continue;
    }

    const word = JSON.parse(line.slice(1)) as Record<string, unknown>;
    if (word.whole) {
      if (table || word.tables !== copy.tables.size || word.rows !== copy.rows) {
        throw new CopyUnreadable("The totals do not agree.");
      }
      whole = true;
    } else if (typeof word.table === "string") {
      if (table) throw new CopyUnreadable(`${table.name} has no end.`);
      table = { name: word.table, rows: [] };
    } else if (typeof word.rows === "number") {
      if (!table || table.rows.length !== word.rows) {
        throw new CopyUnreadable(`${table?.name ?? "A table"} is not whole.`);
      }
      copy.tables.set(table.name, table.rows);
      copy.rows += word.rows;
      table = null;
    } else if (word.copy === 1) {
      copy.takenAt = String(word.takenAt);
      copy.app = String(word.app);
      copy.from = String(word.from);
    } else if (Array.isArray(word.structure)) {
      copy.structure = word.structure as StructureLine[];
    } else if (Array.isArray(word.files)) {
      copy.files = word.files as CopiedFile[];
    } else {
      throw new CopyUnreadable("A line this app does not know.");
    }
  }

  if (!whole || !copy.takenAt) throw new CopyUnreadable("The copy was cut short.");
  return copy;
}

/** Tables in the order to read them: one that points at another comes first,
 *  so whatever a copied row points at is still to be read, and is in the copy. */
export function childrenFirst<T extends { name: string; parents: readonly string[] }>(tables: readonly T[]): T[] {
  const left = new Map(tables.map((table) => [table.name, table]));
  const order: T[] = [];
  while (left.size) {
    const pointedAt = new Set([...left.values()].flatMap((table) => table.parents));
    const free = [...left.values()].filter((table) => !pointedAt.has(table.name));
    // Two tables that point at each other have no order: the restore looks for what is missing.
    for (const table of free.length ? free : [...left.values()]) {
      order.push(table);
      left.delete(table.name);
    }
  }
  return order;
}
