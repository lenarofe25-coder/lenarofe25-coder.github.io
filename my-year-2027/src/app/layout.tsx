import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/shell";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/* Écrans de lancement iOS (portrait) générés par scripts/generate-icons.mjs */
const SPLASH: [number, number, number][] = [
  [375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [428, 926, 3],
  [393, 852, 3], [430, 932, 3], [402, 874, 3], [440, 956, 3], [320, 568, 2], [768, 1024, 2], [834, 1194, 2], [1024, 1366, 2],
];

export const metadata: Metadata = {
  title: "MY YEAR 2027",
  description: "Mon journal, mon planner, mon habit tracker et mon tableau de bord de progression pour 2027.",
  manifest: `${base}/manifest.webmanifest`,
  applicationName: "MY YEAR 2027",
  appleWebApp: {
    capable: true,
    title: "My Year",
    statusBarStyle: "default",
    startupImage: SPLASH.map(([w, h, r]) => ({
      url: `${base}/splash/splash-${w * r}x${h * r}.png`,
      media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
    })),
  },
  icons: {
    icon: [{ url: `${base}/icons/icon-192.png`, sizes: "192x192", type: "image/png" }, { url: `${base}/icons/icon.svg`, type: "image/svg+xml" }],
    apple: [{ url: `${base}/icons/apple-touch-icon.png`, sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF7F2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
