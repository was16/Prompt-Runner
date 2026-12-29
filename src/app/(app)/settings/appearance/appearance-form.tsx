"use client";

import { useState } from "react";

import { ChoiceGroup } from "@/components/choice-group";
import { APP_FONTS, type AppFontId, COOKIES, type ThemeId, THEMES } from "@/config/appearance";
import { remember } from "@/lib/remember";

/** Applies at once: the page's attributes change now, and the cookie covers the next visit. */
export function AppearanceForm({ startTheme, startFont }: { startTheme: ThemeId; startFont: AppFontId }) {
  const [theme, setTheme] = useState(startTheme);
  const [font, setFont] = useState(startFont);
  return (
    <div className="space-y-6">
      <ChoiceGroup
        label="Theme"
        options={THEMES}
        value={theme}
        onChange={(id) => {
          setTheme(id);
          document.documentElement.dataset.theme = id;
          remember(COOKIES.theme, id);
        }}
      />
      <ChoiceGroup
        label="Font"
        options={APP_FONTS}
        value={font}
        onChange={(id) => {
          setFont(id);
          document.documentElement.dataset.font = id;
          remember(COOKIES.font, id);
        }}
      />
      <div className="space-y-1 rounded-xl border bg-card p-5">
        <h2 className="text-xl">Lighthouse project status</h2>
        <p className="text-sm text-muted-foreground">
          The design phase is finished, and tests start on Monday with 6 people.
        </p>
      </div>
    </div>
  );
}
