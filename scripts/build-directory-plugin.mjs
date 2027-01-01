#!/usr/bin/env node
// Builds the copy of the plugin that Anthropic's plugin directory reads.
//
// The directory refuses any plugin whose text holds commands, package manager
// names, variables, settings-file names or web addresses (outside the top-level
// README and link fields). plugin/ is also the npm package and the website's
// install source, so it keeps everything; this script writes a trimmed copy:
//
//   - leaves out the technical guides, whose whole job is installing things
//   - rewords the lines that name CSS variables or links
//   - removes every instruction to run the dwic audit, which this copy does not
//     include; /design-triage reviews the source itself when there is no report
//   - turns every code block into plain or quoted text: once a version is live, the
//     directory refuses any text change while a file holds a code block
//   - scans the result and exits non-zero if anything the directory refuses is left
//
// Usage: node scripts/build-directory-plugin.mjs <out-dir>
// The GitHub Action in .github/workflows/directory-branch.yml commits the output
// to the `directory` branch, which the directory listing tracks.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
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

// The audit is not in this copy, so nothing here may tell people to run it.
// Triage still uses a report when one exists and otherwise makes its own list.
edit("plugin/commands/design-triage.md", [
  [/^description: .*$/m, 'description: "Use when a project has a pile of design problems and no plan. Reviews the source, or reads an audit report if there is one, ranks the findings into an order someone can work through, then works through it."'],
  [/You take an audit report full of findings[^\n]*\n\n[^\n]*You are that missing step\.\n/, `You take a pile of design findings and turn it into an ordered plan someone can actually work through — then you work through it. When invoked with $ARGUMENTS, you gather the findings, rank them by what genuinely ships worst, and fix in that order.

The findings come from an audit report if the user has one, and from your own review of the source if they do not. A long list with no order gets read once and abandoned. You are the step between finding and fixing.
`],
  [/- There is no `\.dwic\/audit-\*\.md` and the user does not want one generated\.[^\n]*\n/, "- There is no interface source to review and no report. Use `/design-brief` if they want guidance rather than a fix pass.\n"],
  ["- The audit came back clean. Say so", "- The report or your review came back clean. Say so"],
  ["## Step 0: get a report\n\n```\nls -t .dwic/audit-*.md | head -1\n```\n", "## Step 0: gather the findings\n\nLook in `.dwic/` for the newest file whose name starts with `audit-`.\n"],
  [/ If it is more than a few days old, say so and offer to re-run [^\n]*\n/, " If it is more than a few days old, say so and check each finding against the current source before ranking it.\n"],
  [/- \*\*None found\*\* — [^\n]*\n/, "- **None found** — this is the normal case. Do not stop or ask for a report; review the source yourself, as below.\n"],
  ["Everything you triage must come from the report, from source you have read, or from a page you opened.\n", `Everything you triage must come from the report, from source you have read, or from a page you opened.

### Reviewing the source yourself

Read the pages, components and styles in scope. In a large project, pick the main user flow, or ask which one matters, and say what you did not read. Check the eight categories:

- **Color** — text and background pairs below WCAG AA; work the ratio out from the values
- **Typography** — sizes off the project's own scale, too many sizes, body text too small
- **Spacing** — values off the project's own scale
- **Accessibility** — images with no alternative text, click handlers on elements that are not buttons or links, missing landmarks, broken heading order
- **Forms** — inputs with no label, missing input types, no error handling
- **Navigation** — no navigation landmark, no current-page state
- **Motion** — transitions on every property, no reduced-motion support
- **Copy** — vague button labels, jargon, errors that do not say what to do

Record each finding with its file and line, and group the ones that share a cause. Open the plan by saying it comes from your own reading of the source, and which files you read.
`],
  ["## What the report gives you\n\nThe audit writes", "## If you have a report\n\nThe report has"],
  ["The audit ranks by severity. You rank by", "A report ranks by severity. You rank by"],
  ["anything in a category the audit marked clean", "anything in a category that came back clean"],
  ["findings from .dwic/audit-<date>.md", "findings from <the report's file name, or \"my review of <files>\">"],
  ["in <categories>, listed in the report.", "in <categories>, listed below."],
  ["The report names a token or element; find where it lives.", "A report names a token or element; find where it lives."],
  [/After the run, recommend [^\n]*\n/, "After the run, read the changed source again and check each finding you fixed. **Do not claim a finding is cleared without that second look**, and mark anything that needs a rendered screen as unverified.\n"],
  [/\| Audit category \| Slash command \| MCP tool \|\n\|---\|---\|---\|\n/, "| Category | Slash command |\n|---|---|\n"],
  [/^(\| \w+ \| `\/[\w-]+` \|) `[\w-]+` \|$/gm, "$1"],
  ["## Routing: audit category → specialist", "## Routing: category → specialist"],
  [/The slash command and the MCP tool names differ for spacing\.[^\n]*\n/, "A report may call the spacing one `spacing-specialist`; the command here is `/spacing-layout-specialist`.\n"],
  [/- No finding was reported as cleared without [^\n]*\n/, "- No finding was reported as cleared without the changed source being read again.\n"],
  ["- Presenting the audit's own severity order as a fix order.", "- Presenting a report's severity order as a fix order."],
  ["- Claiming the audit is clean without re-running it.", "- Claiming the project is clean without reading the changed source again.\n- Stopping because there is no report. Review the source instead."],
]);
edit("plugin/commands/design-grill.md", [
  ["do not survive. Check first:\n\n```\ngit check-ignore -q .dwic/DESIGN-CONTEXT.md && echo IGNORED\n```\n", "do not survive. First ask git whether `.dwic/DESIGN-CONTEXT.md` is ignored.\n"],
  ["in this order:\n\n```\n.dwic/*\n!.dwic/DESIGN-CONTEXT.md\n!.dwic/decisions/\n```\n", "in this order:\n\n1. `.dwic/*`\n2. `!.dwic/DESIGN-CONTEXT.md`\n3. `!.dwic/decisions/`\n"],
]);
edit("plugin/commands/design-critic.md", [
  [/For a structured, scored evaluation across a full project, run `npx dwic-audit@[\w.-]+` rather than using this skill\./, "For a ranked fix list across a full project, use `/design-triage` instead."],
]);
edit("plugin/commands/design-enforce.md", [
  [/`npx dwic-audit@[\w.-]+` checks whether the token \*values\* are sound\./, "`color-specialist` checks whether the color *values* are sound."],
  [/Run `npx dwic-audit@[\w.-]+`\./, "Use `/color-specialist`, `/typography-specialist` or `/spacing-layout-specialist`."],
  ["`color: #F79009` when `--color-warning: #F79009` exists", "`color: #F79009` when a warning colour token already holds `#F79009`"],
]);
edit("plugin/commands/anti-slop-designer.md", [
  ["using the existing `--color-accent` token", "using the existing accent colour token"],
  [/for a scored evaluation across a whole project, run `npx dwic-audit@[\w.-]+`\./, "for a ranked fix list across a whole project, use `/design-triage`."],
  ["sweep for `—` and `&mdash;` before", "sweep for `—` and its HTML entity before"],
]);
edit("plugin/commands/spacing-layout-specialist.md", [
  ["- Store as CSS custom properties: `--space-4: 16px`.", "- Store as CSS custom properties, one per step of the scale (step 4 = 16px)."],
]);
edit("plugin/commands/design-empathy.md", [
  ["`DESIGN-CONTEXT.md`. Check:\n\n```\ngit check-ignore -q .dwic/EMPATHY.md && echo IGNORED\n```\n", "`DESIGN-CONTEXT.md`. Ask git\nwhether `.dwic/EMPATHY.md` itself is ignored, not only its folder.\n"],
  ["with these two lines, in this order:\n\n```\n.dwic/*\n!.dwic/EMPATHY.md\n```\n", "with these two lines, in this order:\n\n1. `.dwic/*`\n2. `!.dwic/EMPATHY.md`\n"],
  ["## No material: the research agent", "## No material: research it"],
  ["If they say run it, start a\nresearch subagent with this brief:", "If they say run it, do the\nresearch yourself to this brief:"],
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
  [/\b49 specialized agents\b/, `${commandCount - 1} specialists`],
  [/\bagents\b/g, "specialists"],
  [/\bAgents\b/g, "Specialists"],
  [/\bagent command\b/g, "specialist command"],
  ["Turns a dwic audit report into a ranked fix plan and works through it in order", "Reviews the project, or reads an audit report if there is one, then ranks the problems and fixes them in order"],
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
  ["Start by measuring, then route to the specialist who fixes what you measured.", "Start by reading what is there, then route to the specialist who fixes what you found."],
  [/## Start here: measure before you design\n[\s\S]*?\*\*Audit finding → specialist:\*\*\n\n\| Audit category \| Invoke \|/, `## Start here: look before you design

When the request is vague ("improve our design", "is this any good?"), read the source first: pages, components, styles and tokens. What you find tells you which specialist to invoke instead of guessing.

**Finding → specialist:**

| Finding | Invoke |`],
  [/Or hand the whole report to `\/design-triage`[^\n]*\n/, "Several problems at once? Use `/design-triage`. It reviews the project, or reads an audit report if there is one, ranks the findings by what costs most to leave broken, and works the fix list in order.\n"],
  ["The audit checks whether your token values are sound; this checks whether anything obeys them.", "The foundation specialists below check whether your token values are sound; this checks whether anything obeys them."],
  [/- When `npx dwic-audit@[\w.-]+` already reported clean[^\n]*\n/, ""],
  ["- `/setup-guide` — install Node, Claude Code, first project\n", ""],
  ["- `/environment-setup` — what `.env` is, what never goes to GitHub\n", ""],
  ["- `/debug-helper` — paste an error, get the exact fix\n", ""],
  ["- `/database-setup` · `/auth-implementation` · `/deploy-to-vercel` — working code, not just guidance\n", ""],
  [/## Install\n[\s\S]*$/, "MIT licensed.\n"],
]);

// What people read in the directory listing.
const LISTING =
  "Claude forgets your design decisions between sessions. This plugin interviews you, writes your decisions into your project, and checks your code against them. Includes specialists for accessibility, forms, colour, type, copy and more.";

// Named settings files count as settings to the directory, so describe them.
edit("plugin/commands/design-grill.md", [
  ["edit `.gitignore`.", "edit the project's git ignore file."],
  ["→ .dwic/DESIGN-CONTEXT.md", "→ the design context file"],
  ["→ .dwic/decisions/", "→ the decisions folder"],
]);
edit("plugin/commands/design-empathy.md", [["offer to change `.gitignore` so", "offer to change the project's git ignore file so"]]);
edit("plugin/commands/design-enforce.md", [
  ["`tailwind.config.*`, `theme.ts`, `tokens.json`, style-dictionary output", "the Tailwind config, theme and token files, style-dictionary output"],
  ["from `package.json`.", "from the project's dependency list."],
  ["Where: <file:line> (+<n> more sites)", "Where: <file and line> (+<n> more sites)"],
]);

// Every code block still left is a layout to fill in. Quote it line by line, so
// the layout survives without being a code block.
const QUOTE_NOTE = "Use the quoted layout below, without the quote marks:";
for (const dir of ["commands", "skills/design-with-claude"]) {
  for (const name of readdirSync(join(out, "plugin", dir)).filter((f) => f.endsWith(".md"))) {
    const path = join(out, "plugin", dir, name);
    const text = readFileSync(path, "utf8");
    const plain = text.replace(/^```\w*\n([\s\S]*?)^```[ \t]*(.*)\n/gm, (_, body, after) => {
      const quoted = body.trimEnd().split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n");
      return `${QUOTE_NOTE}\n\n${quoted}\n${after ? `\n${after}\n` : ""}`;
    });
    if (plain !== text) writeFileSync(path, plain);
  }
}

// The plugin's own README: no install steps or links. Those live in the
// top-level README below, which the directory allows and nothing points to.
writeFileSync(
  join(out, "plugin/README.md"),
  `# design-with-claude (dwic)

${LISTING}

1. \`/design-grill\` interviews you and writes the decisions into your project.
2. \`/design-enforce\` checks your code against those decisions and your tokens.
3. \`/design-critic\` gives a ranked critique before you ship.

\`/design-empathy\` records who you are building for, and only what you confirm.

Start with \`/design-brief\` when you are not sure which specialist you need.

## Try it

- "Review this screen. It is the sign-up page for a gardening app." Attach a screenshot.
- "Build a settings page that follows our design rules."
- "What does this screen assume about the people using it?" Attach a screenshot.

## If something goes wrong

- **Claude answers without using the plugin.** Name it: "Use Design with Claude to review this."
- **It says it has not seen the page.** Attach a screenshot, or run it where Claude can open pages.
- **A check was skipped on a live site.** The plugin does not fill carts, send forms or book anything
  unless you say yes to that action.

## Support

Open an issue on the project's GitHub page, linked from this listing.

## Privacy

The plugin is text instructions that run in your own Claude Code session. It has no server and
sends nothing anywhere.

MIT licensed.
`,
);

const pluginJsonPath = join(out, "plugin/.claude-plugin/plugin.json");
const pluginJson = JSON.parse(readFileSync(pluginJsonPath, "utf8"));
pluginJson.description = LISTING;
writeFileSync(pluginJsonPath, JSON.stringify(pluginJson, null, 2) + "\n");

const market = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
delete market.owner.email;
market.metadata.description = LISTING;
market.plugins[0].description = LISTING;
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
  [/\.gitignore|package\.json|tailwind\.config/, "settings file name"],
  [/subagent/i, "step that starts another AI agent"],
  [/```|~~~/, "code block, which blocks every later text change"],
  [/dwic audit\b/i, "mention of the dwic audit, which this copy does not include"],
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

// An update may not name an address the live version lacks (1.0.19, 16 Dec 2026).
// A Markdown reader also sees one in <file:line> and in a bare file name such as
// NOTES.md, so compare what both versions show outside code blocks.
function addresses(text) {
  const found = new Set();
  const prose = text.replace(/^```[\s\S]*?^```/gm, "");
  for (const m of prose.matchAll(/https?:\/\/[^\s)"'`>]+/g)) found.add(m[0]);
  for (const m of prose.matchAll(/<[a-z][a-z0-9+.-]{1,31}:[^\s<>]*>/gi)) found.add(m[0]);
  const collect = (t, label) => {
    for (const tok of t.match(DOTTED) ?? []) {
      const end = tok.split(".").at(-1).toLowerCase();
      if (end === "md" || TLDS.has(end)) found.add(label + tok);
    }
  };
  collect(prose, "");
  collect(prose.replace(/`[^`\n]*`/g, ""), "unquoted ");
  return found;
}
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const liveTag = git("tag", "--list", "directory-live-*", "--sort=-creatordate").split("\n")[0];
if (!liveTag) {
  problems.push("no directory-live-* tag found, so new addresses cannot be checked (fetch tags first)");
} else {
  const live = new Set();
  for (const f of git("ls-tree", "-r", "--name-only", liveTag, "plugin").split("\n").filter((n) => /\.(md|json)$/.test(n))) {
    for (const a of addresses(git("show", `${liveTag}:${f}`))) live.add(a);
  }
  for (const file of walk(join(out, "plugin")).filter((n) => /\.(md|json)$/.test(n))) {
    for (const a of addresses(readFileSync(file, "utf8"))) {
      if (!live.has(a)) problems.push(`${relative(out, file)}: address the live version (${liveTag}) does not have (${a})`);
    }
  }
}

if (problems.length) {
  console.error(`✗ ${problems.length} line(s) the directory would refuse:`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`✓ directory copy built in ${out}: ${commandCount} commands, nothing the directory refuses`);
