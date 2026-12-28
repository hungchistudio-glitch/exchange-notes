import { shelfOf, type Shelf } from "../realism/kept";
import { unpack, type BakedSkin } from "./bakedFormat";

/* A skin file read off the page (baked.ts says why): fetched, unsqueezed
   and unpacked here, and its numbers sent back whole, the buffers handed
   over rather than copied. Null where it could not be read; the page then
   reads it itself. With it comes what this device has worked out for that
   skin before, where its hairs or its tufts lie (realism/kept.ts). */

export type BakedRequest = { id: number; url: string; of: string };
export type BakedReply = { id: number; skins: BakedSkin[] | null; shelf: Shelf };

/* Typed here: the webworker lib would retype the whole project's globals. */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<BakedRequest>) => void) | null;
  postMessage: (message: BakedReply, transfer: Transferable[]) => void;
};

async function read(url: string): Promise<BakedSkin[] | null> {
  const response = await fetch(url);
  if (!response.ok || !response.body) return null;
  return unpack(await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

scope.onmessage = (event: MessageEvent<BakedRequest>) => {
  const { id, url, of } = event.data;
  void Promise.all([read(url).catch(() => null), shelfOf(of)]).then(([skins, shelf = {}]) => {
    const buffers = new Set<ArrayBuffer>();
    for (const one of skins ?? []) {
      for (const list of [one.positions, one.normals, one.colours, one.flows, one.sizes, one.skinIndex, one.skinWeight, one.indices, one.under, one.keep]) {
        if (list) buffers.add(list.buffer as ArrayBuffer);
      }
    }
    for (const made of Object.values(shelf)) for (const list of Object.values(made ?? {})) if (ArrayBuffer.isView(list)) buffers.add(list.buffer as ArrayBuffer);
    const reply: BakedReply = { id, skins, shelf };
    scope.postMessage(reply, [...buffers]);
  });
};
