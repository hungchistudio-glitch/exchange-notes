import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import MessagesHub from "@/components/messages/MessagesHub";
import { STORES, clearStore } from "@/lib/offline/db";
import { keepConversation, keptWhen, readConversation, readConversationList } from "@/lib/offline/messages";

/*
 * With no signal, Messages shows the conversations already seen and sends
 * nothing (Chi, 2026-11-10: "只看不傳"). The list keeps what it last showed
 * and opens on it; a failed read with a copy on screen is not an error.
 */

const state = vi.hoisted(() => ({
  requests: vi.fn(), rows: vi.fn(), auth: vi.fn(),
  /** The live connection, told that it has joined. */
  join: (() => {}) as () => void,
}));
vi.mock("@/contexts/InterfaceModeContext", () => ({ useInterfaceMode: () => ({ isCosmic: false }) }));
vi.mock("@/lib/friends", () => ({
  readMessagesHome: async () => ({ incoming: await state.requests(), rows: await state.rows(), archived: 0 }),
  respondToRequest: vi.fn(),
  hideConversationForUser: vi.fn(),
  setConversationMuted: vi.fn(),
}));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: state.auth },
    removeChannel: vi.fn().mockResolvedValue("ok"),
    channel: () => {
      const api = {
        on: () => api,
        subscribe: (told: (status: string) => void) => {
          state.join = () => told("SUBSCRIBED");
          return api;
        },
      };
      return api;
    },
  }),
}));

const request = (name: string) => ({
  requestId: name,
  createdAt: "2026-10-08",
  sender: { id: name, displayName: name, exchangeId: name, avatarUrl: null },
});

async function settle() {
  for (let i = 0; i < 5; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

beforeEach(async () => {
  await clearStore(STORES.kv);
  sessionStorage.setItem("exchange-notes-messages-hub", JSON.stringify({ tab: "requests", query: "", scrollTop: 0 }));
  state.rows.mockReset().mockResolvedValue([]);
  state.requests.mockReset().mockResolvedValue([]);
  state.auth.mockReset().mockResolvedValue({ data: { session: { user: { id: "reader" } } } });
});

describe("Messages without a network", () => {
  it("keeps what the list showed", async () => {
    state.requests.mockResolvedValue([request("Kept Friend")]);
    render(<MessagesHub />);
    expect(await screen.findByText("Kept Friend")).toBeInTheDocument();
    await settle();

    const kept = await readConversationList<{ incoming: unknown[] }>("reader");
    expect(kept?.value.incoming).toHaveLength(1);
  });

  it("opens on the kept list, and says nothing is wrong, when the server cannot be reached", async () => {
    state.requests.mockResolvedValue([request("Kept Friend")]);
    const first = render(<MessagesHub />);
    await screen.findByText("Kept Friend");
    await settle();
    first.unmount();

    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    state.requests.mockRejectedValue(new TypeError("Failed to fetch"));
    state.rows.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<MessagesHub />);
    await settle();

    expect(screen.getByText("Kept Friend")).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load your conversations.")).not.toBeInTheDocument();
    log.mockRestore();
  });

  it("says when the list on screen was saved, while the server has not answered", async () => {
    state.requests.mockResolvedValue([request("Kept Friend")]);
    const first = render(<MessagesHub />);
    await screen.findByText("Kept Friend");
    await settle();
    first.unmount();

    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    state.requests.mockRejectedValue(new TypeError("Failed to fetch"));
    state.rows.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<MessagesHub />);
    await settle();

    expect(screen.getByText(/showing the copy saved today,/)).toBeInTheDocument();
    log.mockRestore();
  });

  it("says nothing about a copy once the server has answered", async () => {
    state.requests.mockResolvedValue([request("Kept Friend")]);
    const first = render(<MessagesHub />);
    await screen.findByText("Kept Friend");
    await settle();
    first.unmount();

    render(<MessagesHub />);
    await settle();

    expect(screen.queryByText(/showing the copy saved/)).toBeNull();
  });

  it("still says so when there is nothing kept either", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    state.requests.mockRejectedValue(new TypeError("Failed to fetch"));
    state.rows.mockRejectedValue(new TypeError("Failed to fetch"));
    render(<MessagesHub />);
    await settle();

    expect(screen.getByText("Couldn't load your conversations.")).toBeInTheDocument();
    log.mockRestore();
  });

  /* It said both: that the list could not be read, and "start your first
     conversation" under it (Chi, 2026-12-29). */
  it.each(["recent", "friends", "requests"])("does not call a list it could not read empty (%s), and asks again when told to", async (tab) => {
    sessionStorage.setItem("exchange-notes-messages-hub", JSON.stringify({ tab, query: "", scrollTop: 0 }));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    state.rows.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(<MessagesHub />);
    await settle();
    const empty = /Start your first conversation|No learning partners yet|No incoming requests/;
    expect(screen.queryByText(empty)).toBeNull();
    expect(screen.queryByRole("link", { name: "Find friends" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await settle();
    expect(screen.queryByText("Couldn't load your conversations.")).toBeNull();
    expect(screen.getByText(empty)).toBeInTheDocument();
    log.mockRestore();
  });

  /* The live connection asks again as it joins, and the page said "loading"
     until that had failed as well: a quarter of a minute (2026-12-29). */
  it("says so at the first failure, and shows the list when the next answer brings it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    let fail = () => {};
    let answer = () => {};
    state.rows
      .mockImplementationOnce(() => new Promise((_, no) => { fail = () => no(new TypeError("Failed to fetch")); }))
      .mockImplementationOnce(() => new Promise((yes) => { answer = () => yes([]); }));
    state.requests.mockResolvedValue([request("Late Friend")]);
    render(<MessagesHub />);
    await settle();
    act(() => state.join());
    fail();
    await settle();
    expect(screen.getByText("Couldn't load your conversations.")).toBeInTheDocument();
    expect(state.rows).toHaveBeenCalledTimes(2);

    answer();
    await settle();
    expect(screen.queryByText("Couldn't load your conversations.")).toBeNull();
    expect(screen.getByText("Late Friend")).toBeInTheDocument();
    log.mockRestore();
  });

  it("hands a kept conversation back only to the reader it was kept for", async () => {
    await keepConversation("reader", "c1", { messages: ["hi"] });

    expect((await readConversation("reader", "c1"))?.value).toEqual({ messages: ["hi"] });
    expect(await readConversation("someone-else", "c1")).toBeNull();
  });

  it("names a copy from today by its time, and an older one by its date as well", () => {
    const now = new Date(2026, 10, 10, 18, 0);
    expect(keptWhen(new Date(2026, 10, 10, 15, 12).toISOString(), "zh-TW", "今天 {time}", now)).toMatch(/^今天 .*3:12|^今天 15:12/);
    expect(keptWhen(new Date(2026, 10, 8, 15, 12).toISOString(), "en", "today, {time}", now)).toMatch(/11\/8/);
  });
});
