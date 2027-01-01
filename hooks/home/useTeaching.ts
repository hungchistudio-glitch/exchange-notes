"use client";

import { useSyncExternalStore } from "react";

import { COACH_FINISHED, getCoachStep, getShownTip, subscribeToCoach } from "@/lib/home/tutorialCoach";

const teaching = () => getCoachStep() < COACH_FINISHED || !!getShownTip();
const notYet = () => false;

/** Whether the tour or a page's one-time tip has the reader: a note lies just where a tip does, and waits until it is read. */
export default function useTeaching(): boolean {
  return useSyncExternalStore(subscribeToCoach, teaching, notYet);
}
