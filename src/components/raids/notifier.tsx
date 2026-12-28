"use client";

import { useEffect } from "react";
import { dueReminders, localNow, reminderTitle, upcomingReminders, type Reminder, type RemindedRaid } from "@/lib/game/raids";
import { dayWords } from "./words";
import { LOOK_ROOTS } from "@/lib/looks";

/**
 * Calendar notifications (owner, December 2026: Nirnside asks to notify
 * only when "Notify me" is chosen on a run, at the moments the player
 * picks). Shown by the browser from an open Nirnside window: nothing is
 * sent anywhere, and no service or account is involved. The permission is
 * the browser's own, kept for this address on this computer.
 *
 * A window has to be open for a notification to appear (minimized or
 * behind the game is fine). One opened late still says a run is near, up
 * to its start (`dueReminders`).
 */

export type NotifyPermission = "granted" | "denied" | "default" | "unsupported";

/** What this browser says about notifications from Nirnside, without asking anything. */
export function notifyPermission(): NotifyPermission {
  if (typeof window === "undefined" || typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

/** Ask the browser's own question. Only ever called from the "Notify me" box or an Allow button. */
export async function askToNotify(): Promise<NotifyPermission> {
  if (notifyPermission() === "unsupported") return "unsupported";
  try {
    return await Notification.requestPermission();
  } catch {
    return notifyPermission();
  }
}

/** Where a notification leads: the calendar, in the look this window is in. */
function calendarHref(): string {
  const look = window.location.pathname.split("/")[1];
  return LOOK_ROOTS.includes(look) ? `/${look}/raids` : "/raids";
}

/** Show one. False when the browser would not (no permission, or it refused). */
export function showNotification(title: string, body: string, tag: string): boolean {
  if (notifyPermission() !== "granted") return false;
  try {
    const n = new Notification(title, { body, tag, icon: "/favicon.ico" });
    n.onclick = () => {
      window.focus();
      if (!/\/raids(?:$|[/?#])/.test(window.location.pathname)) window.location.assign(calendarHref());
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

/** A notification to try the setting with, from the form. */
export function showTestNotification(title: string): boolean {
  return showNotification(title || "Nirnside", "This is how a calendar notification looks.", "nirnside-test");
}

/* What has been shown already, shared by every Nirnside window in this browser. */
const SHOWN_KEY = "nirnside-raid-notified";
const KEEP_SECONDS = 3 * 86_400;

function readShown(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SHOWN_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function rememberShown(keys: string[], now: number) {
  try {
    const next: Record<string, number> = {};
    for (const [key, at] of Object.entries(readShown())) if (typeof at === "number" && now - at < KEEP_SECONDS) next[key] = at;
    for (const key of keys) next[key] = now;
    window.localStorage.setItem(SHOWN_KEY, JSON.stringify(next));
  } catch {
    /* without storage a notification may show again in another window; the tag keeps it to one on screen */
  }
}

const CHECK_MS = 20_000;

function body(r: Reminder): string {
  return `${dayWords(r.day)} at ${r.time}${r.who ? ` · ${r.who}` : ""}`;
}

/**
 * In every look's frame (with `Live`): watches the runs that asked for a
 * notification and shows each one when its moment comes. Does nothing,
 * and asks nothing, while the browser has not been allowed.
 */
export function RaidNotifier({ raids }: { raids: RemindedRaid[] }) {
  useEffect(() => {
    if (raids.length === 0 || notifyPermission() === "unsupported") return;
    const check = () => {
      if (notifyPermission() !== "granted") return;
      const now = Math.floor(Date.now() / 1000);
      const today = localNow().day;
      const shown = readShown();
      const { show, settle } = dueReminders(upcomingReminders(raids, today), now, (key) => key in shown);
      if (settle.length === 0) return;
      // Remembered first, so a second window checking at the same moment stays quiet.
      rememberShown(settle, now);
      for (const r of show) showNotification(reminderTitle(r, now, today), body(r), r.key);
    };
    check();
    const timer = window.setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [raids]);
  return null;
}
