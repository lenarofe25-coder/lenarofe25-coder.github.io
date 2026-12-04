"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** QR code généré localement (aucun service externe) à partir du lien d'invitation. */
export function QrCode({ value, className = "" }: { value: string; className?: string }) {
  const [svg, setSvg] = useState<string>("");
  useEffect(() => {
    if (!value) return;
    let cancelled = false;
    QRCode.toString(value, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2b1a0c", light: "#00000000" } })
      .then((s) => !cancelled && setSvg(s))
      .catch(() => !cancelled && setSvg(""));
    return () => {
      cancelled = true;
    };
  }, [value]);
  // Le SVG est produit par la bibliothèque qrcode à partir de notre propre URL.
  return <div className={className} aria-label={`QR code : ${value}`} role="img" dangerouslySetInnerHTML={{ __html: svg }} />;
}
