import type { ConnectionStatus } from "@/lib/net/connection";

const LABELS: Record<ConnectionStatus, { text: string; dot: string }> = {
  connecting: { text: "Connexion…", dot: "bg-amber-300 animate-pulse" },
  connected: { text: "Connecté", dot: "bg-emerald-400" },
  reconnecting: { text: "Reconnexion…", dot: "bg-amber-400 animate-pulse" },
  closed: { text: "Déconnecté", dot: "bg-red-500" },
  error: { text: "Hors ligne", dot: "bg-red-500" },
};

export function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  const { text, dot } = LABELS[status];
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-night-950/60 px-3 py-1 text-sm text-ivory-200" role="status">
      <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      {text}
    </span>
  );
}
