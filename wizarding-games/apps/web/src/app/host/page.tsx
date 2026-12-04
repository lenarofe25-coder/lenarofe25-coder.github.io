import { Suspense } from "react";
import { HostConsole } from "@/components/host/HostConsole";

export const metadata = { title: "Hôte · The Wizarding Games" };

export default function HostPage() {
  return (
    <Suspense>
      <HostConsole />
    </Suspense>
  );
}
