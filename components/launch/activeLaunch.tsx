"use client";

import YumiMaterialLaunch from "./YumiMaterialLaunch";
import type {
  LaunchExperienceDefinition,
  LaunchExperienceProps,
} from "./types";
import { YUMI_MATERIAL_DURATION_MS } from "./yumiMaterialTimeline";

/**
 * The one switch point for the production opening and its review route.
 * Replace this definition when the new animation is ready.
 */
export const ACTIVE_LAUNCH = {
  /* Yumi Material (2026-12-05): a new id plays once for everyone, since
     SplashGate keeps "seen" per id. Prism stays in the tree, unused. */
  id: "yumi-material-v1",
  durationMs: YUMI_MATERIAL_DURATION_MS,
  Component: YumiMaterialLaunch,
} satisfies LaunchExperienceDefinition;

export default function ActiveLaunch(props: LaunchExperienceProps) {
  const { Component, id } = ACTIVE_LAUNCH;

  return <Component {...props} launchId={id} />;
}
