import { ChoiceGroup } from "@/components/choice-group";
import { DECK_COLORS, DECK_FONTS } from "@/config/deck-style";

type Props = {
  color: string;
  font: string;
  onColor: (id: string) => void;
  onFont: (id: string) => void;
};

/** Submits `deck_color` and `deck_font` with the form around it. */
export function StylePicker({ color, font, onColor, onFont }: Props) {
  return (
    <div className="space-y-4">
      <input type="hidden" name="deck_color" value={color} />
      <input type="hidden" name="deck_font" value={font} />
      <ChoiceGroup
        label="Slide color"
        options={DECK_COLORS}
        value={color}
        onChange={onColor}
        mark={(id) => (
          <span
            aria-hidden="true"
            className="size-3.5 rounded-full ring-1 ring-foreground/25"
            style={{ backgroundColor: `#${DECK_COLORS.find((item) => item.id === id)?.accent}` }}
          />
        )}
      />
      <ChoiceGroup label="Slide font" options={DECK_FONTS} value={font} onChange={onFont} />
    </div>
  );
}
