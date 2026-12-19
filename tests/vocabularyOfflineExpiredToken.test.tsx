import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VocabularyItem } from "@/lib/types/app";

/*
 * The 2026-12-17 audit's worst words finding: the app opened on a train an
 * hour or more after its last use. The access token has expired, its refresh
 * cannot reach the server, and getSession reads as null though the session
 * is still in storage. The library was shown empty, review said there were
 * no words, and a save said to sign in.
 */
const state = vi.hoisted(() => ({
  session: null as null | { user: { id: string } },
  user: null as null | { id: string },
  mirrorOwner: "" as string,
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({
  auth: {
    getSession: async () => ({ data: { session: state.session } }),
    getUser: async () => ({ data: { user: state.user } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
  },
}) }));
vi.mock("@/lib/vocabulary/repository", async () => {
  const { getSessionUser } = await import("@/lib/supabase/sessionUser");
  return {
    getCurrentUser: async () => ({ user: await getSessionUser() }),
    fetchVocabulary: async () => { throw new TypeError("Failed to fetch"); },
  };
});
vi.mock("@/lib/offline/vocabulary", async original => ({
  ...await original<typeof import("@/lib/offline/vocabulary")>(),
  readMirror: async (userId: string) => {
    state.mirrorOwner = userId;
    return userId === "reader"
      ? [{ id: "a", word: "kept on the train", user_id: "reader", texts: {}, examples: {}, created_at: "2026-12-01" } as VocabularyItem]
      : [];
  },
  readOutbox: async () => [], writeMirror: vi.fn(), forgetMirror: vi.fn(),
}));
vi.mock("@/lib/offline/sync", () => ({ flushOutbox: async () => ({ sent: 0, remaining: 0 }) }));
vi.mock("@/lib/offline/forgetDevice", () => ({ forgetDeviceCopies: vi.fn() }));
vi.mock("@/hooks/useVocabularyLanguageFill", () => ({ useVocabularyLanguageFill: () => ({ filling: false }) }));

import { VocabularyProvider, useVocabulary } from "@/contexts/VocabularyContext";
import { DEVICE_USER_KEY, getDeviceUserId, rememberDeviceUser } from "@/lib/supabase/deviceUser";
import { getSessionUser } from "@/lib/supabase/sessionUser";

function View() {
  const library = useVocabulary();
  if (library.loading) return <p>loading</p>;
  if (library.error) return <p>error: {library.error}</p>;
  return <p>{library.items.length ? library.items.map((item) => item.word).join(",") : "empty"}</p>;
}

beforeEach(() => {
  window.localStorage.clear();
  state.session = null;
  state.user = null;
  state.mirrorOwner = "";
});

describe("an expired token with no signal", () => {
  it("remembers whose device this is whenever a session is read", async () => {
    state.session = { user: { id: "reader" } };
    await getSessionUser();
    expect(window.localStorage.getItem(DEVICE_USER_KEY)).toBe("reader");
  });

  it("keeps the device's words on screen, not an empty library", async () => {
    rememberDeviceUser("reader");
    render(<VocabularyProvider><View /></VocabularyProvider>);
    await waitFor(() => expect(screen.getByText("kept on the train")).toBeTruthy());
    expect(state.mirrorOwner).toBe("reader");
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
    expect(screen.getByText("kept on the train")).toBeTruthy();
  });

  it("still shows nothing on a device nobody is signed in to", async () => {
    render(<VocabularyProvider><View /></VocabularyProvider>);
    await waitFor(() => expect(screen.getByText("empty")).toBeTruthy());
  });

  it("does not wait on a session that hangs before drawing the device's copy", async () => {
    vi.useFakeTimers();
    try {
      rememberDeviceUser("reader");
      const hanging = { auth: { getSession: () => new Promise(() => {}) } };
      const answer = getDeviceUserId(hanging as never);
      await vi.advanceTimersByTimeAsync(5000);
      await expect(answer).resolves.toBe("reader");
    } finally {
      vi.useRealTimers();
    }
  });
});
