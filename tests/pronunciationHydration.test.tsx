import { act, render, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import PronunciationBlock, { type PronunciationEntry } from "@/components/pronunciation/PronunciationBlock";
import { primePhonetics } from "@/hooks/usePhonetics";

/* =========================================================
   A word card's readings hydrate as the server drew them

   The server has no readings: no device copy, nobody to ask. A card that
   hydrates after the client's store has filled (a later Suspense boundary,
   a lazy chunk) used to draw its readings during hydration anyway. React
   threw the mismatch away and rebuilt the whole page on the client, which
   also re-created the root layout's <script> (the library review screen,
   2026-12-05: "2 Issues").
   ========================================================= */

vi.mock("@/hooks/i18n/useTranslation", () => ({
  default: () => ({
    t: {
      vocabulary: { detail: { listenAriaLabel: "Listen to {text}" } },
      settings: { readingDisplay: { hanja: "Hanja", traditionalForms: "Traditional" } },
    },
  }),
}));

// Nobody answers: the readings come only from what the test puts in the store.
vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));

async function hydrateCard(entries: PronunciationEntry[], fillClient: () => Promise<void> | void) {
  const card = (
    <section>
      <p>{entries[0].text}</p>
      <PronunciationBlock entries={entries} />
    </section>
  );
  const container = document.createElement("div");
  container.innerHTML = renderToString(card);
  document.body.append(container);
  const serverHtml = container.innerHTML;

  await fillClient();

  const onRecoverableError = vi.fn();
  let root: ReturnType<typeof hydrateRoot>;
  await act(async () => {
    root = hydrateRoot(container, card, { onRecoverableError });
  });

  return {
    container,
    serverHtml,
    onRecoverableError,
    cleanup: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

describe("PronunciationBlock across server and client", () => {
  it("hydrates without readings, then shows the ones the client already had", async () => {
    const { container, serverHtml, onRecoverableError, cleanup } = await hydrateCard(
      [{ text: "coordinate", language: "en" }],
      () => primePhonetics("en", "coordinate", { ipa: "/kəʊˈɔːdɪneɪt/" }),
    );

    expect(serverHtml).not.toContain("kəʊˈɔːdɪneɪt");
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container).toHaveTextContent("/kəʊˈɔːdɪneɪt/");
    await cleanup();
  });

  it("hydrates without the kanji bridge when another card already loaded it", async () => {
    const { container, serverHtml, onRecoverableError, cleanup } = await hydrateCard(
      [{ text: "도서관", language: "ko" }],
      async () => {
        // Another card on the page loads the bridge's tables first.
        const other = render(<PronunciationBlock entries={[{ text: "도서관", language: "ko" }]} />);
        await waitFor(() => expect(other.container.querySelector("[data-kanji-bridge]")).not.toBeNull());
        other.unmount();
      },
    );

    expect(serverHtml).not.toContain("data-kanji-bridge");
    expect(onRecoverableError).not.toHaveBeenCalled();
    await waitFor(() => expect(container.querySelector("[data-kanji-bridge]")).toHaveTextContent("圖書館"));
    await cleanup();
  });
});
