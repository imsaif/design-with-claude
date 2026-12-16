"use client";

import { useCallback, useState } from "react";
import {
  ArrowUpRightIcon,
  ClipboardIcon,
  CheckIcon,
  BriefcaseIcon,
  ChatBubbleLeftIcon,
} from "@heroicons/react/24/outline";

import { DIRECTORY_URL, trackInstall } from "@/lib/directory";
import { useSeen } from "./useSeen";

// Same control as the homepage hero: .gs-hero-cli-row for the navy pill and
// .gs-hero-cli-copy for the white Copy button, used directly rather than copied,
// so the two pages cannot drift apart.
//
// What sits inside differs, because the two pages install different things. The
// homepage shows `$ npx dwic-audit`, one short shell command. This installs a
// Claude Code plugin, which is three slash commands typed inside Claude Code, and
// they do not fit a single nowrap row. So the pill carries the destination, the
// way Anthropic's own plugin pages do (claude.com/plugins/<name> shows
// "Install in / Claude Code" and never renders the command), and Copy puts all
// three commands on the clipboard.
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
  const ref = useSeen<HTMLElement>(() => trackInstall("install_options_seen"));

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
    <section id="install" className="skills-install" ref={ref}>
      <div className="skills-install-options">
        <div className="gs-hero-cli-row">
          <ChatBubbleLeftIcon className="skills-install-mark" aria-hidden="true" />
          <span className="skills-install-dest">Add to the Claude app</span>
          <a
            href={DIRECTORY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="gs-hero-cli-copy"
            aria-label="Open the plugin in Claude's directory, in a new tab"
            onClick={() => trackInstall("add_to_claude_clicked")}
          >
            <ArrowUpRightIcon
              className="gs-hero-cli-copy-icon"
              aria-hidden="true"
            />
            Open
          </a>
        </div>
        <div className="gs-hero-cli-row">
          <BriefcaseIcon className="skills-install-mark" aria-hidden="true" />
          <span className="skills-install-dest">
            {copied ? "Paste into Claude Code" : "Install in Claude Code"}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="gs-hero-cli-copy"
            aria-live="polite"
            aria-label={
              copied ? "Commands copied" : "Copy the install commands to clipboard"
            }
          >
            {copied ? (
              <CheckIcon className="gs-hero-cli-copy-icon" aria-hidden="true" />
            ) : (
              <ClipboardIcon
                className="gs-hero-cli-copy-icon"
                aria-hidden="true"
              />
            )}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      <p className="skills-install-note">
        The app version comes from Anthropic&apos;s plugin directory and leaves
        out the setup, deploy and debugging guides. Claude Code gets everything.
      </p>
    </section>
  );
}
