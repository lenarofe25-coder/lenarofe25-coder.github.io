"use client";
import { useMediaUrl } from "@/lib/media";
import type { Book } from "@/lib/types";
import { cn } from "@/lib/cn";

/** Couverture : photo si disponible, sinon couverture typographique dessinée. */
export function BookCover({ book, className }: { book: Book; className?: string }) {
  const url = useMediaUrl(book.coverId);
  const dark = book.coverColor === "#705D4C";
  return (
    <div className={cn("relative aspect-[2/3] overflow-hidden rounded-[0.9rem] shadow-[2px_6px_16px_-6px_rgb(63_50_41/.45)]", className)} style={{ background: book.coverColor, containerType: "inline-size" }}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={book.title} className="h-full w-full object-cover" />
      ) : (
        <div className={cn("flex h-full flex-col p-[9%] text-center", dark ? "text-cream" : "text-ink")}>
          <div className={cn("mx-auto h-px w-1/2", dark ? "bg-cream/50" : "bg-ink/30")} />
          <p className="mt-[12%] line-clamp-4 font-display text-[clamp(0.75rem,13cqw,1.4rem)] font-medium italic leading-tight">{book.title || "Sans titre"}</p>
          <p className="mt-auto line-clamp-2 text-[9px] font-semibold uppercase tracking-[0.18em] opacity-75">{book.author}</p>
          <div className={cn("mx-auto mt-2 h-px w-1/3", dark ? "bg-cream/50" : "bg-ink/30")} />
        </div>
      )}
      <span className="pointer-events-none absolute inset-y-0 left-0 w-[6%] bg-gradient-to-r from-black/15 to-transparent" />
    </div>
  );
}
