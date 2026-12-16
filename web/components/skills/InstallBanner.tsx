"use client";

import { useCallback, useRef, useState } from "react";
import {
  ArrowUpRightIcon,
  ClipboardIcon,
  CheckIcon,
} from "@heroicons/react/24/outline";

import { DIRECTORY_URL, trackInstall } from "@/lib/directory";
import { useSeen } from "./useSeen";

// Two plain buttons. The whole shape is the control: one opens the listing in
// Claude's directory, the other copies the three commands you paste into Claude
// Code (they are typed inside Claude Code, so there is no shell command to show).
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

// The /skills path offers the ten standalone skills only. Without it the list also
// shows the plugin's own skill, which points at commands these tools don't have.
const OTHER_TOOLS_INSTALL = "npx skills@1.7.4 add imsaif/design-with-claude/skills";

type Copied = "claude-code" | "other-tools" | null;

export function InstallBanner() {
  const [copied, setCopied] = useState<Copied>(null);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useSeen<HTMLElement>(() => trackInstall("install_options_seen"));

  const copy = useCallback(async (target: Exclude<Copied, null>) => {
    const forClaudeCode = target === "claude-code";
    try {
      await navigator.clipboard.writeText(
        forClaudeCode ? PLUGIN_INSTALL : OTHER_TOOLS_INSTALL,
      );
    } catch {
      return; // Blocked by the browser: don't claim it was copied.
    }
    trackInstall(
      forClaudeCode ? "claude_code_install_copied" : "other_tools_install_copied",
    );
    setCopied(target);
    if (resetTimer.current) clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setCopied(null), 2500);
  }, []);

  return (
    <section id="install" className="skills-install" ref={ref}>
      <div className="skills-install-options">
        <a
          href={DIRECTORY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="skills-install-btn skills-install-btn--primary"
          onClick={() => trackInstall("add_to_claude_clicked")}
        >
          Add to Claude
          <ArrowUpRightIcon aria-hidden="true" />
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        <button
          type="button"
          onClick={() => copy("claude-code")}
          className="skills-install-btn"
          aria-live="polite"
        >
          {copied === "claude-code" ? "Copied, now paste it" : "Copy for Claude Code"}
          {copied === "claude-code" ? (
            <CheckIcon aria-hidden="true" />
          ) : (
            <ClipboardIcon aria-hidden="true" />
          )}
        </button>
      </div>
      <p className="skills-install-other">
        Using Cursor or another tool?{" "}
        <button type="button" onClick={() => copy("other-tools")} aria-live="polite">
          {copied === "other-tools"
            ? "Copied, paste it in your terminal"
            : "Copy the command for ten skills"}
        </button>
      </p>
      <p className="skills-install-note">
        The app version comes from Anthropic&apos;s plugin directory and leaves
        out the setup, deploy and debugging guides. Claude Code gets everything.
      </p>
    </section>
  );
}
