import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";

import { prepareEvolution, resetPreparedForTests, takePrepared } from "@/lib/yumi3d/evolution/prepare";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

/* Both forms made while the home is idle, and compiled on it (prepare.ts). */

vi.mock("@/lib/yumi3d/outfit", () => ({ buildCreature: (id: string, stage: number) => Object.assign(new THREE.Group(), { name: `${id}@${stage}` }) }));
vi.mock("@/lib/yumi3d/skin/baked", () => ({ loadSkin: async () => null, soon: async () => undefined }));
vi.mock("@/lib/yumi3d/evolution/studio", () => ({}));

afterEach(() => resetPreparedForTests());

const home = (compileAhead: YumiSceneHandle["compileAhead"]) => () => ({ compileAhead }) as YumiSceneHandle;

it("has her home compile the new form before the film is asked for", async () => {
  const compile = vi.fn<NonNullable<YumiSceneHandle["compileAhead"]>>(async () => undefined);
  prepareEvolution("pal-fox", 0, 1, home(compile));
  await vi.waitFor(() => expect(compile).toHaveBeenCalledTimes(1));
  expect(compile.mock.calls[0][0].name).toBe("pal-fox@1");
  expect(takePrepared("pal-fox", 0, 1)?.to.name).toBe("pal-fox@1");
});

it("has the forms ready to take while they are still compiling, and with no home at all", async () => {
  prepareEvolution("pal-fox", 1, 2, home(() => new Promise(() => {})));
  await vi.waitFor(() => expect(takePrepared("pal-fox", 1, 2)).not.toBeNull());
});
