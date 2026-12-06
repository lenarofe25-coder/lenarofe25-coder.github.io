"use client";
import { AnimatePresence, motion } from "motion/react";
import { Check, Info, TriangleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Sheet } from "./sheet";
import { Button } from "./button";

type ToastKind = "success" | "info" | "error";
interface ToastItem { id: number; text: string; kind: ToastKind }
interface ConfirmOpts { title: string; message?: ReactNode; confirm?: string; danger?: boolean; requireText?: string }

const Ctx = createContext<{
  toast: (text: string, kind?: ToastKind) => void;
  confirm: (o: ConfirmOpts) => Promise<boolean>;
} | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dialog, setDialog] = useState<ConfirmOpts | null>(null);
  const [typed, setTyped] = useState("");
  const resolver = useRef<(v: boolean) => void>(undefined);
  const seq = useRef(0);

  const toast = useCallback((text: string, kind: ToastKind = "success") => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const confirm = useCallback((o: ConfirmOpts) => {
    setTyped("");
    setDialog(o);
    return new Promise<boolean>((res) => { resolver.current = res; });
  }, []);

  const close = (v: boolean) => {
    resolver.current?.(v);
    setDialog(null);
  };

  return (
    <Ctx.Provider value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 z-[100] flex flex-col items-center gap-2 px-4" style={{ top: "calc(var(--safe-top) + 0.75rem)" }} aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} layout initial={{ opacity: 0, y: -16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.97 }}
              className="glass pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-full border border-line py-2.5 pl-2.5 pr-5 text-sm font-semibold text-ink shadow-[var(--shadow-lift)]">
              <span className="grid h-7 w-7 place-items-center rounded-full" style={{ background: t.kind === "error" ? "#F3D6D3" : t.kind === "info" ? "#EFE9F5" : "var(--accent-soft)" }}>
                {t.kind === "error" ? <TriangleAlert size={15} className="text-[#A34C4C]" /> : t.kind === "info" ? <Info size={15} className="text-lavender-deep" /> : <Check size={15} className="text-[var(--accent-ink)]" />}
              </span>
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <Sheet open={!!dialog} onClose={() => close(false)} title={dialog?.title} size="sm">
        {dialog?.message && <div className="text-[15px] leading-relaxed text-cocoa">{dialog.message}</div>}
        {dialog?.requireText && (
          <div className="mt-4">
            <p className="mb-2 text-sm text-muted">Pour confirmer, écris <strong className="text-ink">{dialog.requireText}</strong> :</p>
            <input className="field" value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="characters" />
          </div>
        )}
        <div className="mt-6 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={() => close(false)}>Annuler</Button>
          <Button variant={dialog?.danger ? "danger" : "primary"} className="flex-1" disabled={!!dialog?.requireText && typed.trim().toUpperCase() !== dialog.requireText} onClick={() => close(true)}>
            {dialog?.confirm ?? "Confirmer"}
          </Button>
        </div>
      </Sheet>
    </Ctx.Provider>
  );
}

export function useFeedback() {
  const c = useContext(Ctx);
  if (!c) throw new Error("FeedbackProvider manquant");
  return c;
}
