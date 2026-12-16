// The plugin's public page in Anthropic's directory. Opens inside the visitor's
// own Claude account, so it needs a Claude sign-in.
export const DIRECTORY_URL =
  "https://claude.ai/customize/plugins/id/2a816308-8cd9-4bee-948a-ed2d13277ec9%40anthropic-plugin-directory";

type InstallEvent =
  | "install_options_seen"
  | "home_directory_link_seen"
  | "home_directory_link_clicked"
  | "add_to_claude_clicked"
  | "claude_code_install_copied"
  | "other_tools_install_copied";

// Custom events in Microsoft Clarity. Does nothing when Clarity isn't loaded
// (local dev, blockers). What happens after "Add to Claude" is on Anthropic's
// side: read it from the listing's Usage tab.
export function trackInstall(event: InstallEvent) {
  const w = window as Window & { clarity?: (...args: unknown[]) => void };
  w.clarity?.("event", event);
}
