import { memo } from "react";
import { HogwartsCrest } from "@/components/art/HouseCrest";
import { QrCode } from "@/components/scene/QrCode";
import { Corners, Divider } from "@/components/ui/Ornaments";

/** Lien d'une partie en réseau local (les téléphones doivent alors être sur le même Wi-Fi). */
const onLan = (url: string) => /^https?:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|[^/]*\.local[:/])/.test(url);

/** Parchemin d'invitation : QR code et code de la salle, lisibles depuis le canapé. */
function InvitationPanelView({ roomCode, joinUrl, players, maxPlayers }: { roomCode: string; joinUrl: string; players: number; maxPlayers: number }) {
  return (
    <div className="parchment absolute top-[28px] right-[28px] w-[300px] rotate-[1.2deg] rounded-[2px] px-7 py-6 text-center text-ink shadow-[0_20px_40px_rgb(0_0_0/0.7)]" style={{ zIndex: 3000 }}>
      <span className="pointer-events-none absolute inset-2.5 border border-ink/35" aria-hidden />
      <Corners color="#5b3d1f" size="size-8" />
      <div className="flex items-center justify-center gap-2">
        <HogwartsCrest motto={false} className="w-9" />
        <p className="title text-[24px] leading-tight whitespace-nowrap">Rejoins le tournoi</p>
      </div>
      <Divider color="#5b3d1f" className="mx-auto mt-1 w-40" />
      {joinUrl ? <QrCode value={joinUrl} className="mx-auto mt-2 w-[180px]" /> : <div className="mx-auto mt-3 size-[190px]" />}
      <p className="mt-2 text-[17px] leading-snug italic">Scanne avec ton téléphone{onLan(joinUrl) ? " (même Wi-Fi)" : ""} ou saisis le code :</p>
      <p className="mt-1 font-serif text-[56px] leading-none font-semibold tracking-[0.18em] text-burgundy-700">{roomCode}</p>
      <p className="mt-2 font-mono text-[12px] break-all text-ink-soft">{joinUrl || "…"}</p>
      <p className="smallcaps mt-2 text-[16px]">
        {players} / {maxPlayers} sorciers
      </p>
      {players > 0 && <p className="mt-1 text-[15px] leading-snug italic">Joystick pour te promener ; Lumos, Leviosa, Avis et Acclamation sur ta manette.</p>}
    </div>
  );
}

/** Ne change qu'avec le lien ou le nombre de joueurs. */
export const InvitationPanel = memo(InvitationPanelView);
