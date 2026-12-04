import { normalizeRoomCode } from "@wg/shared";
import { JoinForm } from "@/components/join/JoinForm";

export const metadata = { title: "Rejoindre · The Wizarding Games" };

export default async function JoinPage({ params }: { params: Promise<{ roomCode: string }> }) {
  const { roomCode } = await params;
  return <JoinForm roomCode={normalizeRoomCode(roomCode)} />;
}
