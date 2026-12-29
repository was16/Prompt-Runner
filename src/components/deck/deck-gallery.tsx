"use client";

import { type ReactNode, useState } from "react";

type Slide = { title: string; notes: string; picture: ReactNode };

/** One large slide, with the others as buttons below it. */
export function DeckGallery({ slides }: { slides: Slide[] }) {
  const [index, setIndex] = useState(0);
  const { title, notes, picture } = slides[index];
  const position = `Slide ${index + 1} of ${slides.length}`;
  return (
    <section aria-label="Slides" className="space-y-3">
      <div className="overflow-hidden rounded-lg border">{picture}</div>
      <p aria-live="polite" className="sr-only">{`${position}: ${title}`}</p>
      <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
        {slides.map((slide, number) => (
          <li key={number} className="relative">
            <div aria-hidden="true" className="overflow-hidden rounded-md border">
              {slide.picture}
            </div>
            <button
              type="button"
              aria-label={`Slide ${number + 1}: ${slide.title}`}
              aria-current={number === index}
              onClick={() => setIndex(number)}
              className="absolute inset-0 rounded-md aria-[current=true]:ring-2 aria-[current=true]:ring-ring"
            />
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        {position}. The preview is close to the file, but line breaks can differ.
      </p>
      {notes && (
        <div className="space-y-1 rounded-xl border bg-card p-4">
          <h2 className="text-base">Speaker notes</h2>
          <p className="text-sm wrap-anywhere whitespace-pre-wrap text-muted-foreground">{notes}</p>
        </div>
      )}
    </section>
  );
}
