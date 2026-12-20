import { unpack, type BakedSkin } from "./bakedFormat";

/* A skin file read off the page (baked.ts says why): fetched, unsqueezed
   and unpacked here, and its numbers sent back whole, the buffers handed
   over rather than copied. Null where it could not be read; the page then
   reads it itself. */

export type BakedRequest = { id: number; url: string };
export type BakedReply = { id: number; skins: BakedSkin[] | null };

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
  const { id, url } = event.data;
  void read(url).catch(() => null).then(skins => {
    const buffers = new Set<ArrayBuffer>();
    for (const one of skins ?? []) {
      for (const list of [one.positions, one.normals, one.colours, one.flows, one.sizes, one.skinIndex, one.skinWeight, one.indices, one.under, one.keep]) {
        if (list) buffers.add(list.buffer as ArrayBuffer);
      }
    }
    const reply: BakedReply = { id, skins };
    scope.postMessage(reply, [...buffers]);
  });
};
