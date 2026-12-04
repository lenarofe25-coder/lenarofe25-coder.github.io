import { normalizeRoomCode } from "@wg/shared";
import { DisplayScreen } from "@/components/display/DisplayScreen";

export const metadata = { title: "Écran principal · The Wizarding Games" };

export default async function DisplayPage({ params }: { params: Promise<{ roomCode: string }> }) {
  const { roomCode } = await params;
  return <DisplayScreen roomCode={normalizeRoomCode(roomCode)} />;
}
