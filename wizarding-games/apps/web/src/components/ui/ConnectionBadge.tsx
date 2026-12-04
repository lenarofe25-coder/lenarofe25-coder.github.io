import type { ConnectionStatus } from "@/lib/net/connection";

/** État de la liaison : petite flamme (allumée, vacillante ou éteinte) et mention en petites capitales. */
const LABELS: Record<ConnectionStatus, { text: string; flame: string }> = {
  connecting: { text: "Connexion…", flame: "#e0a040 animate-pulse" },
  connected: { text: "Connecté", flame: "#f2b85a" },
  reconnecting: { text: "Reconnexion…", flame: "#e0a040 animate-pulse" },
  closed: { text: "Déconnecté", flame: "" },
  error: { text: "Hors ligne", flame: "" },
};

export function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  const { text, flame } = LABELS[status];
  const [color, anim] = flame.split(" ");
  return (
    <span className="smallcaps inline-flex items-center gap-1.5 border-y border-gold-600/50 bg-black/40 px-2.5 py-0.5 text-sm text-ivory-200" role="status">
      <svg viewBox="0 0 10 16" className={`h-3.5 w-2.5 ${anim ?? ""}`} aria-hidden>
        {color ? <path d="M 5 1 Q 9 7 8 10 Q 7 14 5 14 Q 3 14 2 10 Q 1 7 5 1 Z" fill={color} /> : <path d="M 5 6 V 14" stroke="#6b5a40" strokeWidth="1.4" />}
      </svg>
      {text}
    </span>
  );
}
