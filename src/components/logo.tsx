/** Decorative: the product name is always written or labelled next to it. */
export function Logo({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={`shrink-0 text-primary-foreground ${className}`}>
      <rect width="28" height="28" rx="7" className="fill-primary" />
      <path
        d="M6 20l5.5-5 4 2.5L22 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="8" r="2.8" fill="currentColor" />
    </svg>
  );
}
