import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));

const supabaseUpdate = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: () => ({
      update: (values: unknown) => {
        supabaseUpdate(values);
        return { eq: async () => ({ error: null }) };
      },
    }),
  }),
}));

vi.mock("@/components/onboarding/steps/NameStep", () => ({
  default: ({ onContinue }: { onContinue: () => void }) => (
    <div>
      <h1>Name step</h1>
      <button type="button" onClick={onContinue}>
        Save name
      </button>
    </div>
  ),
}));

import OnboardingFlow from "@/components/onboarding/OnboardingFlow";
import { setInterfaceLanguage } from "@/lib/appPreferences";
import english from "@/lib/i18n/en";

describe("onboarding in two pages", () => {
  beforeEach(() => {
    setInterfaceLanguage("english");
    supabaseUpdate.mockClear();
  });

  const flow = (initialStep: string | null = null) => (
    <OnboardingFlow
      userId="reader-1"
      initialDisplayName="Benny"
      initialExchangeId="benny_f"
      initialAvatarUrl={null}
      initialNativeLanguage={null}
      initialLearningLanguage={null}
      initialStep={initialStep}
    />
  );

  it("opens on the languages, with no welcome or app-language page before it", () => {
    render(flow());

    expect(
      screen.getByRole("heading", { name: english.onboarding.languages.title }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Choose your app language" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Welcome to Exchange Notes" })).toBeNull();
  });

  /* Chi, 2026-12-29: 「繼續」固定在看得到的地方. The page is longer than an
     iPhone in Safari shows, so the key stands on the foot that stays. */
  it("keeps the way on at the foot of the screen", () => {
    const { container } = render(flow());
    const foot = container.querySelector("[data-step-foot]")!;
    expect(foot.className).toMatch(/\bsticky\b.*\bbottom-0\b/);
    expect(foot).toContainElement(screen.getByRole("button", { name: "Continue" }));
  });

  it("lets the app's language follow the language the reader speaks", async () => {
    render(flow());

    const speak = screen.getByRole("radiogroup", { name: english.onboarding.languages.nativeLabel });
    fireEvent.click(within(speak).getByRole("radio", { name: "Français" }));

    expect(
      await screen.findByRole("button", { name: "Continuer" }),
    ).toBeInTheDocument();
  });

  /*
   * The loop a new reader in Taiwan filmed on 2026-09-25 went back to the
   * language gate after the name. Each page only ever moves forward now.
   */
  it("saves the languages, then finishes on the name page", async () => {
    render(flow());

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(supabaseUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ onboarding_step: "name" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Save name" }));

    expect(supabaseUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ onboarding_completed: true, onboarding_step: null }),
    );
    expect(
      screen.queryByRole("heading", { name: english.onboarding.languages.title }),
    ).toBeNull();
  });

  it("resumes at the name for a reader who saved their languages already", () => {
    render(flow("name"));

    expect(screen.getByRole("heading", { name: "Name step" })).toBeInTheDocument();
  });
});
