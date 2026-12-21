/**
 * Whether the server said, as it drew this page, that the AI is not offered
 * where the reader is (lib/ai/region.ts). The screens ask before explaining
 * a refused request: it is the place, not today's allowance.
 */
export function aiOffHereOnDevice(): boolean {
  return typeof document !== "undefined" && document.documentElement.dataset.aiOff === "region";
}
