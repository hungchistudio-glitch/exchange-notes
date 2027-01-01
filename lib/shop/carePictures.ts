import { isOnline, isWeakSignal } from "@/hooks/useOnline";

/* What the day's small thing is drawn with (public/pet-care). Which thing it
   is, is settled on the device and with no signal too, so all of them are
   asked for once while there is one, two hundred kilobytes, and the service
   worker keeps them (public/sw.js). Without one nothing is asked ahead. */

export const CARE_PICTURES = ["towel", "blanket", "comb", "sponge", "glass", "lantern", "fan", "ball", "pillow", "drop", "knot", "mud"] as const;

let asked = false;

export function keepCarePictures() {
  if (asked || !navigator.serviceWorker?.controller || !isOnline() || isWeakSignal()) return;
  asked = true;
  for (const name of CARE_PICTURES) void fetch(`/pet-care/${name}.webp`, { priority: "low" }).catch(() => undefined);
}
