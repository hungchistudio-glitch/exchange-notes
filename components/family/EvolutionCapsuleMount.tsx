"use client";

import { lazy, Suspense } from "react";

import { ripePets, useFamily } from "@/lib/shop/family";

/* The evolution capsule's place on every signed-in page: its code comes the
   first time a pet is ready, and not for a reader who has none waiting. */
const EvolutionCapsule = lazy(() => import("./EvolutionCapsule"));

export default function EvolutionCapsuleMount() {
  const family = useFamily();
  if (!ripePets(family).length) return null;
  return <Suspense fallback={null}><EvolutionCapsule /></Suspense>;
}
