import { deckStyle } from "@/config/deck-style";
import { chooseLayout } from "@/server/deck/choose-layout";
import { deckSchema } from "@/server/deck/deck";

type StoredDeck = { output_json: unknown; deck_color: string | null; deck_font: string | null };

/** What the page needs to draw the slides. Null for runs without slides, or from before layouts existed. */
export function toPreview(run: StoredDeck) {
  const deck = deckSchema.safeParse(run.output_json);
  if (!deck.success) return null;
  return {
    title: deck.data.title,
    slides: deck.data.slides.map((slide) => ({ ...slide, layout: chooseLayout(slide) })),
    style: deckStyle(run.deck_color, run.deck_font),
  };
}

export type DeckPreview = NonNullable<ReturnType<typeof toPreview>>;
