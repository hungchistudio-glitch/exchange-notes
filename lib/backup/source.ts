import type { StructureLine } from "@/lib/backup/copy";
import { createServiceClient } from "@/lib/supabase/service";

/* =========================================================
   What is copied, read through the three functions made for it
   (supabase/migrations/20261229150000_nightly_backup.sql)
   ========================================================= */

export type BackupTable = { name: string; key: string[]; parents: string[] };
export type BackupPage = { rows: number; lines: string; last: string | null };

export type BackupSource = {
  /** The project's own address. */
  address: string;
  tables(): Promise<BackupTable[]>;
  page(table: string, after: string | null): Promise<BackupPage>;
  structure(): Promise<StructureLine[]>;
  /** A reader's file, or null when it is no longer there. */
  file(bucket: string, name: string): Promise<Uint8Array | null>;
};

export function supabaseSource(client = createServiceClient()): BackupSource {
  async function ask<T>(name: string, args?: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(`${name}: ${error.message}`);
    return data as T;
  }

  return {
    address: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    tables: () => ask<BackupTable[]>("backup_tables"),
    page: (table, after) => ask<BackupPage>("backup_page", { p_table: table, p_after: after }),
    structure: () => ask<StructureLine[]>("backup_structure"),
    async file(bucket, name) {
      const { data, error } = await client.storage.from(bucket).download(name);
      if (data) return new Uint8Array(await data.arrayBuffer());
      const status = Number((error as { status?: number; statusCode?: string } | null)?.status ?? 0);
      if (status === 404 || status === 400) return null;
      throw new Error(`${bucket}: ${error?.message ?? "could not be read"}`);
    },
  };
}
