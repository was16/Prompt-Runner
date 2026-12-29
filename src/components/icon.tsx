const PATHS = {
  plus: "M12 5v14M5 12h14",
  run: "M6 4l13 8-13 8z",
  history: "M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z",
  template: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  settings: "M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 104 0 2 2 0 00-4 0M6 17a2 2 0 104 0 2 2 0 00-4 0",
  menu: "M4 5h16v14H4zM10 5v14",
  integrations: "M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4",
  users: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7M3 20a6 6 0 0112 0M16 4.5a3.5 3.5 0 010 6.5M18 14.5a6 6 0 013 5.5",
  usage: "M4 20h16M7 16v-5M12 16V6M17 16v-8",
  appearance:
    "M12 8a4 4 0 100 8 4 4 0 000-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  signOut: "M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-[18px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
