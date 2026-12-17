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

const TICK_MS = 60_000;

const listeners = new Set<() => void>();
let nowSec = Math.floor(Date.now() / 1000);
let timer: number | undefined;

function tick() {
  nowSec = Math.floor(Date.now() / 1000);
  listeners.forEach((l) => l());
}

function start() {
  if (timer === undefined && !document.hidden) {
    timer = window.setInterval(tick, TICK_MS);
  }
}

function stop() {
  window.clearInterval(timer);
  timer = undefined;
}

function onVisibility() {
  if (document.hidden) {
    stop();
  } else {
    tick(); // catch up immediately
    start();
  }
}

// Module-level, so its identity is stable and React never resubscribes
function subscribe(cb: () => void) {
  listeners.add(cb);
  if (listeners.size === 1) {
    nowSec = Math.floor(Date.now() / 1000);
    start();
    document.addEventListener("visibilitychange", onVisibility);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0) {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    }
  };
}

/**
 * Subscribe to the clock through a selector. The component re-renders only when
 * the selected value changes, so the selector must return a primitive (string,
 * number, boolean), never a fresh object or array.
 */
export function useClock<T extends string | number | boolean>(
  select: (nowSec: number) => T
): T {
  return useSyncExternalStore(subscribe, () => select(nowSec));
}