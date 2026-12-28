import type { CoatReply, CoatRequest, PictureKind, Work } from "./elsewhere";
import { ballsIn, layOf, rootsOf } from "./laying";
import { runOut } from "./making";
import { picture } from "./tuftPictures";
import { clothPicture, STITCHES, type ClothKind } from "./yarnPictures";

/* What a coat is drawn from and where its pieces lie, worked out off the page
   (elsewhere.ts says why), and sent back whole: the numbers are handed over,
   not copied. Nothing comes back but the number of what was asked where it
   could not be: the page then does it itself. */

/* Typed here: the webworker lib would retype the whole project's globals. */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<CoatRequest>) => void) | null;
  postMessage: (message: CoatReply, transfer: Transferable[]) => void;
};

const isCloth = (kind: PictureKind): kind is ClothKind => kind in STITCHES;

function work(request: CoatRequest): Work[keyof Work]["made"] {
  switch (request.kind) {
    case "picture": { const [kind] = request.ask; return isCloth(kind) ? runOut(clothPicture(kind)) : runOut(picture(kind)); }
    case "hairs": return runOut(rootsOf(...request.ask));
    case "tufts": return runOut(layOf(...request.ask));
    case "balls": return ballsIn(...request.ask);
  }
}

scope.onmessage = ({ data }: MessageEvent<CoatRequest>) => {
  const reply: CoatReply = { id: data.id };
  const buffers = new Set<ArrayBuffer>();
  try {
    reply.made = work(data);
    for (const part of Object.values(reply.made ?? {})) if (ArrayBuffer.isView(part)) buffers.add(part.buffer as ArrayBuffer);
  } catch { /* Said by leaving it out. */ }
  scope.postMessage(reply, [...buffers]);
};
