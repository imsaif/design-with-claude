"use client";

import { useEffect, useState } from "react";

// Set when someone clicks "Add to Claude" or copies the Claude Code install
// lines. The home page shows its "Then try this" prompt only after that, so
// the first screen asks for one thing. Kept for the tab's session, so the
// prompt is still there when they come back or reload.
const KEY = "dwc-install-started";
const EVENT = "dwc:install-started";

export function markInstallStarted() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // Storage blocked: the event below still reveals it for this page view.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useInstallStarted() {
  const [started, setStarted] = useState(false);
  useEffect(() => {
    try {
      if (sessionStorage.getItem(KEY)) setStarted(true);
    } catch {}
    const on = () => setStarted(true);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return started;
}
