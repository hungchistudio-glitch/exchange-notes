import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";

import { prepareEvolution, resetPreparedForTests, takePrepared } from "@/lib/yumi3d/evolution/prepare";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

/* Both forms made while the home is idle, and compiled on it (prepare.ts).
   Its code is fetched when it is wanted, one piece after another, and a busy
   machine takes longer over that than the second waited unless told. */
vi.setConfig({ testTimeout: 20_000 });
const patiently = { timeout: 15_000 };

/** What a form's making has to wait for before it goes on: nothing, unless a test says so. */
let until: Promise<void> | undefined;
const asked: string[] = [], made: string[] = [];
vi.mock("@/lib/yumi3d/outfit", () => ({
  *makeCreature(id: string, stage: number) {
    asked.push(`${id}@${stage}`);
    yield until;
    made.push(`${id}@${stage}`);
    return Object.assign(new THREE.Group(), { name: `${id}@${stage}` });
  },
}));
vi.mock("@/lib/yumi3d/skin/baked", () => ({ loadSkin: async () => null, soon: async () => undefined }));
vi.mock("@/lib/yumi3d/evolution/studio", () => ({}));

afterEach(() => { resetPreparedForTests(); until = undefined; asked.length = made.length = 0; });

const home = (compileAhead: YumiSceneHandle["compileAhead"]) => () => ({ compileAhead }) as YumiSceneHandle;

it("has her home compile the new form before the film is asked for", async () => {
  const compile = vi.fn<NonNullable<YumiSceneHandle["compileAhead"]>>(async () => undefined);
  prepareEvolution("pal-fox", 0, 1, home(compile));
  await vi.waitFor(() => expect(compile).toHaveBeenCalledTimes(1), patiently);
  expect(compile.mock.calls[0][0].name).toBe("pal-fox@1");
  expect((await takePrepared("pal-fox", 0, 1))?.to.name).toBe("pal-fox@1");
  // Once.
  expect(await takePrepared("pal-fox", 0, 1)).toBeNull();
});

it("gives the two that are just being made to a film that comes for them, and does not have them made again", async () => {
  let go = () => {};
  until = new Promise(resolve => { go = resolve; });
  prepareEvolution("pal-fox", 2, 3, home(async () => undefined));
  // Begun, and waiting: the film comes for them.
  await vi.waitFor(() => expect(asked).toEqual(["pal-fox@2"]), patiently);
  const taken = takePrepared("pal-fox", 2, 3);
  go();
  expect((await taken)?.from.name).toBe("pal-fox@2");
  expect(made).toEqual(["pal-fox@2", "pal-fox@3"]);
});

it("leaves off making them once they are not wanted, and says so at once", async () => {
  let go = () => {};
  until = new Promise(resolve => { go = resolve; });
  const cancel = prepareEvolution("pal-fox", 3, 4, home(async () => undefined));
  await vi.waitFor(() => expect(asked).toEqual(["pal-fox@3"]), patiently);
  const taken = takePrepared("pal-fox", 3, 4);
  cancel();
  go();
  expect(await taken).toBeNull();
  expect(made).toEqual([]);
});

// (Last: nothing else is made ahead while one is still compiling, and this one never ends.)
it("has the forms ready to take while they are still compiling, and with no home at all", async () => {
  prepareEvolution("pal-fox", 1, 2, home(() => new Promise(() => {})));
  await vi.waitFor(async () => expect(await takePrepared("pal-fox", 1, 2)).not.toBeNull(), patiently);
});
