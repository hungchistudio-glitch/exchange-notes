import { describe, expect, it } from "vitest";

import YumiMaterialLaunch from "@/components/launch/YumiMaterialLaunch";
import { ACTIVE_LAUNCH } from "@/components/launch/activeLaunch";
import { YUMI_MATERIAL_DURATION_MS } from "@/components/launch/yumiMaterialTimeline";

/* The opening's one switch point. The films it replaced (the minimal one of
   2026-09 and the prism one of 2026-10) were deleted on 2026-12-14; the one
   it plays is tested in tests/yumiMaterialLaunch.test.tsx. */
describe("active launch experience", () => {
  it("exposes one versioned switch point for production and review", () => {
    expect(ACTIVE_LAUNCH.id).toBe("yumi-material-v1");
    expect(ACTIVE_LAUNCH.durationMs).toBe(YUMI_MATERIAL_DURATION_MS);
    expect(ACTIVE_LAUNCH.Component).toBe(YumiMaterialLaunch);
  });
});
