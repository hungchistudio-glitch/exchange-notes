import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WardrobeState } from "@/lib/shop/wallet";
import type { VocabularyItem } from "@/lib/types/app";
import type { YumiSceneHandle } from "@/lib/yumi3d/scene";

/* Yumi's little ones on both homes (Chi, 2026-12-10: 蛋會在首頁告訴你 ·
   摸一下，牠說單字 · 首頁靠近看): components/family. */

const services = vi.hoisted(() => ({
  items: [] as unknown[],
  grade: vi.fn(),
  spoken: vi.fn(),
  update: vi.fn(),
  wallet: { meet: vi.fn(), hatch: vi.fn(), load: vi.fn(), wear: vi.fn() },
}));
vi.mock("@/hooks/preferences/useInterfaceLanguage", () => ({ default: () => "english" }));
vi.mock("@/hooks/useDisplayLanguages", () => ({ default: () => ({ learningLanguage: "it", supportLanguage: "en" }) }));
vi.mock("@/contexts/VocabularyContext", () => ({ useOptionalVocabulary: () => ({ items: services.items, updateItem: services.update }) }));
vi.mock("@/lib/review/saveReviewResult", () => ({ saveReviewResult: services.grade }));
vi.mock("@/lib/spokenWords", async original => ({ ...(await original<typeof import("@/lib/spokenWords")>()), playSpoken: services.spoken, stopSpoken: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/shop/wallet", async original => ({ ...(await original<typeof import("@/lib/shop/wallet")>()), createSupabaseWallet: () => services.wallet }));
vi.mock("@/components/starweaver/RelicReveal", () => ({
  default: ({ item, labels, wear, onHatched, onWear, onCarryOn, choose }: { item: { id: string }; labels: { wearNote?: string | null }; wear: string | null; onHatched: () => void; onWear: () => void; onCarryOn: () => void; choose?: React.ReactNode }) => (
    <div data-testid="reveal" data-item={item.id} data-wear={wear ?? ""}>
      <button onClick={onHatched}>shell opens</button><button onClick={onWear}>wear</button><button onClick={onCarryOn}>carry on</button>
      {labels.wearNote && <span data-testid="note">{labels.wearNote}</span>}
      {choose}
    </div>
  ),
}));

const DAY = 86_400_000;
const word = (id: string, over: Partial<VocabularyItem> = {}) => ({
  id, user_id: "me", word: `parola-${id}`, translation: `word-${id}`, language: "it", word_language: "it", translation_language: "en",
  next_review_at: new Date(Date.now() - DAY).toISOString(), created_at: new Date(0).toISOString(), ...over,
}) as unknown as VocabularyItem;

type Told = Pick<WardrobeState, "companions" | "friends" | "egg">;
const told = (over: Partial<Told> = {}): Told => ({ companions: {}, friends: [], egg: null, ...over });

beforeEach(() => {
  services.items = [];
  for (const spy of [services.grade, services.spoken, services.update, ...Object.values(services.wallet)]) spy.mockReset();
});

describe("the word it says", () => {
  it("is one that is due, in the language being learned, and not the one just said", async () => {
    const { wordToSay } = await import("@/lib/shop/companionWords");
    const items = [
      word("later", { next_review_at: new Date(Date.now() + DAY).toISOString() }),
      word("bare", { translation: "" }),
      word("old", { next_review_at: new Date(Date.now() - 9 * DAY).toISOString() }),
      word("new"),
    ];
    const say = (said: string[] = [], random = 0) => wordToSay(items, "it", "en", new Set(said), Date.now(), () => random)?.item.id ?? null;
    expect(say()).toBe("old");
    expect(say([], 0.99)).toBe("new");
    expect(say(["old"])).toBe("new");
    expect(say(["old", "new"])).toBeNull();
  });

  it("is a review like any other: remembered makes it glad, forgotten costs nothing", async () => {
    const { default: CompanionWord } = await import("@/components/family/CompanionWord");
    services.items = [word("a"), word("b")];
    services.grade.mockResolvedValueOnce({ status: "learning" }).mockRejectedValueOnce(new Error("no signal")).mockResolvedValueOnce({ status: "learning" });
    const glad = vi.fn(), kind = vi.fn(), awake = vi.fn();
    render(<CompanionWord pet="pal-fox" name="the fox" onSay={awake} onGlad={glad} onKind={kind} />);
    fireEvent.click(screen.getByRole("button", { name: /Hear a word/ }));
    expect(services.spoken).toHaveBeenCalledTimes(1);
    expect(awake).toHaveBeenCalledTimes(1);
    const first = services.spoken.mock.calls[0][0].text.slice(-1);
    // Its meaning is not shown until it is asked for.
    expect(screen.queryByText(`word-${first}`)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show the meaning" }));
    expect(screen.getByText(`word-${first}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "I remember" }));
    await waitFor(() => expect(glad).toHaveBeenCalledOnce());
    expect(services.grade).toHaveBeenLastCalledWith(expect.objectContaining({ id: first }), "good");
    expect(services.update).toHaveBeenCalledWith(expect.objectContaining({ id: first, status: "learning" }));

    fireEvent.click(screen.getByRole("button", { name: "Hear another" }));
    const second = services.spoken.mock.calls[1][0].text.slice(-1);
    expect(second).not.toBe(first);
    fireEvent.click(screen.getByRole("button", { name: "Show the meaning" }));
    // Not saved is said, and can be pressed again.
    fireEvent.click(screen.getByRole("button", { name: "Not yet" }));
    await waitFor(() => expect(services.grade).toHaveBeenLastCalledWith(expect.objectContaining({ id: second }), "again"));
    expect(await screen.findByText(/was not saved/)).toBeInTheDocument();
    expect(kind).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Not yet" }));
    await waitFor(() => expect(kind).toHaveBeenCalledOnce());
    expect(glad).toHaveBeenCalledOnce();
  });
});

describe("the egg at home", () => {
  const ready = { id: "egg-1", words: 33, needed: 33 };
  it("hatches there, and the page learns who only once the shell is open", async () => {
    const [{ default: EggAtHome }, { getFamily }] = await Promise.all([import("@/components/family/EggAtHome"), import("@/lib/shop/family")]);
    const state = told({ companions: { "hatch-dragon": { since: Date.now(), words: 0 } } });
    services.wallet.hatch.mockResolvedValue({ item: "hatch-dragon", state: { ...state, outfit: {} } });
    render(<EggAtHome egg={ready} shown outfit={{}} hatchlings={0} />);
    fireEvent.click(screen.getByRole("button", { name: /rocking/ }));
    expect(await screen.findByTestId("reveal")).toHaveAttribute("data-item", "hatch-dragon");
    expect(services.wallet.hatch).toHaveBeenCalledExactlyOnceWith("egg-1");
    expect(getFamily().companions).toEqual({});
    fireEvent.click(screen.getByText("shell opens"));
    expect(Object.keys(getFamily().companions)).toEqual(["hatch-dragon"]);
    // On its way home, it is asked once what it will be called (Chi, 2026-12-31: 幫牠取名字).
    fireEvent.click(screen.getByText("carry on"));
    expect(screen.getByTestId("reveal")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Maybe later" })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  Ember  " } });
    fireEvent.click(screen.getByRole("button", { name: "That's its name" }));
    expect(screen.queryByTestId("reveal")).toBeNull();
    const { getCare } = await import("@/lib/shop/petCare");
    expect(getCare().pets["hatch-dragon"]?.name).toBe("Ember");
  });

  /* Chi, 2026-12-19: 如果已佩戴三個寵物在身邊，應該要有選擇替換掉哪個寵物. */
  const THREE_BESIDE = { neck: "pal-fox", head: "pal-hermit-crab", earrings: "pal-bat" };
  const before = told({ companions: { "pal-fox": { since: 0, words: 1 }, "pal-hermit-crab": { since: 0, words: 1 }, "pal-bat": { since: 0, words: 1 } } });
  it("asks who goes home when every seat beside her is taken, and seats the new one", async () => {
    const [{ default: EggAtHome }, { forgetBeside, besideNow }] = await Promise.all([import("@/components/family/EggAtHome"), import("@/lib/shop/besideHer")]);
    window.localStorage.clear();
    forgetBeside();
    const state = { ...before, companions: { ...before.companions, "hatch-cloud-lamb": { since: Date.now(), words: 0 } }, outfit: THREE_BESIDE };
    services.wallet.hatch.mockResolvedValue({ item: "hatch-cloud-lamb", state });
    services.wallet.load.mockResolvedValue({ outfit: THREE_BESIDE });
    services.wallet.wear.mockImplementation(async (outfit: object) => ({ outfit }));
    render(<EggAtHome egg={ready} shown outfit={THREE_BESIDE} hatchlings={0} />);
    fireEvent.click(screen.getByRole("button", { name: /rocking/ }));
    fireEvent.click(await screen.findByText("shell opens"));
    // Its slot is empty: nothing comes off.
    expect(screen.queryByTestId("note")).toBeNull();
    fireEvent.click(screen.getByText("wear"));
    const faces = screen.getAllByRole("listitem").map(item => item.querySelector("button")!);
    expect(faces).toHaveLength(3);
    expect(services.wallet.wear).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Hermit/i }));
    await waitFor(() => expect(screen.getByTestId("reveal")).toHaveAttribute("data-wear", "worn"));
    expect(services.wallet.wear).toHaveBeenCalledWith({ ...THREE_BESIDE, pin: "hatch-cloud-lamb" });
    const now = besideNow({ ...THREE_BESIDE, pin: "hatch-cloud-lamb" });
    expect(now.beside[0]).toBe("hatch-cloud-lamb");
    expect(now.beside).not.toContain("pal-hermit-crab");
    expect(now.resting).toEqual(["pal-hermit-crab"]);
  });

  it("says what comes off where its slot is taken, and then takes that one's seat without asking", async () => {
    const [{ default: EggAtHome }, { forgetBeside, besideNow }] = await Promise.all([import("@/components/family/EggAtHome"), import("@/lib/shop/besideHer")]);
    window.localStorage.clear();
    forgetBeside();
    const state = { ...before, companions: { ...before.companions, "hatch-phoenix": { since: Date.now(), words: 0 } }, outfit: THREE_BESIDE };
    services.wallet.hatch.mockResolvedValue({ item: "hatch-phoenix", state });
    services.wallet.load.mockResolvedValue({ outfit: THREE_BESIDE });
    services.wallet.wear.mockImplementation(async (outfit: object) => ({ outfit }));
    render(<EggAtHome egg={ready} shown outfit={THREE_BESIDE} hatchlings={0} />);
    fireEvent.click(screen.getByRole("button", { name: /rocking/ }));
    fireEvent.click(await screen.findByText("shell opens"));
    expect(screen.getByTestId("note").textContent).toMatch(/Hermit.*Hats/i);
    fireEvent.click(screen.getByText("wear"));
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    await waitFor(() => expect(screen.getByTestId("reveal")).toHaveAttribute("data-wear", "worn"));
    expect(besideNow({ ...THREE_BESIDE, head: "hatch-phoenix" }).beside[0]).toBe("hatch-phoenix");
  });

  it("can be tried again when nothing answered", async () => {
    const { default: EggAtHome } = await import("@/components/family/EggAtHome");
    services.wallet.hatch.mockRejectedValue(new Error("no signal"));
    render(<EggAtHome egg={ready} shown outfit={{}} hatchlings={0} />);
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText(/try again/i)).toBeInTheDocument();
    expect(screen.queryByTestId("reveal")).toBeNull();
  });
});

describe("coming up to a piece", () => {
  function scene() {
    const handle = { lookClosely: vi.fn(() => true), lookAt: vi.fn(), turnClose: vi.fn(), stirPiece: vi.fn(), closeness: vi.fn(() => 0) };
    return { handle, giveBack: vi.fn(), lend() { return { handle: handle as unknown as YumiSceneHandle, giveBack: this.giveBack }; } };
  }
  it("borrows her canvas, goes from piece to piece, and gives it back", async () => {
    const { default: PieceCloseUp } = await import("@/components/family/PieceCloseUp");
    const her = scene(), gone = vi.fn();
    const home = document.createElement("button");
    document.body.append(home);
    home.focus();
    const { unmount } = render(<PieceCloseUp piece="beret" outfit={{ neck: "pal-fox", head: "beret" }} lend={() => her.lend()} onGone={gone} />);
    expect(screen.getByRole("dialog")).toHaveAccessibleName(/beret/i);
    expect(her.handle.lookClosely).toHaveBeenLastCalledWith(expect.objectContaining({ id: "beret" }));
    expect(screen.queryByRole("button", { name: /Hear a word/ })).toBeNull();
    const pieces = [...document.querySelectorAll<HTMLButtonElement>("[data-piece-close-up] li button")];
    // From her head down, whatever order they went on in.
    expect(pieces.map(key => key.getAttribute("aria-pressed"))).toEqual(["true", "false"]);
    fireEvent.click(pieces[1]);
    expect(her.handle.lookClosely).toHaveBeenLastCalledWith(expect.objectContaining({ id: "pal-fox" }));
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(gone).toHaveBeenCalledOnce());
    expect(her.giveBack).not.toHaveBeenCalled();
    act(() => unmount());
    expect(her.giveBack).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(home);
    home.remove();
  });

  it("goes straight home when she is not there, or is no longer wearing it", async () => {
    const { default: PieceCloseUp } = await import("@/components/family/PieceCloseUp");
    const gone = vi.fn();
    render(<PieceCloseUp piece="beret" outfit={{ head: "beret" }} lend={() => null} onGone={gone} />).unmount();
    expect(gone).toHaveBeenCalled();
    const her = scene(), off = vi.fn();
    her.handle.lookClosely.mockReturnValue(false);
    render(<PieceCloseUp piece="beret" outfit={{ head: "beret" }} lend={() => her.lend()} onGone={off} />);
    await waitFor(() => expect(off).toHaveBeenCalled());
  });
});
