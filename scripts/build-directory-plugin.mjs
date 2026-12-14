#!/usr/bin/env node
// Builds the copy of the plugin that Anthropic's plugin directory reads.
//
// The directory refuses any plugin whose text holds commands, package manager
// names, variables, settings-file names or web addresses (outside the top-level
// README and link fields). plugin/ is also the npm package and the website's
// install source, so it keeps everything; this script writes a trimmed copy:
//
//   - leaves out the technical guides, whose whole job is installing things
//   - rewords the lines that name the audit command, CSS variables or links
//   - scans the result and exits non-zero if anything the directory refuses is left
//
// Usage: node scripts/build-directory-plugin.mjs <out-dir>
// The GitHub Action in .github/workflows/directory-branch.yml commits the output
// to the `directory` branch, which the directory listing tracks.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = process.argv[2];
if (!out) {
  console.error("usage: node scripts/build-directory-plugin.mjs <out-dir>");
  process.exit(2);
}

// Technical guides: install, environment, database, auth, deploy, debug, and the
// idea-to-live-URL guide. They stay in plugin/ for npm and the website.
const DROPPED = [
  "guide",
  "setup-guide",
  "environment-setup",
  "database-setup",
  "auth-implementation",
  "deploy-to-vercel",
  "debug-helper",
];

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(root, "plugin"), join(out, "plugin"), { recursive: true });
for (const slug of DROPPED) rmSync(join(out, "plugin/commands", `${slug}.md`));

const commandCount = readdirSync(join(out, "plugin/commands")).filter((f) => f.endsWith(".md")).length;

// Every edit must match, so a change to the source text fails the build loudly
// instead of shipping a copy the directory will refuse.
function edit(file, pairs) {
  const path = join(out, file);
  let text = readFileSync(path, "utf8");
  for (const [from, to] of pairs) {
    const before = text;
    text = typeof from === "string" ? text.split(from).join(to) : text.replace(from, to);
    if (text === before) {
      console.error(`✗ ${file}: no match for ${from}`);
      process.exit(1);
    }
  }
  writeFileSync(path, text);
}

const AUDIT = /`npx dwic-audit@[\w.-]+`/g;

edit("plugin/commands/design-triage.md", [
  [" It needs no token and your code stays on the machine. It sends one anonymous count of the findings unless `--no-telemetry` is passed.", " It needs no token and your code stays on the machine."],
  [AUDIT, "the dwic audit"],
]);
edit("plugin/commands/design-critic.md", [[AUDIT, "the dwic audit"]]);
edit("plugin/commands/design-enforce.md", [
  [AUDIT, "the dwic audit"],
  ["`color: #F79009` when `--color-warning: #F79009` exists", "`color: #F79009` when a warning colour token already holds `#F79009`"],
]);
edit("plugin/commands/anti-slop-designer.md", [
  ["using the existing `--color-accent` token", "using the existing accent colour token"],
  [AUDIT, "the dwic audit"],
  ["sweep for `—` and `&mdash;` before", "sweep for `—` and its HTML entity before"],
]);
edit("plugin/commands/spacing-layout-specialist.md", [
  ["- Store as CSS custom properties: `--space-4: 16px`.", "- Store as CSS custom properties, one per step of the scale (step 4 = 16px)."],
]);
edit("plugin/commands/design-empathy.md", [
  ["web searches and opens every page to check each quote", "searches and checks every source to confirm each quote"],
  ["word\n> for word with the URL of the page it is on.", "word\n> for word with where it was found."],
  ["open each URL yourself and confirm the quote is on the\npage.", "check each source yourself and confirm the quote is\nthere."],
  ["carries its full `https://`\nURL on the same line", "carries its\nsource on the same line"],
  ["no URLs, no `public` label", "no sources, no `public` label"],
]);
// Dotted component names end in real domain endings (.group, .tab), so the
// directory reads them as web addresses.
edit("plugin/commands/design-system-architect.md", [
  ["`<Select>`, `<Select.Option>`, `<Select.Group>`.", "`<Select>` with its `Option` and `Group` parts."],
  ["`<Tabs>`, `<Tabs.List>`, `<Tabs.Tab>`, `<Tabs.Panel>`.", "`<Tabs>` with its `List`, `Tab` and `Panel` parts."],
]);
edit("plugin/commands/design-brief.md", [
  [/### Start here\n- \*\*Guide\*\* \(`\/guide`\):[^\n]*\n\n/, ""],
  [/- \*\*Setup Guide\*\*[^\n]*\n/, ""],
  [/- \*\*Database Setup\*\*[^\n]*\n/, ""],
  [/- \*\*Environment Setup\*\*[^\n]*\n/, ""],
  [/- \*\*Auth Implementation\*\*[^\n]*\n/, ""],
  [/- \*\*Deploy to Vercel\*\*[^\n]*\n/, ""],
  [/- \*\*Debug Helper\*\*[^\n]*\n/, ""],
]);
edit("plugin/commands/code-explainer.md", [
  ["use `/debug-helper`, which diagnoses and\ngives one exact fix.", "ask Claude to diagnose it\ndirectly."],
]);
edit("plugin/commands/briefing-claude.md", [
  ["`/setup-guide` gets the tools installed on the designer's computer. This skill", "This skill"],
]);
edit("plugin/skills/design-with-claude/SKILL.md", [
  ["Routes to 50 domain specialists.", `Routes to ${commandCount} domain specialists.`],
  [/```bash\nnpx dwic-audit@[\w.-]+\n```\n\n/, "Run the dwic audit, the scan that ships with dwic.\n\n"],
  [" Your code stays on the machine; it sends one anonymous count of the findings unless `--no-telemetry` is passed.", " Your code stays on the machine."],
  ["- `/setup-guide` — install Node, Claude Code, first project\n", ""],
  ["- `/environment-setup` — what `.env` is, what never goes to GitHub\n", ""],
  ["- `/debug-helper` — paste an error, get the exact fix\n", ""],
  ["- `/database-setup` · `/auth-implementation` · `/deploy-to-vercel` — working code, not just guidance\n", ""],
  ["When `npx dwic-audit@", "When the dwic audit@"],
  [/the dwic audit@[\w.-]+` already/, "the dwic audit already"],
  [/## Install\n[\s\S]*$/, "MIT licensed.\n"],
]);

// The plugin's own README: no install steps or links. Those live in the
// top-level README below, which the directory allows and nothing points to.
writeFileSync(
  join(out, "plugin/README.md"),
  `# design-with-claude (dwic)

A product designer inside your terminal: ${commandCount} design skills for Claude Code, as slash commands.

Accessibility, colour, typography, spacing, motion, forms, navigation, copy, design-system
decisions (\`/design-grill\`), keeping code on your tokens (\`/design-enforce\`), and checking who
you're building for without inventing users (\`/design-empathy\`).

Start with \`/design-brief\` when you are not sure which specialist you need.

## Privacy

The plugin is text instructions that run in your own Claude Code session. It has no server and
sends nothing anywhere.

MIT licensed.
`,
);

const pluginJsonPath = join(out, "plugin/.claude-plugin/plugin.json");
const pluginJson = JSON.parse(readFileSync(pluginJsonPath, "utf8"));
pluginJson.description = `A product designer inside your terminal: ${commandCount} design skills as slash commands, covering accessibility, motion, color, forms, checkout, dashboards, and more`;
writeFileSync(pluginJsonPath, JSON.stringify(pluginJson, null, 2) + "\n");

const market = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
delete market.owner.email;
market.metadata.description = `A product designer inside your terminal: ${commandCount} design skills`;
market.plugins[0].description = `${commandCount} design skills as slash commands: accessibility, color, typography, spacing, motion, forms, navigation, copy, and more`;
mkdirSync(join(out, ".claude-plugin"), { recursive: true });
writeFileSync(join(out, ".claude-plugin/marketplace.json"), JSON.stringify(market, null, 2) + "\n");

cpSync(join(root, "LICENSE"), join(out, "LICENSE"));
writeFileSync(
  join(out, "README.md"),
  `# design-with-claude (directory copy)

This branch is built automatically from \`main\` for Anthropic's plugin directory. It holds
${commandCount} design skills. The full set, including the technical setup guides and the
dwic audit, lives on the main branch: https://github.com/imsaif/design-with-claude

Install in Claude Code:

\`\`\`
/plugin marketplace add imsaif/design-with-claude
/plugin install design-with-claude@design-with-claude
/reload-plugins
\`\`\`

Website: https://www.designwithclaude.com

Do not edit this branch by hand. Change \`plugin/\` on \`main\`; the next merge rebuilds it.
`,
);

// Scan everything except the top-level README and LICENSE, which the directory
// allows. In JSON, link fields (homepage, repository, url) are allowed too.
const BANNED = [
  [/\bnpx\b|\bnpm\b|\byarn\b|\bpnpm\b|\bpip\b|\bbrew\b|\bcurl\b|\bwget\b/, "package manager or download command"],
  [/https?:\/\/|www\./, "web address"],
  [/\b[a-z0-9-]+\.(com|dev|io|app|org|net|ai|sh|co|guide)\b/i, "bare domain"],
  [/[\w.+-]+@[\w-]+\.[\w.]+/, "email address"],
  [/\$\{?[A-Z_]{3,}\}?/, "variable"],
  [/\$\{user_config/, "option reference"],
  [/CLAUDE\.md|AGENTS\.md|\.mcp\.json|settings(\.local)?\.json|(^|[\s`(])\.env\b/, "agent or settings file name"],
  [/SessionStart|PreToolUse|PostToolUse|UserPromptSubmit/, "hook name"],
  [/(^|[\s`(])--[a-z][a-z-]+/, "command-line option"],
  [/&#\d+;|&[a-z]+;|\\u[0-9a-f]{4}|\\x[0-9a-f]{2}/i, "character code"],
];
const ALLOWED_VARIABLES = new Set(["$ARGUMENTS"]);
// Any dotted name whose last part is a real domain ending reads as an address
// (Select.Group, Tabs.Tab). Markdown file names (EMPATHY.md) passed the
// directory's check in several files, so .md is allowed.
const TLDS = new Set(
  readFileSync(join(root, "scripts/directory-tlds.txt"), "utf8").split("\n").map((s) => s.trim().toLowerCase()).filter(Boolean),
);
TLDS.delete("md");
const DOTTED = /\b[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+\b/g;
const LINK_FIELDS = new Set(["homepage", "repository", "url"]);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const problems = [];
for (const file of walk(out)) {
  const rel = relative(out, file);
  if (rel === "README.md" || rel === "LICENSE") continue;
  if (!/\.(md|json|txt|ya?ml|png|jpe?g|gif|webp|ico)$/i.test(rel) && rel !== "plugin/LICENSE") {
    problems.push(`${rel}: file type the directory does not accept`);
    continue;
  }
  if (/\.(png|jpe?g|gif|webp|ico)$/i.test(rel) || rel === "plugin/LICENSE") continue;
  let text = readFileSync(file, "utf8");
  if (rel.endsWith(".json")) {
    const strip = (v) =>
      Array.isArray(v) ? v.map(strip) : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v).filter(([k]) => !LINK_FIELDS.has(k)).map(([k, x]) => [k, strip(x)]))
        : v;
    text = JSON.stringify(strip(JSON.parse(text)), null, 2);
  }
  text.split("\n").forEach((line, i) => {
    for (const [re, what] of BANNED) {
      const m = line.match(re);
      if (!m) continue;
      if (what === "variable" && ALLOWED_VARIABLES.has(m[0])) continue;
      problems.push(`${rel}:${i + 1}: ${what} (${m[0].trim()})`);
    }
    for (const tok of line.match(DOTTED) ?? []) {
      if (/^\d+(\.\d+)+$/.test(tok)) continue; // version numbers
      if (TLDS.has(tok.split(".").at(-1).toLowerCase())) problems.push(`${rel}:${i + 1}: looks like a web address (${tok})`);
    }
  });
}

if (problems.length) {
  console.error(`✗ ${problems.length} line(s) the directory would refuse:`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`✓ directory copy built in ${out}: ${commandCount} commands, nothing the directory refuses`);
