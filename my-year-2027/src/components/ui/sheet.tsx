"use client";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

/**
 * Feuille modale : glisse depuis le bas sur téléphone, fenêtre centrée sur ordinateur.
 */
export function Sheet({
  open, onClose, title, subtitle, children, footer, size = "md", className,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "full";
  className?: string;
}) {
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby={title ? id : undefined}>
          <motion.div
            className="absolute inset-0 bg-[rgb(63_50_41/.28)] backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            initial={{ y: "100%", opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{ type: "spring", damping: 32, stiffness: 340 }}
            className={cn(
              "relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[2rem] bg-paper shadow-[0_-12px_40px_-12px_rgb(63_50_41/.35)] sm:rounded-[2rem]",
              size === "sm" && "sm:max-w-md",
              size === "md" && "sm:max-w-xl",
              size === "lg" && "sm:max-w-3xl",
              size === "full" && "sm:max-w-5xl",
              className,
            )}
          >
            <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden>
              <span className="h-1.5 w-10 rounded-full bg-line" />
            </div>
            {(title || subtitle) && (
              <header className="flex items-start gap-3 px-6 pb-3 pt-3 sm:pt-6">
                <div className="min-w-0 flex-1">
                  {title && <h2 id={id} className="font-display text-[1.75rem] font-medium leading-tight text-ink">{title}</h2>}
                  {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
                </div>
                <button onClick={onClose} aria-label="Fermer" className="tap -mr-2 grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-cream">
                  <X size={20} />
                </button>
              </header>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6">{children}</div>
            {footer && (
              <footer className="border-t border-line/70 bg-paper px-6 pt-3" style={{ paddingBottom: "max(var(--safe-bottom), 1rem)" }}>
                {footer}
              </footer>
            )}
            {!footer && <div style={{ height: "var(--safe-bottom)" }} />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
