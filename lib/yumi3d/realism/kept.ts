/* =========================================================
   What this device has worked out of a coat before (Chi, 2026-12-15: 我要細緻，
   但是不影響整個app流暢度).

   The pictures of wool, felt and feathers and where each tuft of a pet lies
   (elsewhere.ts) come out the same every time. A worker does them, but a home
   that is opening is so busy that the worker is not even begun for half a
   second: a lamb was seen a third of a second later than before it had wool
   (2026-12-28). So they are kept, and from the second time on they are simply
   there: what was laid on a skin comes with the skin's own file
   (skin/bakedWorker.ts), a picture is read as soon as the page knows what she
   wears (woollens.ts).

   By what was asked, to the last number, and by the code that answered it
   (MADE_BY): change that and what was kept is thrown away. Where a browser
   keeps nothing, or is too slow about it, it is worked out as if it had not
   been. Nothing in here is anybody's own.

   No three.js in here.
   ========================================================= */

/** Which laying.ts, tuftPictures.ts and yarnPictures.ts these are. (tests/coatsKept.test.ts says what to write here once one of them has changed.) */
export const MADE_BY = "08d5b9a7e1";

const NAME = "yumi-coats", STORE = "made";
/** How many skins and pictures it is kept for (a tenth to a quarter of a megabyte each), and how much for each of them (its hairs or tufts, its balls; as many again for one worn two ways). */
const MOST = 64, MOST_EACH = 6;
/** Whether anything can be kept at all. */
export const canKeep = () => typeof indexedDB !== "undefined";

let opening: Promise<IDBDatabase | null> | undefined;

/**
 * What a request says, or nothing where the browser does not get round to it
 * for a while; then it is not asked again. A while is so many turns of the
 * page, not of the clock: one long task, and a page that opens is full of
 * them, is no reason to give it up.
 */
function answered<T>(ask: () => IDBRequest<T>): Promise<T | undefined> {
  return new Promise(resolve => {
    let turns = 10, clock: ReturnType<typeof setTimeout>;
    const say = (said?: T) => { clearTimeout(clock); resolve(said); };
    const wait = () => {
      clock = setTimeout(() => {
        if ((turns -= 1)) { wait(); return; }
        opening = Promise.resolve(null);
        resolve(undefined);
      }, 40);
    };
    wait();
    try {
      const request = ask();
      request.onsuccess = () => say(request.result);
      request.onerror = () => say();
    } catch { say(); }
  });
}

/** Has it opened, for whoever will soon want something of it: a page that is itself opening is a while answering. */
export function openKept(): Promise<IDBDatabase | null> {
  if (!canKeep()) return Promise.resolve(null);
  opening ??= answered(() => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
    return request;
  }).then(db => db ?? null);
  return opening;
}

/** One thing asked of what is kept. */
async function ask<T>(mode: IDBTransactionMode, what: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await openKept();
  return db ? answered(() => what(db.transaction(STORE, mode).objectStore(STORE))) : undefined;
}

/** What was asked, as a name: every number of it, those of a pose without what rounding leaves on them. */
export function named(kind: string, asked: unknown): string {
  let a = 0x811c9dc5, b = 5381;
  const words = (list: ArrayLike<number>) => {
    let x = a, y = b;
    for (let i = 0; i < list.length; i += 1) { x = Math.imul(x ^ list[i], 0x01000193); y = (Math.imul(y, 33) + list[i]) | 0; }
    a = x;
    b = y;
  };
  const read = (one: unknown) => {
    if (ArrayBuffer.isView(one)) {
      const whole = one.byteOffset % 4 ? 0 : one.byteLength >> 2;
      words(new Uint32Array(one.buffer, one.byteOffset, whole));
      words(new Uint8Array(one.buffer, one.byteOffset + whole * 4, one.byteLength - whole * 4));
    } else if (typeof one === "number") words([Math.round(one * 1e5)]);
    else if (one && typeof one === "object") for (const [name, value] of Object.entries(one)) { read(name); read(value); }
    else words(Array.from(String(one), letter => letter.charCodeAt(0)));
    words([-1]);
  };
  read(asked);
  return `${kind}/${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

/** What is kept for one thing, a skin or a picture: each answer by what had been asked (`named`). */
export type Shelf = Readonly<Record<string, unknown>>;
const place = (of: string) => `${MADE_BY}/${of}`;

/** What is kept for it, by its name: nothing the first time. */
export const shelfOf = (of: string): Promise<Shelf | undefined> => ask<Shelf>("readonly", store => store.get(place(of)));

let tidied = false;

/** Keeps an answer for it, for the next time. What another version of the code made goes, and all of it once there is too much. */
export async function keep(of: string, name: string, made: unknown) {
  if (!tidied) {
    tidied = true;
    const all = (await ask("readonly", store => store.getAllKeys())) ?? [], old = all.filter(one => !String(one).startsWith(place("")));
    if (all.length - old.length >= MOST) await ask("readwrite", store => store.clear());
    else for (const one of old) await ask("readwrite", store => store.delete(one));
  }
  const before = Object.entries((await shelfOf(of)) ?? {}).filter(([one]) => one !== name).slice(1 - MOST_EACH);
  await ask("readwrite", store => store.put({ ...Object.fromEntries(before), [name]: made }, place(of)));
}
