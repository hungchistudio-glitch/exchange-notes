import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import VocabularyEditModal from "@/components/vocabulary/detail/VocabularyEditModal";
import type { VocabularyItem } from "@/lib/types/app";
import { lacksExample } from "@/lib/vocabulary/missingExample";

vi.mock("@/hooks/useDisplayLanguages", () => ({
  default: () => ({
    learningLanguage: "es",
    supportLanguage: "fr",
    pair: ["es", "fr"],
  }),
}));

const item = {
  id: "word-1",
  user_id: "reader-1",
  word: "hola",
  translation: "bonjour",
  language: "es",
  word_language: "es",
  translation_language: "fr",
  texts: { es: "hola", fr: "bonjour", en: "hello" },
  examples: { es: "Hola, amiga.", fr: "Bonjour, mon amie." },
  category: "other",
  favorite: false,
  part_of_speech: null,
  example_sentence: "Hola, amiga.",
  translated_example: "Bonjour, mon amie.",
  image_url: null,
  confidence: "high",
  status: "new",
  created_at: "2026-09-11T00:00:00.000Z",
  updated_at: "2026-09-11T00:00:00.000Z",
} as VocabularyItem;

describe("the multilingual vocabulary editor", () => {
  it("labels and persists the actual Spanish → French card sides", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <VocabularyEditModal
        open
        item={item}
        onClose={() => {}}
        onSave={onSave}
      />,
    );

    const spanish = screen.getByLabelText("Spanish");
    const french = screen.getByLabelText("French");
    expect(spanish).toHaveValue("hola");
    expect(french).toHaveValue("bonjour");
    expect(screen.queryByLabelText("Traditional Chinese")).not.toBeInTheDocument();

    await user.clear(spanish);
    await user.type(spanish, "buenas tardes");
    await user.clear(french);
    await user.type(french, "bonsoir");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        word: "buenas tardes",
        translation: "bonsoir",
        texts: {
          es: "buenas tardes",
          fr: "bonsoir",
          en: "hello",
        },
      }),
    );
  });

  /* 2026-12-30: words without an example are given one in the background, and
     a sentence the reader took out must not come back that way. */
  async function save(word: VocabularyItem, change: (user: ReturnType<typeof userEvent.setup>) => Promise<void>) {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<VocabularyEditModal open item={word} onClose={() => {}} onSave={onSave} />);
    await change(user);
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    return onSave.mock.calls[0][0];
  }

  it("keeps an example that was taken out as taken out", async () => {
    const saved = await save(item, async (user) => {
      await user.clear(screen.getByLabelText("Spanish example"));
    });

    expect(saved).toMatchObject({
      examples: { es: "", fr: "Bonjour, mon amie." },
      example_sentence: null,
      translated_example: "Bonjour, mon amie.",
    });
    expect(lacksExample({ ...item, ...saved })).toBe(false);
  });

  it("does not take a word that never had one for one whose example was taken out", async () => {
    const bare = { ...item, examples: {}, example_sentence: null, translated_example: null } as VocabularyItem;
    const saved = await save(bare, async (user) => {
      await user.type(screen.getByLabelText("French"), " !");
    });

    expect(saved.examples).toEqual({});
    expect(lacksExample({ ...bare, ...saved })).toBe(true);
  });
});
