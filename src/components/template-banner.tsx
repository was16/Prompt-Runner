import Image from "next/image";

/** Decorative, so the alternative text is empty. */
export function TemplateBanner({ url }: { url: string }) {
  return (
    <div className="relative aspect-4/1 w-full overflow-hidden rounded-xl bg-muted">
      {/* Signed URLs change on every request, so optimizing and caching them would not help. */}
      <Image src={url} alt="" fill unoptimized className="object-cover" />
    </div>
  );
}
