"use client";

import { useCallback, useState } from "react";
import { trackInstall } from "@/lib/directory";
import { AddToClaude } from "./AddToClaude";

// One button, for the directory listing. Claude Code users who want the setup
// guides too can copy the three commands that install the full plugin instead.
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

export function InstallBanner() {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(PLUGIN_INSTALL);
    } catch {
      return; // Blocked by the browser: don't claim it was copied.
    }
    trackInstall("claude_code_install_copied");
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }, []);

  return (
    <section id="install" className="skills-install">
      <AddToClaude />
      <p className="skills-install-note">
        Using Claude Code?{" "}
        <button type="button" onClick={handleCopy} aria-live="polite">
          {copied ? "Copied, now paste them" : "Copy the install commands"}
        </button>{" "}
        to get the setup guides too.
      </p>
    </section>
  );
}
