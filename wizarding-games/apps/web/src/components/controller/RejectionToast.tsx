"use client";

import type { RejectedMessage } from "@wg/shared";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

/** Affiche brièvement le dernier refus du serveur (personnage déjà pris, sort en recharge…). */
export function RejectionToast({ rejection }: { rejection: RejectedMessage | null }) {
  const [shown, setShown] = useState<RejectedMessage | null>(null);
  useEffect(() => {
    if (!rejection) return;
    setShown(rejection);
    const t = setTimeout(() => setShown(null), 2800);
    return () => clearTimeout(t);
  }, [rejection]);
  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          key={shown.aid ?? shown.reason}
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          role="alert"
          className="parchment fixed inset-x-4 top-[max(0.75rem,env(safe-area-inset-top))] z-50 rounded-[2px] border-l-4 border-burgundy-700 px-4 py-3 text-center text-lg text-burgundy-700"
        >
          {shown.reason}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
