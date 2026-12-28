"use client";

import { ArrowUpRightIcon } from "@heroicons/react/24/outline";

import { DIRECTORY_URL, trackInstall } from "@/lib/directory";
import { markInstallStarted } from "@/lib/install-started";
import { useSeen } from "./useSeen";

/** The one install button. Clarity records the page with each event. */
export function AddToClaude() {
  const ref = useSeen<HTMLAnchorElement>(() =>
    trackInstall("add_to_claude_seen"),
  );

  return (
    <a
      ref={ref}
      href={DIRECTORY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="install-btn"
      onClick={() => {
        trackInstall("add_to_claude_clicked");
        markInstallStarted();
      }}
    >
      Add to Claude
      <ArrowUpRightIcon aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
