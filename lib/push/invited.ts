/* Whether this device has been asked about reminders (Chi, 2026-12-21:
   存第一個字後邀請開提醒). Notifications belong to a device, so the asking
   does too; once answered, either way, it is never asked again and Settings
   has the switch. */

const KEY = "exchange-notes:reminders-asked";

export function remindersAsked(): boolean {
  try { return window.localStorage.getItem(KEY) !== null; } catch { return true; }
}

export function rememberAsked() {
  try { window.localStorage.setItem(KEY, "1"); } catch { /* Without storage it is not asked at all (above). */ }
}
