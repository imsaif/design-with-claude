"use client";

import { ArrowUpRightIcon } from "@heroicons/react/24/outline";

import { DIRECTORY_URL, trackInstall } from "@/lib/directory";
import { useSeen } from "./useSeen";

export function DirectoryLink() {
  const ref = useSeen<HTMLParagraphElement>(() =>
    trackInstall("home_directory_link_seen"),
  );

  return (
    <p ref={ref} className="gs-directory">
      Also in Anthropic&apos;s plugin directory.{" "}
      <a
        href={DIRECTORY_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="gs-directory-link"
        onClick={() => trackInstall("home_directory_link_clicked")}
      >
        Add the free skills to Claude
        <ArrowUpRightIcon aria-hidden="true" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </p>
  );
}
