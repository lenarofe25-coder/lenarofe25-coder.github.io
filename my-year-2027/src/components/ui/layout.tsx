"use client";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Illustration, type IllustrationName } from "../glyphs";

export function PageHeader({ eyebrow, title, subtitle, back, action, className }: { eyebrow?: ReactNode; title: ReactNode; subtitle?: ReactNode; back?: string | true; action?: ReactNode; className?: string }) {
  const router = useRouter();
  return (
    <header className={cn("safe-top relative mb-5", className)}>
      {back && (
        <div className="mb-2 pt-1">
          {typeof back === "string" ? (
            <Link href={back} className="tap -ml-2 inline-flex h-10 items-center gap-1 rounded-full pl-1 pr-3 text-sm font-semibold text-muted hover:bg-beige/60">
              <ChevronLeft size={18} /> Retour
            </Link>
          ) : (
            <button onClick={() => router.back()} className="tap -ml-2 inline-flex h-10 items-center gap-1 rounded-full pl-1 pr-3 text-sm font-semibold text-muted hover:bg-beige/60">
              <ChevronLeft size={18} /> Retour
            </button>
          )}
        </div>
      )}
      <div className="flex items-end gap-3 pt-2">
        <div className="min-w-0 flex-1">
          {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
          <h1 className="font-display text-[2.35rem] font-medium leading-[1.02] text-ink sm:text-5xl">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] leading-relaxed text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
    </header>
  );
}

export function Section({ title, action, children, className, eyebrow }: { title?: ReactNode; eyebrow?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("mt-8", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-end justify-between gap-3 px-1">
          <div>
            {eyebrow && <p className="eyebrow mb-0.5">{eyebrow}</p>}
            {title && <h2 className="font-display text-[1.6rem] font-medium leading-tight text-ink">{title}</h2>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ illustration = "flowers", title, text, action, compact }: { illustration?: IllustrationName; title: string; text?: ReactNode; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center text-center", compact ? "py-5" : "py-10")}>
      <Illustration name={illustration} size={compact ? 92 : 132} />
      <p className="mt-2 font-display text-2xl font-medium text-ink">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 no-scrollbar">
      <div className="flex w-max gap-1 border-b border-line">
        {items.map((it) => (
          <button key={it.value} onClick={() => onChange(it.value)}
            className={cn("relative h-11 px-3.5 text-sm font-semibold transition-colors", it.value === value ? "text-ink" : "text-muted hover:text-cocoa")}>
            {it.label}
            {it.count != null && <span className="ml-1.5 rounded-full bg-beige px-1.5 py-0.5 text-[11px] text-cocoa">{it.count}</span>}
            {it.value === value && <span className="absolute inset-x-3 -bottom-px h-[2px] rounded-full bg-[var(--accent-deep)]" />}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Stat({ label, value, sub, className }: { label: ReactNode; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-[12px] font-medium text-muted">{label}</p>
      <p className="mt-0.5 font-display text-[1.9rem] font-medium leading-none text-ink tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-[12px] text-muted">{sub}</p>}
    </div>
  );
}

export function Loading() {
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <div className="flex gap-1.5">
        {[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-pulse rounded-full bg-powder" style={{ animationDelay: `${i * 160}ms` }} />)}
      </div>
    </div>
  );
}
