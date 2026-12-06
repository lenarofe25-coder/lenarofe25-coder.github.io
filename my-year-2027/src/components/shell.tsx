"use client";
import { motion } from "motion/react";
import { CalendarDays, ChartNoAxesColumn, House, LayoutGrid, Play, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ensureSeed } from "@/lib/seed";
import { ensureDay } from "@/lib/planner";
import { cleanOrphanMedia } from "@/lib/media";
import { todayKey } from "@/lib/dates";
import { useProfile, updateProfile } from "@/lib/data";
import { cn } from "@/lib/cn";
import { FeedbackProvider } from "./ui/feedback";
import { TimerProvider, useTimerControls } from "./timer";
import { Onboarding } from "./onboarding";
import { Reminders } from "./reminders";
import { Loading } from "./ui/layout";

const NAV = [
  { href: "/", label: "Home", icon: House },
  { href: "/calendar/", label: "Calendar", icon: CalendarDays },
  { href: "/stats/", label: "Stats", icon: ChartNoAxesColumn },
  { href: "/activities/", label: "Activities", icon: LayoutGrid },
  { href: "/profile/", label: "Profile", icon: UserRound },
];

function isActive(pathname: string, href: string) {
  const p = pathname.endsWith("/") ? pathname : pathname + "/";
  if (href === "/") return p === "/";
  if (href === "/activities/") return ["/activities/", "/habits/", "/journal/", "/time/", "/reviews/"].some((x) => p.startsWith(x));
  return p.startsWith(href);
}

export function AppShell({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ensureSeed()
      .then(() => ensureDay(todayKey()))
      .then(() => { setReady(true); setTimeout(() => cleanOrphanMedia().catch(() => {}), 4000); })
      .catch((e) => setError(e?.message ?? "Erreur de stockage"));
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/sw.js`).catch(() => {});
    }
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  }, []);

  if (error) {
    return (
      <div className="grid min-h-dvh place-items-center p-8 text-center">
        <div>
          <p className="font-display text-3xl text-ink">Stockage indisponible</p>
          <p className="mt-2 text-sm text-muted">Ton navigateur bloque la sauvegarde locale (navigation privée ?). Ouvre l’application dans une fenêtre normale.</p>
          <p className="mt-2 text-xs text-muted">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <FeedbackProvider>
      <TimerProvider>
        {ready ? <Frame>{children}</Frame> : <Loading />}
      </TimerProvider>
    </FeedbackProvider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const profile = useProfile();
  const pathname = usePathname();

  // ambiance & animations réduites
  useEffect(() => {
    if (!profile) return;
    document.documentElement.dataset.ambience = profile.ambience;
    document.documentElement.dataset.reduceMotion = String(profile.reduceMotion);
  }, [profile]);

  // nouvelle journée : créer les tâches du jour si l'appli est restée ouverte
  useEffect(() => {
    const onVis = () => document.visibilityState === "visible" && ensureDay(todayKey());
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  if (!profile) return <Loading />;
  return (
    <>
      <div className="relative z-[1] mx-auto w-full max-w-[1400px] lg:flex">
        <SideNav pathname={pathname} />
        <main className="pb-nav min-w-0 flex-1 px-5 sm:px-8 lg:px-10 lg:pt-6">
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>
      </div>
      <BottomNav pathname={pathname} />
      <Reminders />
      {!profile.onboarded && <Onboarding onDone={(name) => updateProfile({ firstName: name, onboarded: true })} />}
    </>
  );
}

function BottomNav({ pathname }: { pathname: string }) {
  return (
    <nav className="glass fixed inset-x-0 bottom-0 z-50 border-t border-line/80 lg:hidden" style={{ paddingBottom: "var(--safe-bottom)" }} aria-label="Navigation principale">
      <ul className="mx-auto flex h-[var(--nav-h)] max-w-lg items-stretch justify-around px-2">
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          const Icon = n.icon;
          return (
            <li key={n.href} className="flex-1">
              <Link href={n.href} aria-current={active ? "page" : undefined} className="relative flex h-full flex-col items-center justify-center gap-1">
                {active && <motion.span layoutId="nav-pill" className="absolute top-2 h-9 w-14 rounded-full bg-[var(--accent-soft)]" transition={{ type: "spring", damping: 28, stiffness: 360 }} />}
                <Icon size={22} strokeWidth={active ? 2 : 1.6} className={cn("relative transition-colors", active ? "text-[var(--accent-ink)]" : "text-muted")} />
                <span className={cn("relative text-[10.5px] font-semibold tracking-wide", active ? "text-ink" : "text-muted")}>{n.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SideNav({ pathname }: { pathname: string }) {
  const { pick } = useTimerControls();
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col px-5 py-8 lg:flex">
      <Link href="/" className="px-3">
        <p className="eyebrow">My year</p>
        <p className="font-display text-4xl font-medium italic leading-none text-ink">2027</p>
      </Link>
      <nav className="mt-10 space-y-1" aria-label="Navigation principale">
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          const Icon = n.icon;
          return (
            <Link key={n.href} href={n.href} className={cn("relative flex h-12 items-center gap-3 rounded-2xl px-3 text-[15px] font-semibold transition-colors", active ? "text-ink" : "text-muted hover:text-cocoa")}>
              {active && <motion.span layoutId="side-pill" className="absolute inset-0 rounded-2xl bg-paper shadow-[var(--shadow-soft)]" />}
              <Icon size={20} strokeWidth={1.7} className="relative" />
              <span className="relative">{n.label}</span>
            </Link>
          );
        })}
      </nav>
      <button onClick={pick} className="tap mt-auto flex h-12 items-center justify-center gap-2 rounded-full bg-cocoa text-sm font-semibold text-cream">
        <Play size={16} fill="currentColor" /> Démarrer un chrono
      </button>
    </aside>
  );
}
