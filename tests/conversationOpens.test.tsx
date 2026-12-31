import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* =========================================================
   A chat room opens at its newest message (Chi, 2026-12-30: 全部修)

   It used to be painted at the oldest and run down past all of them, for
   most of a second. "auto" would not do either: the app's scrollers are
   smooth in the stylesheet, and "auto" asks the stylesheet.
   ========================================================= */

type Told = (payload: { new: unknown }) => void;
const state = vi.hoisted(() => ({
  page: vi.fn(), kept: vi.fn(), close: () => {},
  /** The live channel's word of a new message. */
  tell: (() => {}) as (payload: { new: unknown }) => void,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }), usePathname: () => "/messages/room", useSearchParams: () => new URLSearchParams() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({
  removeChannel: vi.fn().mockResolvedValue("ok"),
  channel: () => {
    const api = {
      on: (_kind: string, filter: { event: string; table?: string }, told: Told) => {
        if (filter.event === "INSERT" && filter.table === "messages") state.tell = told;
        return api;
      },
      subscribe: () => api, send: vi.fn(), track: vi.fn(),
    };
    return api;
  },
}) }));
vi.mock("@/lib/supabase/sessionUser", () => ({ getSessionUser: async () => ({ id: "me" }) }));
vi.mock("@/lib/friends", () => ({
  getConversationContext: async () => ({ friend: { id: "mia", displayName: "Mia", exchangeId: "mia", avatarUrl: null }, canContact: true, mutedAt: null }),
  markConversationRead: async () => {}, hideConversationForUser: vi.fn(), setConversationMuted: vi.fn(), listFriends: async () => [],
}));
vi.mock("@/lib/messages/hiddenMessages", () => ({ listHiddenMessageIds: async () => new Set(), hideMessagesForUser: vi.fn() }));
vi.mock("@/lib/messages/history", () => ({ MESSAGE_PAGE_SIZE: 100, readMessagePage: state.page }));
vi.mock("@/lib/messages/receipts", async (original) => ({
  ...(await original<typeof import("@/lib/messages/receipts")>()), fetchReceiptsForMessages: async () => new Map(), markMessagesRead: async () => {},
}));
vi.mock("@/lib/offline/messages", async (original) => ({
  ...(await original<typeof import("@/lib/offline/messages")>()), readConversation: state.kept, keepConversation: async () => {},
}));
vi.mock("@/hooks/messages/useMessageReadings", () => ({ default: () => ({ readings: new Map(), stageOf: () => null, open: vi.fn(), toggle: vi.fn(), agree: vi.fn(), close: state.close }) }));
vi.mock("@/components/messages/DecodeSlot", () => ({ default: () => null }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ pair: ["en", "zh-TW"], learningLanguage: "en", supportLanguage: "zh-TW" }) }));
vi.mock("@/hooks/useVocabularyFriendPicker", () => ({ default: () => ({ friendPickerItem: null, shareCard: vi.fn(), friends: [], friendsLoading: false, friendsError: "", sendingFriendId: null, loadFriends: vi.fn(), handleClosePicker: vi.fn(), handlePickFriend: vi.fn() }) }));

import ConversationRoom from "@/components/messages/ConversationRoom";

const message = (id: number, body = `message ${id}`, sender = "mia") =>
  ({ id, conversation_id: "room", sender_id: sender, body, created_at: `2026-12-30T0${Math.floor(id / 60)}:${String(id % 60).padStart(2, "0")}:00Z` });
/** As the server gives them, the newest first. */
const page = (...ids: number[]) => ({ data: ids.map((id) => message(id)).reverse(), error: null });

/** How the room was scrolled, each time it was. */
const scrolled: unknown[] = [];
const settle = () => act(async () => { await new Promise((next) => setTimeout(next, 60)); });

beforeEach(() => {
  scrolled.length = 0;
  Element.prototype.scrollIntoView = (how) => { scrolled.push(typeof how === "object" ? how.behavior : how); };
  state.page.mockReset().mockResolvedValue(page(1, 2, 3));
  state.kept.mockReset().mockResolvedValue(null);
});

describe("a chat room", () => {
  it("is at its newest message when it is first seen, and never runs there", async () => {
    render(<ConversationRoom conversationId="room" />);
    // Already there in the very commit that shows them: nothing is painted before it.
    await waitFor(() => {
      expect(screen.getByText("message 3")).toBeInTheDocument();
      expect(scrolled).toHaveLength(1);
    });
    await settle();
    expect(scrolled).toEqual(["instant"]);
  });

  it("goes to it from the device's own copy too, and again as the server's answer comes", async () => {
    let answer: (given: unknown) => void = () => {};
    state.page.mockReturnValue(new Promise((done) => { answer = done; }));
    state.kept.mockResolvedValue({ savedAt: "2026-12-29T00:00:00Z", value: { friend: null, canContact: true, mutedAt: null, messages: [message(1), message(2)] } });
    render(<ConversationRoom conversationId="room" />);
    expect(await screen.findByText("message 2")).toBeInTheDocument();
    await settle();
    await act(async () => answer(page(1, 2, 3, 4)));
    expect(await screen.findByText("message 4")).toBeInTheDocument();
    await settle();
    expect(scrolled).toEqual(["instant", "instant"]);
  });

  it("glides to a message that comes while it is open", async () => {
    render(<ConversationRoom conversationId="room" />);
    await screen.findByText("message 3");
    await settle();
    act(() => state.tell({ new: message(4) }));
    expect(await screen.findByText("message 4")).toBeInTheDocument();
    await waitFor(() => expect(scrolled).toEqual(["instant", "smooth"]));
  });
});
