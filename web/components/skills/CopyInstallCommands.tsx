"use client";

import { useCallback, useState } from "react";
import { Check, Copy } from "lucide-react";
import { trackInstall } from "@/lib/directory";
import { markInstallStarted } from "@/lib/install-started";

// The three commands that install the full plugin in Claude Code, from this
// repo's own marketplace (the directory version leaves out the setup guides).
//
// Step 2 is `design-with-claude`, not `design-with-claude@design-with-claude`:
// the suffix names the marketplace, which here shares the plugin's name.
//
// Step 3 is not optional: `/plugin install` leaves the plugin switched off, and
// without `/reload-plugins` none of the commands exist, with no error shown.
const PLUGIN_INSTALL = [
  "/plugin marketplace add imsaif/design-with-claude",
  "/plugin install design-with-claude",
  "/reload-plugins",
].join("\n");

/** Text button that copies the Claude Code install commands. */
export function CopyInstallCommands({
  label,
  copiedLabel = "Copied, now paste them",
  icon = false,
}: {
  label: string;
  copiedLabel?: string;
  icon?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(PLUGIN_INSTALL);
    } catch {
      return; // Blocked by the browser: don't claim it was copied.
    }
    trackInstall("claude_code_install_copied");
    markInstallStarted();
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }, []);

  return (
    <button type="button" onClick={handleCopy} aria-live="polite">
      {icon &&
        (copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />)}
      {copied ? copiedLabel : label}
    </button>
  );
}
