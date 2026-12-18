import { AddToClaude } from "./AddToClaude";
import { CopyInstallCommands } from "./CopyInstallCommands";

// One button, for the directory listing. Claude Code users who want the setup
// guides too can copy the three commands that install the full plugin instead.
export function InstallBanner() {
  return (
    <section id="install" className="skills-install">
      <AddToClaude />
      <p className="skills-install-note">
        Using Claude Code?{" "}
        <CopyInstallCommands label="Copy the install commands" /> to get the
        setup guides too.
      </p>
    </section>
  );
}
