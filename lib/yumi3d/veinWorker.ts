import { seeded } from "./seeded";
import { paintVeins, type VeinPalette } from "./veinPainting";

/* Paints an X-ray skin's veins off the page (veinPainting.ts says why) and
   sends back its pixels, unpremultiplied as getImageData gives them, the
   same values a canvas texture uploads. The context is the CPU's
   (willReadFrequently): this worker exists to keep the GPU out of it. */

export type VeinRequest = { id: number; palette: VeinPalette; seed: number; width: number; height: number };
export type VeinReply = { id: number; pixels: Uint8ClampedArray | null };

/* Typed here: the webworker lib would retype the whole project's globals. */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<VeinRequest>) => void) | null;
  postMessage: (message: VeinReply, transfer: Transferable[]) => void;
};

scope.onmessage = (event: MessageEvent<VeinRequest>) => {
  const { id, palette, seed, width, height } = event.data;
  let pixels: Uint8ClampedArray | null = null;
  try {
    const ctx = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
    if (ctx) {
      paintVeins(ctx, palette, seeded(seed), width, height);
      pixels = ctx.getImageData(0, 0, width, height).data;
    }
  } catch {
    pixels = null;
  }
  const reply: VeinReply = { id, pixels };
  scope.postMessage(reply, pixels ? [pixels.buffer] : []);
};
