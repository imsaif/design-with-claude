"use client";

import { useCallback, useState } from "react";
import { Check, Copy } from "lucide-react";
import { trackInstall } from "@/lib/directory";

// Names the plugin on purpose: in Claude.ai the same request without the name
// did not load it (tested 19 December 2026).
const FIRST_REQUEST =
  "Use Design with Claude to review a screen I'm working on. Ask me for what you need.";

/** The first thing to say once the plugin is added. Click to copy. */
export function TryThis() {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(FIRST_REQUEST);
    } catch {
      return; // Blocked by the browser: don't claim it was copied.
    }
    trackInstall("first_request_copied");
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }, []);

  return (
    <div className="hb-try">
      <p aria-live="polite">
        {copied ? "Copied, now paste it into Claude" : "Then try this"}
      </p>
      <button type="button" onClick={handleCopy}>
        <span className="sr-only">Copy: </span>
        <span className="hb-try-text">
          &ldquo;{FIRST_REQUEST}&rdquo;
        </span>{" "}
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </button>
    </div>
  );
}
