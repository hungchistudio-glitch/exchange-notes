import { keptWith } from "../skin/baked";
import { canKeep, keep, named, shelfOf } from "./kept";
import type { Ball, ballsIn, Laid, layOf, Roots, rootsOf } from "./laying";
import { waitedFor, type Making } from "./making";
import type { Picture, TuftKind } from "./tuftPictures";
import type { Cloth, ClothKind } from "./yarnPictures";

/* =========================================================
   Arithmetic done off the page (Chi, 2026-12-15: 我要細緻，但是不影響整個app
   流暢度).

   What a coat is made of is drawn once, fibre by fibre (tuftPictures.ts,
   yarnPictures.ts), and laid piece by piece (laying.ts). It is nothing but
   numbers, and a great many of them: a tenth to a third of a second the first
   time she has a beret on, four times that on a phone. Cut into slices, with
   the page's frames in between, that held nothing up; but it took as many
   frames, and a beret came a second later than it had (2026-12-28).

   So it is done in a worker (coatWorker.ts) for whoever can wait. A making
   (making.ts) that comes to such a thing `yield`s a promise, and whoever drives
   it `patiently` goes on once that has settled. Driven on before that, or by
   somebody who cannot wait, or where there is no worker or it fails, it is
   worked out where it stands, a slice to a `yield`, as it was. Either way it
   is the same code, and the same to the last bit. And what this device has
   worked out once it keeps (kept.ts): the worker is asked only for the rest.

   A picture is kept for the page, whoever asked for it, and may be asked for
   ahead (woollens.ts).

   No three.js in here.
   ========================================================= */

type Pictures = Record<TuftKind | "stray", Picture> & Record<ClothKind, Cloth>;
export type PictureKind = keyof Pictures;

/** What may be asked of the worker, and what comes back. */
export type Work = {
  picture: { ask: readonly [kind: PictureKind]; made: Picture | Cloth };
  hairs: { ask: Readonly<Parameters<typeof rootsOf>>; made: Roots | null };
  tufts: { ask: Readonly<Parameters<typeof layOf>>; made: Laid | null };
  balls: { ask: Readonly<Parameters<typeof ballsIn>>; made: Ball[] };
};
type Kind = keyof Work;
export type CoatRequest = { [K in Kind]: { id: number; kind: K; ask: Work[K]["ask"] } }[Kind];
/** `made` is missing where it could not be worked out. */
export type CoatReply = { id: number; made?: Work[Kind]["made"] };

// ------------------------------------------------------------ the worker

type Job = { request: CoatRequest; answer(made: Work[Kind]["made"] | undefined): void };

/** One that takes this long over one thing answers nothing any more. (The longest, a ribbing, is four tenths of a second here, two seconds on a slow phone.) */
const LATE_MS = 10_000;
/** How long the worker is kept with nothing to do. (Its memory goes back to the phone.) */
const KEPT_MS = 20_000;

/** One at a time, so that what she is about to wear goes before what is only being got ready. */
const queue: Job[] = [];
let doing: Job | null = null;
/** Undefined until there is one, null where there can be none. */
let worker: Worker | null | undefined;
let asked = 0;
/** Until it is let go, with nothing to do; or until it is given up, at something. */
let clock: ReturnType<typeof setTimeout> | undefined;

/** One that failed is not asked again: what it owes is worked out here. */
function giveUp() {
  clearTimeout(clock);
  worker?.terminate();
  worker = null;
  const owed = [...(doing ? [doing] : []), ...queue.splice(0)];
  doing = null;
  for (const job of owed) job.answer(undefined);
}

function hand(): Worker | null {
  if (worker !== undefined) return worker;
  worker = null;
  if (typeof Worker === "undefined") return null;
  try {
    const made = new Worker(new URL("./coatWorker.ts", import.meta.url), { type: "module" });
    made.onmessage = (event: MessageEvent<CoatReply>) => {
      if (doing?.request.id !== event.data.id) return;
      const job = doing;
      doing = null;
      job.answer(event.data.made);
      next();
    };
    made.onerror = giveUp;
    worker = made;
  } catch {
    worker = null;
  }
  return worker;
}

function next() {
  if (doing) return;
  clearTimeout(clock);
  const at = hand();
  if (!at) { giveUp(); return; }
  const job = queue.shift();
  if (!job) {
    clock = setTimeout(() => { at.terminate(); worker = undefined; }, KEPT_MS);
    return;
  }
  doing = job;
  clock = setTimeout(giveUp, LATE_MS);
  at.postMessage(job.request);
}

/** Has something worked out by the worker: null where there is none. It settles to nothing where that failed. */
function send<K extends Kind>(kind: K, ask: Work[K]["ask"], soon: boolean): Promise<Work[K]["made"] | undefined> | null {
  if (!hand()) return null;
  return new Promise(resolve => {
    const job: Job = { request: { id: (asked += 1), kind, ask } as CoatRequest, answer: made => resolve(made as Work[K]["made"] | undefined) };
    if (soon) queue.unshift(job); else queue.push(job);
    next();
  });
}

/** Something worked out before, or by the worker now; it settles to nothing where neither has it. Null where there is neither. It is kept for `of`, under a `name`; `looked`, whether that has been looked for already. */
function had<K extends Kind>(kind: K, ask: Work[K]["ask"], { of, name, looked = false, soon }: { of: string; name: string; looked?: boolean; soon(): boolean }): Promise<Work[K]["made"] | undefined> | null {
  if (!canKeep() && !hand()) return null;
  return (async () => {
    const known = looked ? undefined : (await shelfOf(of))?.[name];
    if (known !== undefined) return known as Work[K]["made"];
    const going = send(kind, ask, soon()), made = going ? await going : undefined;
    if (made !== undefined) void keep(of, name, made);
    return made;
  })();
}

/** Something worked out elsewhere if whoever drives this waits for it, else `here`. `on`: the points of the skin it is for; what was worked out for a skin before has come with its file. */
export function* elsewhere<K extends Kind>(kind: K, ask: Work[K]["ask"], here: () => Generator<undefined, Work[K]["made"], void>, on?: object): Making<Work[K]["made"]> {
  const skin = on && keptWith(on), name = skin?.shelf || waitedFor() ? named(kind, ask) : "", known = skin?.shelf?.[name];
  if (known !== undefined) return known as Work[K]["made"];
  const going = waitedFor() ? had(kind, ask, { of: skin?.of ?? name, name, looked: !!skin?.shelf, soon: () => true }) : null;
  if (going) {
    const came: { made?: Work[K]["made"] } = {};
    yield going.then(made => { came.made = made; });
    if (came.made !== undefined) return came.made;
  }
  return yield* here();
}

// ------------------------------------------------------------ pictures

const painted: Partial<Pictures> = {};
const painting = new Map<PictureKind, { going: Promise<void>; soon: boolean }>();

/** Has a picture painted, once: what to wait for, or null where there is nothing to wait for (it is here, or could only be painted here). */
export function paintAhead(kind: PictureKind, soon = true): Promise<void> | null {
  if (painted[kind]) return null;
  const one = painting.get(kind);
  if (one) {
    // Asked for ahead, and now she is waiting for it.
    one.soon ||= soon;
    const at = soon ? queue.findIndex(({ request }) => request.kind === "picture" && request.ask[0] === kind) : -1;
    if (at > 0) queue.unshift(...queue.splice(at, 1));
    return one.going;
  }
  const coming = had("picture", [kind], { of: `picture/${kind}`, name: kind, soon: () => painting.get(kind)?.soon ?? soon });
  if (!coming) return null;
  const going = coming.then(made => { painting.delete(kind); if (made) Object.assign(painted, { [kind]: made }); });
  painting.set(kind, { going, soon });
  return going;
}

/** A picture: the one there is, the one the worker makes, or one made `here`. */
export function* pictureOf<K extends PictureKind>(kind: K, here: () => Generator<undefined, Pictures[K], void>): Making<Pictures[K]> {
  const going = waitedFor() ? paintAhead(kind) : null;
  if (going) yield going;
  const known = painted[kind] as Pictures[K] | undefined;
  if (known) return known;
  const made = yield* here();
  Object.assign(painted, { [kind]: made });
  return made;
}
