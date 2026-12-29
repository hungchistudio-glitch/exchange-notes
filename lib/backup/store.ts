import { del, get, list, put } from "@vercel/blob";

/* =========================================================
   Where the copies are kept: a private Vercel Blob store (Chi, 2026-12-29:
   存在 Vercel 的私人空間)

   Away from the database it copies. The owner opens it once in Vercel's
   dashboard (Storage, Blob, access Private) and connects it to this project;
   until then there is no store, and nothing here is asked for anything.

   What lies in it:

     key/public.txt              whom copies are sealed for (age1…)
     nights/<when>/copy.age      the database, sealed
     nights/<when>/about.json    totals, and which files belong to it: written
                                 last, so a night with it is a whole one
     files/<name>.age            a reader's picture, sealed, once
     forgotten/<name>            an account deleted since (lib/backup/forgotten.ts)

   Names say nothing about anyone: a file's is a digest (fileName in
   lib/backup/nightly.ts), a forgotten account's too.
   ========================================================= */

export type StoredThing = { path: string; size: number; at: Date };

export type BackupStore = {
  put(path: string, body: Uint8Array | string): Promise<void>;
  /** The latest of it, or null when it is not there. */
  get(path: string): Promise<Uint8Array | null>;
  list(prefix: string): Promise<StoredThing[]>;
  remove(paths: readonly string[]): Promise<void>;
};

/** The project's store, or null while none is connected to it. */
export function connectedStore(): BackupStore | null {
  // Connecting one adds its id; only an older or a CLI-made one brings a token as well.
  if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) return null;

  return {
    async put(path, body) {
      await put(path, typeof body === "string" ? body : Buffer.from(body), {
        access: "private",
        allowOverwrite: true,
        contentType: "application/octet-stream",
      });
    },
    async get(path) {
      const found = await get(path, { access: "private", useCache: false });
      if (!found?.stream) return null;
      return new Uint8Array(await new Response(found.stream).arrayBuffer());
    },
    async list(prefix) {
      const things: StoredThing[] = [];
      let cursor: string | undefined;
      do {
        const page = await list({ prefix, cursor });
        for (const blob of page.blobs) things.push({ path: blob.pathname, size: blob.size, at: new Date(blob.uploadedAt) });
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return things;
    },
    async remove(paths) {
      if (paths.length) await del([...paths]);
    },
  };
}
