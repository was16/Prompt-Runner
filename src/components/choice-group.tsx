import type { ReactNode } from "react";

type Option<Id extends string> = { id: Id; label: string };

type Props<Id extends string> = {
  label: string;
  options: readonly Option<Id>[];
  value: string;
  onChange: (id: Id) => void;
  /** Shown before the label of an option. */
  mark?: (id: Id) => ReactNode;
};

/** One choice out of a few, as buttons. */
export function ChoiceGroup<Id extends string>({ label, options, value, onChange, mark }: Props<Id>) {
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={option.id === value}
            onClick={() => onChange(option.id)}
            className="flex min-h-9 max-w-full items-center gap-2 rounded-md border border-input bg-card px-3 py-1.5 text-left text-sm font-medium wrap-anywhere hover:bg-muted aria-pressed:border-accent-border aria-pressed:bg-accent aria-pressed:text-accent-foreground"
          >
            {mark?.(option.id)}
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
