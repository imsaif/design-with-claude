"use client";

import { useCallback, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { trackInstall } from "@/lib/directory";

// The three commands that install the full plugin in Claude Code, from this
// repo's own marketplace (the directory version leaves out the setup guides).
//
// Step 2 is `design-with-claude`, not `design-with-claude@design-with-claude`:
// the suffix names the marketplace, which here shares the plugin's name.
//
// Step 3 is not optional: `/plugin install` leaves the plugin switched off, and
// without `/reload-plugins` none of the commands exist, with no error shown.
const COMMANDS = [
  "/plugin marketplace add imsaif/design-with-claude",
  "/plugin install design-with-claude",
  "/reload-plugins",
];
const PLUGIN_INSTALL = COMMANDS.join("\n");

function useCopyInstall(onBlocked?: () => void) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(PLUGIN_INSTALL);
    } catch {
      onBlocked?.();
      return; // Blocked by the browser: don't claim it was copied.
    }
    trackInstall("claude_code_install_copied");
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }, [onBlocked]);

  return { copied, handleCopy };
}

/** Inline text button that copies the Claude Code install commands. */
export function CopyInstallCommands({ label }: { label: string }) {
  const { copied, handleCopy } = useCopyInstall();

  return (
    <button type="button" onClick={handleCopy} aria-live="polite">
      {copied ? "Copied, now paste them" : label}
    </button>
  );
}

/**
 * The same commands, visible in a code box. The button's hit area covers the
 * whole box, so a click anywhere copies all three; the commands stay ordinary
 * text for screen readers.
 */
export function InstallCommandsBox() {
  const codeRef = useRef<HTMLDivElement>(null);
  // If copying is blocked, select the commands so they can be copied by hand.
  const selectCommands = useCallback(() => {
    if (codeRef.current) {
      window.getSelection()?.selectAllChildren(codeRef.current);
    }
  }, []);
  const { copied, handleCopy } = useCopyInstall(selectCommands);

  return (
    <div className="hb-install">
      <div className="hb-install-head">
        <p>Using Claude Code?</p>
        <button type="button" onClick={handleCopy} aria-live="polite">
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? "Copied" : "Copy"}
          {!copied && <span className="sr-only"> the install commands</span>}
        </button>
      </div>
      <div ref={codeRef} className="hb-install-code">
        {COMMANDS.map((command) => (
          <code key={command}>
            {command.split(" ").map((word, i) => (
              <span key={word}>
                {i > 0 && " "}
                <span className="hb-install-word">{word}</span>
              </span>
            ))}
          </code>
        ))}
      </div>
    </div>
  );
}
