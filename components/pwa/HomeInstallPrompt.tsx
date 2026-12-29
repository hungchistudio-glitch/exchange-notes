"use client";

import { useEffect } from "react";

import InstallPromptCard from "@/components/pwa/InstallPromptCard";
import PwaInstallOverlay from "@/components/pwa/PwaInstallOverlay";
import useMoment from "@/components/stay/useMoment";
import { recordInstallPromptDismissed } from "@/lib/pwaPreferences";

/** A moment after whatever made it due: Home arriving, the tour ending, a shell opening. */
const AFTER_MS = 1_200;

/**
 * A whole sheet, unlike a note in a corner: never over a word being typed or
 * spoken, an answer being read, or the dial while it is out.
 */
function homeAtRest() {
  const on = document.activeElement;
  if (on instanceof HTMLInputElement || on instanceof HTMLTextAreaElement) return false;
  return !document.querySelector('[data-yumi-ring-open="true"], [data-yumi-answering="true"], [data-home-search-results]');
}

/**
 * The offer to put the app on the Home Screen, once a week until it is taken.
 * When it is due at all is StayMount's to say; this waits for its turn.
 *
 * The turn is also what keeps it from the opening: it used to count its delay
 * from mount, under a film that owns the screen for 2.8 seconds, and was
 * simply already there when the screen was handed over.
 */
export default function HomeInstallPrompt({ wanted, here }: { wanted: boolean; here: boolean }) {
  const { up, finish } = useMoment("install", wanted, AFTER_MS, homeAtRest);

  // Left by the browser's own back key: it goes with the page it was about.
  useEffect(() => {
    if (up && !here) finish();
  }, [up, here, finish]);

  const close = () => {
    recordInstallPromptDismissed();
    finish();
  };

  return (
    <PwaInstallOverlay open={up && here} onClose={close}>
      <InstallPromptCard onDismiss={close} onInstalled={finish} />
    </PwaInstallOverlay>
  );
}
