"use client";
import { useEffect, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "../ui/button";
import { useFeedback } from "../ui/feedback";

/** Brouillon de formulaire réinitialisé à chaque ouverture. */
export function useDraft<T>(make: () => T, open: boolean) {
  const [draft, setDraft] = useState<T>(make);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (open) { setDraft(make()); setErrors({}); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const set = <K extends keyof T>(k: K, v: T[K]) => setDraft((d) => ({ ...d, [k]: v }));
  return { draft, setDraft, set, errors, setErrors };
}

export function FormFooter({ onSave, saving, label = "Enregistrer", onDelete, deleteLabel = "cet élément" }: { onSave: () => void; saving?: boolean; label?: string; onDelete?: () => Promise<void> | void; deleteLabel?: string }) {
  const { confirm } = useFeedback();
  return (
    <div className="flex gap-3">
      {onDelete && (
        <Button variant="outline" size="icon" aria-label="Supprimer" className="text-[#A34C4C]"
          onClick={async () => { if (await confirm({ title: "Supprimer ?", message: `Supprimer définitivement ${deleteLabel} ?`, confirm: "Supprimer", danger: true })) await onDelete(); }}>
          <Trash2 size={18} />
        </Button>
      )}
      <Button className="flex-1" size="lg" onClick={onSave} disabled={saving}>{saving ? "Enregistrement…" : label}</Button>
    </div>
  );
}

export function Grid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-3">{children}</div>;
}

export function Stack({ children }: { children: ReactNode }) {
  return <div className="space-y-4 pt-1">{children}</div>;
}

export const num = (v: number | "") => (v === "" ? 0 : v);
