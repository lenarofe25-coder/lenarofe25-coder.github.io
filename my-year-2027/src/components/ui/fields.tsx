"use client";
import { Camera, ImagePlus, Star, X } from "lucide-react";
import { motion } from "motion/react";
import { useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { saveMedia, useMediaUrl } from "@/lib/media";
import { PALETTE } from "@/lib/colors";

export function Field({ label, hint, error, children, className }: { label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-[13px] font-semibold text-cocoa">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs font-medium text-[#B95C5C]">{error}</span> : hint ? <span className="mt-1 block text-xs text-muted">{hint}</span> : null}
    </label>
  );
}

export function Input({ className, invalid, ...p }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input aria-invalid={invalid || undefined} className={cn("field", className)} {...p} />;
}

export function NumberInput({ value, onChange, min = 0, max, step = 1, className, ...p }: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: number | ""; onChange: (v: number | "") => void; min?: number; max?: number; step?: number }) {
  return (
    <input
      inputMode="decimal"
      type="number"
      className={cn("field tabular-nums", className)}
      value={value}
      min={min}
      max={max}
      step={step}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw === "") return onChange("");
        const n = Number(raw);
        if (!Number.isNaN(n)) onChange(n);
      }}
      {...p}
    />
  );
}

export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn("field min-h-[96px] resize-y leading-relaxed", className)} {...p} />;
}

export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn("field appearance-none bg-[url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2212%22%20height=%2212%22%20viewBox=%220%200%2024%2024%22%20fill=%22none%22%20stroke=%22%23705D4C%22%20stroke-width=%222%22%3E%3Cpath%20d=%22m6%209%206%206%206-6%22/%3E%3C/svg%3E')] bg-[length:14px] bg-[right_1rem_center] bg-no-repeat pr-10", className)} {...p}>
      {children}
    </select>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className, size = "md" }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string; size?: "sm" | "md" }) {
  const id = useId();
  return (
    <div role="tablist" className={cn("relative flex rounded-full bg-beige/80 p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn("relative z-10 flex-1 rounded-full font-semibold transition-colors", size === "sm" ? "h-8 px-3 text-xs" : "h-10 px-4 text-[13px]", active ? "text-ink" : "text-muted hover:text-cocoa")}
          >
            {active && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 -z-10 rounded-full bg-paper shadow-[0_2px_8px_-2px_rgb(112_93_76/.25)]" transition={{ type: "spring", damping: 30, stiffness: 380 }} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Chip({ active, onClick, children, color, className }: { active?: boolean; onClick?: () => void; children: ReactNode; color?: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn("tap inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold", active ? "border-transparent text-ink" : "border-line bg-paper text-muted", className)}
      style={active ? { background: color ?? "var(--accent)" } : undefined}
    >
      {children}
    </button>
  );
}

export function Stars({ value, onChange, size = 22 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <div className="flex items-center gap-1" role={onChange ? "radiogroup" : undefined} aria-label={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
          onClick={() => onChange?.(n === value ? 0 : n)}
          className={cn("transition-transform", onChange && "tap hover:scale-110")}
        >
          <Star size={size} strokeWidth={1.5} className={n <= value ? "fill-powder text-powder-deep" : "text-line"} />
        </button>
      ))}
    </div>
  );
}

export const MOODS = [
  { v: 1, label: "Difficile", face: "M8 16c1.2-1.4 2.5-2 4-2s2.8.6 4 2", color: "#C9B6A6" },
  { v: 2, label: "Bof", face: "M8.5 15.2h7", color: "#D7C4B0" },
  { v: 3, label: "Calme", face: "M8.5 14.5c1 .8 2.2 1.2 3.5 1.2s2.5-.4 3.5-1.2", color: "#A9B9A1" },
  { v: 4, label: "Bien", face: "M8 14c1.1 1.5 2.4 2.2 4 2.2s2.9-.7 4-2.2", color: "#C7B7D8" },
  { v: 5, label: "Radieuse", face: "M7.5 13.5c1.2 2 2.7 3 4.5 3s3.3-1 4.5-3Z", color: "#DCAEBB" },
];

export function MoodFace({ mood, size = 36 }: { mood: number; size?: number }) {
  const m = MOODS.find((x) => x.v === mood);
  if (!m) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label={m.label}>
      <circle cx="12" cy="12" r="10.5" fill={m.color} />
      <circle cx="9" cy="10" r="1" fill="#3F3229" />
      <circle cx="15" cy="10" r="1" fill="#3F3229" />
      <path d={m.face} stroke="#3F3229" strokeWidth="1.3" strokeLinecap="round" fill={mood === 5 ? "#3F3229" : "none"} />
    </svg>
  );
}

export function MoodPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {MOODS.map((m) => (
        <button key={m.v} type="button" onClick={() => onChange(m.v === value ? 0 : m.v)} aria-pressed={m.v === value}
          className={cn("tap flex flex-col items-center gap-1 rounded-2xl border py-2.5", m.v === value ? "border-cocoa/30 bg-beige" : "border-transparent bg-cream")}>
          <motion.span animate={{ scale: m.v === value ? 1.12 : 1 }}><MoodFace mood={m.v} size={34} /></motion.span>
          <span className="text-[11px] font-semibold text-cocoa">{m.label}</span>
        </button>
      ))}
    </div>
  );
}

export function ColorPicker({ value, onChange, colors = PALETTE }: { value: string; onChange: (c: string) => void; colors?: string[] }) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {colors.map((c) => (
        <button key={c} type="button" onClick={() => onChange(c)} aria-label={`Couleur ${c}`} aria-pressed={c === value}
          className={cn("tap h-9 w-9 rounded-full ring-offset-2 ring-offset-paper", c === value && "ring-2 ring-cocoa")} style={{ background: c }} />
      ))}
    </div>
  );
}

/** Choix d'une photo (appareil photo ou galerie), compressée puis stockée localement. */
export function PhotoPicker({ value, onChange, label = "Ajouter une photo", aspect = "aspect-[4/3]", className }: { value?: string; onChange: (id?: string) => void; label?: string; aspect?: string; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const url = useMediaUrl(value);
  const [busy, setBusy] = useState(false);
  return (
    <div className={cn("relative overflow-hidden rounded-3xl border border-dashed border-line bg-cream", aspect, className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <button type="button" onClick={() => ref.current?.click()} className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-paper shadow-sm"><Camera size={20} /></span>
          <span className="text-[13px] font-semibold">{busy ? "Enregistrement…" : label}</span>
        </button>
      )}
      {url && (
        <div className="absolute right-2 top-2 flex gap-1.5">
          <button type="button" onClick={() => ref.current?.click()} aria-label="Changer la photo" className="grid h-9 w-9 place-items-center rounded-full bg-paper/90 text-cocoa shadow"><ImagePlus size={16} /></button>
          <button type="button" onClick={() => onChange(undefined)} aria-label="Retirer la photo" className="grid h-9 w-9 place-items-center rounded-full bg-paper/90 text-cocoa shadow"><X size={16} /></button>
        </div>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          try { onChange(await saveMedia(f)); } finally { setBusy(false); }
        }}
      />
    </div>
  );
}

export function PhotoStrip({ ids, onChange, max = 8 }: { ids: string[]; onChange: (ids: string[]) => void; max?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
      {ids.map((id) => <Thumb key={id} id={id} onRemove={() => onChange(ids.filter((x) => x !== id))} />)}
      {ids.length < max && (
        <button type="button" onClick={() => ref.current?.click()} className="tap grid h-20 w-20 shrink-0 place-items-center rounded-2xl border border-dashed border-line bg-cream text-muted" aria-label="Ajouter des photos">
          <ImagePlus size={20} />
        </button>
      )}
      <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={async (e) => {
        const files = [...(e.target.files ?? [])].slice(0, max - ids.length);
        e.target.value = "";
        const saved: string[] = [];
        for (const f of files) saved.push(await saveMedia(f));
        onChange([...ids, ...saved]);
      }} />
    </div>
  );
}

function Thumb({ id, onRemove }: { id: string; onRemove: () => void }) {
  const url = useMediaUrl(id);
  return (
    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-beige">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" className="h-full w-full object-cover" />}
      <button type="button" onClick={onRemove} aria-label="Retirer" className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-paper/90 text-cocoa"><X size={12} /></button>
    </div>
  );
}

export function TagInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const t = draft.trim();
    if (t && !value.includes(t)) onChange([...value, t]);
    setDraft("");
  };
  return (
    <div className="field flex flex-wrap items-center gap-1.5 py-2">
      {value.map((t) => (
        <span key={t} className="inline-flex items-center gap-1 rounded-full bg-beige px-2.5 py-1 text-[13px] font-medium text-cocoa">
          {t}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Retirer ${t}`}><X size={12} /></button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }}
        onBlur={add}
        placeholder={value.length ? "" : placeholder}
        className="min-w-[8rem] flex-1 bg-transparent py-1 text-base outline-none placeholder:text-[#bcae9f]"
      />
    </div>
  );
}
