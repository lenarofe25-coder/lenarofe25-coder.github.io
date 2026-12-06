import type { SVGProps } from "react";
import { BookOpen, Coffee, Dumbbell, Feather, Flower2, Heart, Music, Palette, Sparkles, Sprout } from "lucide-react";

/* Pictogrammes dessinés pour les quatre activités (trait fin, style « carnet »). */
type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 24): SVGProps<SVGSVGElement> => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round",
});

export function ReadingGlyph({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M12 6.5C10 5 7.3 4.6 4 5v12.6c3.3-.4 6 0 8 1.5 2-1.5 4.7-1.9 8-1.5V5c-3.3-.4-6 0-8 1.5Z" />
      <path d="M12 6.5v12.6" />
      <path d="M15.5 4.6v5l1.3-1 1.3 1V4.7" fill="currentColor" fillOpacity=".15" />
    </svg>
  );
}
export function EnglishGlyph({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M4.5 6.5c0-1.4 1.1-2.5 2.5-2.5h10c1.4 0 2.5 1.1 2.5 2.5v6.5c0 1.4-1.1 2.5-2.5 2.5h-5.2L8 19v-3.5H7c-1.4 0-2.5-1.1-2.5-2.5Z" />
      <path d="M8.2 12.2 10 7.6l1.8 4.6M8.8 10.8h2.4" />
      <path d="M14.2 9.6c.3-.5.8-.7 1.3-.7.8 0 1.3.5 1.3 1.3v2M16.8 11c-.3-.2-.7-.3-1.1-.3-.9 0-1.6.4-1.6 1 0 .5.4.8 1 .8.8 0 1.4-.5 1.7-1" />
    </svg>
  );
}
export function KnittingGlyph({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="11" cy="13" r="6.5" />
      <path d="M5.2 10.5c3.2-.6 7.6.3 11 3M5.6 15.4c3.4-1.2 7.6-.8 10.8 1.6M8 7.6c2.4 1.4 4.4 4.6 4.6 10.8M12.6 6.6c1.4 2 2.2 4.4 2 7" />
      <path d="M15.5 3.5 21 9M20.2 2.6 13.6 9.4" />
      <circle cx="15.3" cy="3.3" r=".7" fill="currentColor" />
      <circle cx="20.5" cy="2.4" r=".7" fill="currentColor" />
    </svg>
  );
}
export function StudyGlyph({ size, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      <path d="m2.8 9 9.2-4.5L21.2 9 12 13.5Z" />
      <path d="M6.5 11v4.4c1.4 1.3 3.3 2 5.5 2s4.1-.7 5.5-2V11" />
      <path d="M21.2 9v5.2" />
      <circle cx="21.2" cy="15.3" r=".9" fill="currentColor" />
    </svg>
  );
}

const EXTRA: Record<string, typeof Sparkles> = { sparkles: Sparkles, heart: Heart, flower: Flower2, feather: Feather, coffee: Coffee, music: Music, palette: Palette, sprout: Sprout, sport: Dumbbell, book: BookOpen };
export const ICON_CHOICES = ["sparkles", "heart", "flower", "feather", "coffee", "music", "palette", "sprout", "sport"];

export function ActivityIcon({ icon, size = 22, className }: { icon: string; size?: number; className?: string }) {
  switch (icon) {
    case "reading": return <ReadingGlyph size={size} className={className} />;
    case "english": return <EnglishGlyph size={size} className={className} />;
    case "knitting": return <KnittingGlyph size={size} className={className} />;
    case "study": return <StudyGlyph size={size} className={className} />;
    default: {
      const I = EXTRA[icon] ?? Sparkles;
      return <I size={size} strokeWidth={1.5} className={className} />;
    }
  }
}

/* Illustrations des états vides : aquarelle douce + trait brun. */
export type IllustrationName = "flowers" | "books" | "yarn" | "moon" | "cup" | "chart" | "notebook" | "cap";

export function Illustration({ name, size = 132 }: { name: IllustrationName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden>
      <defs>
        <radialGradient id={`ill-${name}`} cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor="#F8E9EB" />
          <stop offset="1" stopColor="#F4EBDD" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="58" r="54" fill={`url(#ill-${name})`} />
      <g stroke="#705D4C" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        {name === "flowers" && (<>
          <path d="M44 92h32l-4 14H48Z" fill="#F4EBDD" />
          <path d="M60 92V58M60 74c-6-2-10-7-11-13M60 68c5-1 9-5 11-11" />
          <circle cx="60" cy="50" r="8" fill="#DCAEBB" /><circle cx="60" cy="50" r="2.5" fill="#F4EBDD" />
          <circle cx="47" cy="58" r="5.5" fill="#C7B7D8" /><circle cx="73" cy="54" r="5.5" fill="#A9B9A1" />
        </>)}
        {name === "books" && (<>
          <rect x="34" y="40" width="14" height="56" rx="2" fill="#DCAEBB" />
          <rect x="49" y="34" width="12" height="62" rx="2" fill="#C7B7D8" />
          <rect x="63" y="44" width="13" height="52" rx="2" fill="#A9B9A1" transform="rotate(-10 69 70)" />
          <path d="M28 96h64" /><path d="M38 50h6M53 44h4M38 86h6" />
          <path d="M84 40c3 3 3 7 0 10M88 36c5 5 5 13 0 18" stroke="#DCAEBB" />
        </>)}
        {name === "yarn" && (<>
          <circle cx="58" cy="66" r="24" fill="#A9B9A1" />
          <path d="M36 60c14-4 32 0 44 10M38 76c14-6 30-4 40 4M48 46c10 6 16 20 14 42M66 44c6 8 8 18 6 30" />
          <path d="M78 34 98 56M96 30 74 54" /><circle cx="78" cy="34" r="2" fill="#705D4C" /><circle cx="96" cy="30" r="2" fill="#705D4C" />
          <path d="M34 82c-6 6-6 12 2 16s14 0 20 4" />
        </>)}
        {name === "moon" && (<>
          <path d="M72 36a26 26 0 1 0 14 40 22 22 0 1 1-14-40Z" fill="#C7B7D8" />
          <path d="M38 34v8M34 38h8M86 30v6M83 33h6M90 84v6M87 87h6" stroke="#DCAEBB" />
        </>)}
        {name === "cup" && (<>
          <path d="M38 58h40v14c0 12-9 20-20 20s-20-8-20-20Z" fill="#F8E9EB" />
          <path d="M78 62h4c5 0 8 3 8 7s-3 7-8 7h-5" /><path d="M30 96h56" />
          <path d="M50 48c-3-4 3-6 0-10M60 48c-3-4 3-6 0-10M70 48c-3-4 3-6 0-10" stroke="#C7B7D8" />
        </>)}
        {name === "chart" && (<>
          <rect x="32" y="66" width="10" height="26" rx="3" fill="#DCAEBB" />
          <rect x="48" y="52" width="10" height="40" rx="3" fill="#C7B7D8" />
          <rect x="64" y="60" width="10" height="32" rx="3" fill="#A9B9A1" />
          <rect x="80" y="44" width="10" height="48" rx="3" fill="#E2C9A4" />
          <path d="M26 92h70" /><path d="M34 48c10-8 20-12 34-14l12-4" stroke="#B97389" strokeDasharray="2 4" />
        </>)}
        {name === "notebook" && (<>
          <rect x="36" y="30" width="46" height="62" rx="6" fill="#FAF7F2" />
          <path d="M36 42h-5M36 54h-5M36 66h-5M36 78h-5" /><path d="M46 46h26M46 56h26M46 66h16" stroke="#DCAEBB" />
          <path d="m88 46-18 28-4 6 6-3 18-28Z" fill="#C7B7D8" />
        </>)}
        {name === "cap" && (<>
          <path d="m24 52 36-16 36 16-36 16Z" fill="#E2C9A4" />
          <path d="M40 60v16c5 5 12 8 20 8s15-3 20-8V60" /><path d="M96 52v20" /><circle cx="96" cy="74" r="3" fill="#DCAEBB" />
        </>)}
      </g>
    </svg>
  );
}
