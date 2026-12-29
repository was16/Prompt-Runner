import Image from "next/image";

import { cn } from "@/lib/utils";

/** Decorative, so the alternative text is empty. Without an image it shows a neutral drawing. */
export function TemplateBanner({ url, className }: { url: string | null; className?: string }) {
  return (
    <div className={cn("relative aspect-4/1 w-full overflow-hidden rounded-xl bg-art", className)}>
      {url ? (
        // Signed URLs change on every request, so optimizing and caching them would not help.
        <Image src={url} alt="" fill unoptimized className="object-cover" />
      ) : (
        <svg viewBox="0 0 400 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="size-full">
          <path d="M0 96L110 74l90 9 110-44 90 7v54H0z" className="fill-primary/20" />
          <path
            d="M40 74l80-17 80 8 84-34 70-9"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-primary"
          />
          <circle cx="354" cy="22" r="7" className="fill-primary" />
        </svg>
      )}
    </div>
  );
}
