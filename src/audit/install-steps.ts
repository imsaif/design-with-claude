// How to get the free plugin in Claude Code. All three lines are needed:
// `/plugin install` leaves the plugin switched off until `/reload-plugins`.
// Same lines as web/components/skills/CopyInstallCommands.tsx.
export const PLUGIN_INSTALL_STEPS = [
  "/plugin marketplace add imsaif/design-with-claude",
  "/plugin install design-with-claude",
  "/reload-plugins",
] as const;
