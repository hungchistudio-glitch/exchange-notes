import type { BackupStore } from "@/lib/backup/store";

/** The backup store, held in memory: what was put there, and when. */
export function heldStore(now: () => Date = () => new Date()) {
  const things = new Map<string, Uint8Array>();
  const times = new Map<string, Date>();
  const store: BackupStore = {
    async put(path, body) {
      things.set(path, typeof body === "string" ? new TextEncoder().encode(body) : new Uint8Array(body));
      times.set(path, now());
    },
    get: async (path) => things.get(path) ?? null,
    list: async (prefix) =>
      [...things].filter(([path]) => path.startsWith(prefix)).map(([path, body]) => ({ path, size: body.length, at: times.get(path) ?? now() })),
    async remove(paths) {
      for (const path of paths) things.delete(path);
    },
  };
  return { store, things, times };
}
