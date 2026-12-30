import { render, screen } from "@testing-library/react";
import { useRef } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import YumiRingOverlay from "@/components/home/yumi/YumiRingOverlay";
import { COACH_FINISHED, setCoachStep } from "@/lib/home/tutorialCoach";
import { familyForPreview } from "@/lib/shop/family";

/* Standard Home's key to today's cards (Chi, 2026-12-28: 首頁放明顯的複習鍵).
   Cosmic's is in tests/cosmicObsidianBridge.test.tsx. */

vi.mock("@/lib/yumi3d/scene", () => ({ createYumiScene: vi.fn(() => new Promise(() => {})) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/contexts/LexiconSearchContext", () => ({ useLexiconSearchSheet: () => ({ openSearch: vi.fn() }) }));

type Notices = { unread: number; friendRequests: number; reviewDue: number } | null;
function Home({ notices }: { notices: Notices }) {
  const stageRef = useRef<HTMLDivElement>(null);
  return (
    <div ref={stageRef}>
      <YumiRingOverlay stageRef={stageRef} notices={notices}><div data-yumi-figure="" /></YumiRingOverlay>
    </div>
  );
}
const link = (name: RegExp) => screen.queryByRole("link", { name, hidden: true });

beforeEach(() => { setCoachStep(COACH_FINISHED); familyForPreview({ companions: {} }); });

describe("today's cards on Standard Home", () => {
  it("is a key of its own, apart from the messages' and the friends' chips", async () => {
    render(<Home notices={{ unread: 2, friendRequests: 0, reviewDue: 12 }} />);
    const key = link(/Review today's/)!;
    expect(key).toHaveAttribute("href", "/review");
    expect(key).toHaveAttribute("data-home-review");
    expect(key).toHaveTextContent("+3 a word");
    // Nobody to feed: nothing is said of it.
    expect(key).not.toHaveTextContent("feeds your companions");
    const messages = link(/Messages/)!;
    expect(messages).toHaveAttribute("href", "/messages");
    expect(messages.parentElement!.contains(key)).toBe(false);
    expect(link(/Friends/)).toBeNull();
  });

  /* At the end of the column under her they fell below an iPhone's screen
     whenever there were cards to review (2026-12-29). */
  it("has the messages' and the friends' chips at the screen's foot, not under the review key", () => {
    render(<Home notices={{ unread: 2, friendRequests: 1, reviewDue: 12 }} />);
    const foot = document.querySelector("[data-home-foot]")!;
    expect(foot.contains(link(/Messages/))).toBe(true);
    expect(foot.contains(link(/Friends/))).toBe(true);
    expect(foot.contains(link(/Review today's/))).toBe(false);
    /* Outside the ring, whose transform carries everything in it with her. */
    expect(foot.closest("[data-yumi-ring]")).toBeNull();
  });

  it("says that it feeds them while one of Yumi's little ones is still growing", () => {
    familyForPreview({ companions: { "pal-fox": { since: 0, words: 332 } } });
    const view = render(<Home notices={{ unread: 0, friendRequests: 0, reviewDue: 1 }} />);
    expect(link(/Review today's/)).toHaveTextContent("feeds your companions");
    view.unmount();

    familyForPreview({ companions: { "pal-fox": { since: 0, words: 333 } } });
    render(<Home notices={{ unread: 0, friendRequests: 0, reviewDue: 1 }} />);
    expect(link(/Review today's/)).not.toHaveTextContent("feeds your companions");
  });

  it("is not there with nothing due, nor before the library is in", () => {
    const view = render(<Home notices={{ unread: 0, friendRequests: 0, reviewDue: 0 }} />);
    expect(document.querySelector("[data-home-notice]")).toBeNull();
    view.unmount();
    render(<Home notices={null} />);
    expect(document.querySelector("[data-home-notice]")).toBeNull();
  });
});
