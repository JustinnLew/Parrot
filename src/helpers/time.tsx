export function compactTime(ts: number, nowSec = Math.floor(Date.now() / 1000)): string {
  const secs = Math.max(0, nowSec - ts);
  if (secs < 60) return "now";
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;

  const date = new Date(ts * 1000);
  const sameYear = date.getFullYear() === new Date(nowSec * 1000).getFullYear();
  return date.toLocaleDateString(
    undefined,
    sameYear
      ? { day: "numeric", month: "short" }
      : { day: "numeric", month: "short", year: "2-digit" }
  );
}

import { useSyncExternalStore } from "react";

const MINUTE_MS = 60_000;

const listeners = new Set<() => void>();
const minuteStartSec = () => Math.floor(Date.now() / MINUTE_MS) * 60;

let nowSec = minuteStartSec();
let timer: number | undefined;

function tick() {
  nowSec = minuteStartSec();
  listeners.forEach((l) => l());
  schedule();
}

// Recursive timeout aimed at the next minute boundary, so it never drifts
function schedule() {
  window.clearTimeout(timer);
  if (document.hidden || listeners.size === 0) {
    timer = undefined;
    return;
  }
  const untilNextMinute = MINUTE_MS - (Date.now() % MINUTE_MS);
  timer = window.setTimeout(tick, untilNextMinute + 50); // small pad past the boundary
}

function onVisibility() {
  if (document.hidden) {
    window.clearTimeout(timer);
    timer = undefined;
  } else {
    tick(); // catch up immediately, then resume
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (listeners.size === 1) {
    nowSec = minuteStartSec();
    schedule();
    document.addEventListener("visibilitychange", onVisibility);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) {
      window.clearTimeout(timer);
      timer = undefined;
      document.removeEventListener("visibilitychange", onVisibility);
    }
  };
}

export function useClock<T extends string | number | boolean>(
  select: (nowSec: number) => T
): T {
  return useSyncExternalStore(subscribe, () => select(nowSec));
}