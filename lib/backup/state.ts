/** How the backups stand, as /api/backup tells the owner's page. Totals only. */
export type BackupState = {
  /** Whether a store is connected to the project. */
  store: boolean;
  /** Whether there is a key to close copies with. */
  sealed: boolean;
  /** Whole nights, the newest first. */
  nights: { night: string; takenAt: string; rows: number; files: number; lost: number; bytes: number; fell: boolean }[];
};
