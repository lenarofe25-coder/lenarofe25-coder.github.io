"use client";
import { useEffect } from "react";
import { db } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import { useFeedback } from "./ui/feedback";

/**
 * Rappels programmables : tant que l'application est ouverte (ou en arrière-plan sur ordinateur),
 * elle vérifie chaque minute les révisions et habitudes prévues à une heure précise
 * et affiche une notification (si autorisée) ou un message.
 */
async function notify(title: string, body: string) {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return false;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, icon: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/icons/icon-192.png`, tag: title + body });
    else new Notification(title, { body });
    return true;
  } catch {
    return false;
  }
}

export function Reminders() {
  const { toast } = useFeedback();
  useEffect(() => {
    const check = async () => {
      const profile = await db.profile.get("me");
      if (!profile?.onboarded) return;
      const today = todayKey();
      const now = new Date().toTimeString().slice(0, 5);
      const sentKey = `reminders-${today}`;
      const sent: string[] = JSON.parse(localStorage.getItem(sentKey) ?? "[]");
      const fire = async (id: string, title: string, body: string) => {
        if (sent.includes(id)) return;
        sent.push(id);
        localStorage.setItem(sentKey, JSON.stringify(sent));
        const shown = profile.notifications && (await notify(title, body));
        if (!shown) toast(`${title} · ${body}`, "info");
      };
      const chapters = await db.chapters.filter((c) => !!c.nextReview && c.nextReview <= today && c.status !== "mastered").toArray();
      for (const c of chapters) {
        if (c.reminderTime && c.reminderTime <= now) await fire(`ch-${c.id}`, "Révision prévue", c.title);
      }
      const dueNoTime = chapters.filter((c) => !c.reminderTime).length;
      if (dueNoTime) await fire("ch-summary", "Révisions du jour", `${dueNoTime} chapitre${dueNoTime > 1 ? "s" : ""} à revoir aujourd’hui`);
      const words = await db.words.where("srs.due").belowOrEqual(today).count();
      if (words >= 5) await fire("words", "Vocabulaire", `${words} mots anglais à réviser`);
      const wd = ((new Date().getDay() + 6) % 7) + 1;
      if (!profile.restDays.includes(wd)) {
        const habits = await db.habits.filter((h) => !h.archived && !!h.time && h.time <= now).toArray();
        const done = new Set((await db.habitLogs.where("date").equals(today).toArray()).map((l) => l.habitId));
        for (const h of habits) {
          const due = h.frequency.type === "weekdays" ? h.frequency.days.includes(wd) : true;
          if (due && !done.has(h.id)) await fire(`h-${h.id}`, "Habitude", h.name);
        }
      }
    };
    const first = setTimeout(check, 2500);
    const t = setInterval(check, 60_000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [toast]);
  return null;
}
