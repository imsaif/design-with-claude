"use client";

import { useEffect, useRef } from "react";

/** Calls onSeen once, when at least half of the element is on screen. */
export function useSeen<T extends HTMLElement>(onSeen: () => void) {
  const ref = useRef<T | null>(null);
  const onSeenRef = useRef(onSeen);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        onSeenRef.current();
        observer.disconnect();
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return ref;
}
