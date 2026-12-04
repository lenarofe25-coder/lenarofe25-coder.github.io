import { normalizeRoomCode } from "@wg/shared";
import { Controller } from "@/components/controller/Controller";

export const metadata = { title: "Manette · The Wizarding Games" };

export default async function ControllerPage({ params }: { params: Promise<{ roomCode: string }> }) {
  const { roomCode } = await params;
  return <Controller roomCode={normalizeRoomCode(roomCode)} />;
}
