import { HogwartsCrest } from "@/components/art/HouseCrest";
import { QrCode } from "@/components/scene/QrCode";

/** Parchemin d'invitation : QR code et code de la salle, lisibles depuis le canapé. */
export function InvitationPanel({ roomCode, joinUrl, players, maxPlayers }: { roomCode: string; joinUrl: string; players: number; maxPlayers: number }) {
  return (
    <div className="parchment absolute top-[28px] right-[28px] w-[300px] rotate-[1.5deg] rounded-md px-6 py-5 text-center text-ink shadow-[0_20px_40px_rgb(0_0_0/0.7)]" style={{ zIndex: 3000 }}>
      <div className="flex items-center justify-center gap-2">
        <HogwartsCrest motto={false} className="w-10" />
        <p className="font-deco text-[20px] leading-tight">Rejoins le tournoi</p>
      </div>
      {joinUrl ? <QrCode value={joinUrl} className="mx-auto mt-3 w-[190px]" /> : <div className="mx-auto mt-3 size-[190px]" />}
      <p className="mt-2 font-fell text-[15px] italic">Scanne avec ton téléphone (même Wi-Fi) ou saisis le code :</p>
      <p className="mt-1 font-display text-[54px] leading-none font-bold tracking-[0.18em] text-burgundy-700">{roomCode}</p>
      <p className="mt-2 font-mono text-[12px] break-all text-ink-soft">{joinUrl || "…"}</p>
      <p className="mt-2 font-display text-[14px] font-bold">
        {players} / {maxPlayers} sorciers
      </p>
      {players > 0 && <p className="mt-1 font-fell text-[13px] leading-snug italic">Joystick pour te promener ; Lumos, Leviosa, Avis et Acclamation sur ta manette.</p>}
    </div>
  );
}
