"use client";

import { useCallback, useState } from "react";
import { Check, Copy } from "lucide-react";
import { trackInstall } from "@/lib/directory";

// Names the plugin on purpose: in Claude.ai the same request without the name
// did not load it (tested 19 December 2026).
// Short enough for one line on desktop. Tested 29 Dec 2026 in Claude Code with the
// plugin: this asked which screen 3 of 3 times; "...review a screen I'm working on."
// alone reviewed the nearest file without asking 2 of 2 times.
const REQUEST_START = "Use Design with Claude. Ask me which screen to";
const REQUEST_END = "review.";
const FIRST_REQUEST = `${REQUEST_START} ${REQUEST_END}`;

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
          &ldquo;{REQUEST_START}{" "}
        </span>
        {/* Keeps the icon on the same line as the last word */}
        <span className="hb-try-end">
          <span className="hb-try-text">{REQUEST_END}&rdquo;</span>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        </span>
      </button>
    </div>
  );
}
