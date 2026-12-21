import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/* Blocking and reporting a person, and taking one's own words away
   (Chi, 2026-12-21: 封鎖與檢舉使用者, 匯出我的單字). */

const rpc = vi.hoisted(() => vi.fn());
const rows = vi.hoisted(() => ({ words: [] as unknown[], notes: [] as unknown[] }));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc }) }));
vi.mock("@/lib/supabase/sessionUser", () => ({ getSessionUser: async () => ({ id: "me" }) }));
vi.mock("@/lib/vocabulary/repository", () => ({ fetchVocabulary: async () => rows.words }));
vi.mock("@/lib/notes/repository", () => ({ fetchOwnNotes: async () => rows.notes }));

import BlockedPeople from "@/components/friends/BlockedPeople";
import PersonSafety from "@/components/friends/PersonSafety";
import ExportSheet from "@/components/settings/ExportSheet";
import type { FriendProfile } from "@/lib/friends";
import copy from "@/lib/i18n/en";

const mia = { id: "p1", displayName: "Mia", exchangeId: "mia-1", avatarUrl: null } as FriendProfile;
const safety = copy.friends.safety;

beforeEach(() => { rpc.mockReset(); vi.spyOn(console, "error").mockImplementation(() => {}); });

describe("the safety sheet", () => {
  it("asks once more before blocking, then says who was blocked", async () => {
    rpc.mockResolvedValue({ data: true, error: null });
    const onBlocked = vi.fn(), onClose = vi.fn();
    render(<PersonSafety open person={mia} onBlocked={onBlocked} onClose={onClose} />);
    fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^${safety.block}`) }));
    expect(rpc).not.toHaveBeenCalled();
    expect(screen.getByText(safety.confirm.replaceAll("{name}", "Mia"))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: safety.doBlock }));
    await waitFor(() => expect(onBlocked).toHaveBeenCalledWith(mia));
    expect(rpc).toHaveBeenCalledWith("block_person", { p_person_id: "p1" });
    expect(onClose).toHaveBeenCalled();
  });

  it("says so when it could not, and blocks nobody on the page", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "offline" } });
    const onBlocked = vi.fn(), onClose = vi.fn();
    render(<PersonSafety open person={mia} onBlocked={onBlocked} onClose={onClose} />);
    fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^${safety.block}`) }));
    fireEvent.click(screen.getByRole("button", { name: safety.doBlock }));
    await screen.findByText(safety.failed);
    expect(onBlocked).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("reporting a person", () => {
  it("asks what happened, not what is wrong with a reading", async () => {
    render(<PersonSafety open person={mia} onBlocked={vi.fn()} onClose={vi.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^${safety.report}`) }));
    expect(await screen.findByPlaceholderText(copy.reports.personPlaceholder)).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("the people blocked", () => {
  it("is nothing when it is nobody, and lifts a block", async () => {
    const onUnblocked = vi.fn();
    const view = render(<BlockedPeople people={[]} onUnblocked={onUnblocked} onFailed={vi.fn()} />);
    expect(view.container).toBeEmptyDOMElement();
    rpc.mockResolvedValue({ data: true, error: null });
    view.rerender(<BlockedPeople people={[mia]} onUnblocked={onUnblocked} onFailed={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: safety.unblock }));
    await waitFor(() => expect(onUnblocked).toHaveBeenCalledWith(mia));
    expect(rpc).toHaveBeenCalledWith("unblock_person", { p_person_id: "p1" });
  });
});

describe("the export", () => {
  const words = copy.settings.exportWords;

  it("makes a file that waits on a press of its own", async () => {
    const blobs: Blob[] = [];
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: (blob: Blob) => { blobs.push(blob); return "blob:words"; }, revokeObjectURL: vi.fn() }));
    rows.words = [{ id: "1", word: "umbrella", translation: "雨傘", wordLanguage: "en", translationLanguage: "zh-TW" }];
    render(<ExportSheet open onClose={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^${words.anki}`) }));
    const link = await screen.findByRole("link", { name: words.save });
    expect(link).toHaveAttribute("download", expect.stringMatching(/^exchange-notes-anki-\d{4}-\d\d-\d\d\.txt$/));
    expect(link).toHaveAttribute("href", "blob:words");
    expect(blobs).toHaveLength(1);
  });

  it("says there is nothing yet rather than handing over an empty file", async () => {
    rows.notes = [];
    render(<ExportSheet open onClose={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^${words.notes}`) }));
    await screen.findByText(words.noNotes);
    expect(screen.queryByRole("link", { name: words.save })).toBeNull();
  });
});
