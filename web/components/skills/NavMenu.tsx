"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/how-it-works", label: "How it works" },
  { href: "/design-research", label: "Design Research" },
  { href: "/library", label: "Free library" },
  { href: "/teams", label: "For teams" },
];

/**
 * Phone-only menu (shown at 640px and below, where the inline links are hidden).
 * A labelled button opens a panel under the nav; Escape, a tap outside, or
 * following a link closes it, and focus goes back to the button on Escape.
 */
export function NavMenu() {
  const [open, setOpen] = useState(false);
  const id = useId();
  const pathname = usePathname();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Close after navigating.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div className="skills-nav-menu" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="skills-nav-menu-button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? "Close" : "Menu"}
      </button>
      <div id={id} className="skills-nav-menu-panel" hidden={!open}>
        <ul>
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={pathname === href ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {label}
              </Link>
            </li>
          ))}
          <li>
            <a
              href="https://github.com/imsaif/design-with-claude"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open source on GitHub
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        </ul>
      </div>
    </div>
  );
}
