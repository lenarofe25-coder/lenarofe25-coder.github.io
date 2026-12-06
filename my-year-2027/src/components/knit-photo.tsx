"use client";
import { useMediaUrl } from "@/lib/media";
import { KnittingGlyph } from "./glyphs";
import { cn } from "@/lib/cn";

export function KnitPhoto({ id, className, name }: { id?: string; className?: string; name?: string }) {
  const url = useMediaUrl(id);
  return (
    <div className={cn("relative overflow-hidden bg-gradient-to-br from-[#DCE5D7] to-[#F4EBDD]", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={name ?? ""} className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full w-full place-items-center text-sage-deep/60"><KnittingGlyph size={48} /></div>
      )}
    </div>
  );
}
