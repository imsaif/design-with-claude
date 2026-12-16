#!/usr/bin/env node
// Builds skills/: ten design skills that work by themselves, for the skills CLI
// (`npx skills add imsaif/design-with-claude`) and its listing at skills.sh.
//
// That installer reads SKILL.md files, not plugin commands, so it found one skill
// in this repo out of fifty. These ten are generated from plugin/commands/, which
// stays the only place to edit them. skills/ sits outside plugin/ on purpose: the
// plugin and its directory copy do not change when this runs.
//
// An installed skill may be the only one somebody has, so anything that points at
// the rest of the plugin, the audit or slash-command arguments is reworded here,
// and the build fails if any of it is left.
//
//   node scripts/sync-standalone-skills.mjs          rewrite skills/
//   node scripts/sync-standalone-skills.mjs --check  exit 1 if stale

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const COMMANDS = join(ROOT, "plugin", "commands");
const OUT = join(ROOT, "skills");
const check = process.argv.includes("--check");

const NO_EMPATHY_FILE = [
  /No EMPATHY\.md in this project yet\. \/design-empathy can build one from this flow's code\./,
  "No EMPATHY.md in this project yet. The design-empathy skill can build one from this flow's code.",
];

// slug → wording that only makes sense inside the full plugin. Each must match.
const SKILLS = {
  "accessibility-specialist": [],
  "anti-slop-designer": [
    [/, not a finished-product audit — for a scored evaluation across a whole project, run `npx dwic-audit@[\w.-]+`\./, ", not a finished-product audit."],
  ],
  "color-specialist": [],
  "dark-mode-specialist": [],
  "design-critic": [
    [/ For a structured, scored evaluation across a full project, run `npx dwic-audit@[\w.-]+` rather than using this skill\./, ""],
  ],
  "design-empathy": [
    [/Use `\/design-grill`\./, "This skill is the wrong one."],
    [/- The request is broad and you do not know which specialist it needs\. Use `\/design-brief`\.\n/, ""],
    [/Use the specialist; it will read an\n  existing `EMPATHY\.md` if there is one\./, "Do that, and read an\n  existing `EMPATHY.md` first if there is one."],
    [/, beside design-grill's `DESIGN-CONTEXT\.md`/, ""],
    [/ \(`\/design-grill` may have added it\)/, ""],
    [/(Which should I keep\?\n```) Write only/, "$1\n\nWrite only"],
    [/the failure this command exists to prevent/, "the failure this skill exists to prevent"],
    [/If \$ARGUMENTS already contains/, "If the request already contains"],
  ],
  "form-designer": [
    [/written by `\/design-empathy`/, "written by the design-empathy skill"],
    NO_EMPATHY_FILE,
  ],
  "motion-designer": [],
  "typography-specialist": [],
  "ui-copywriter": [
    [/ For in-product microcopy \(buttons, errors, empty states\) use `\/content-strategist`\. For visual identity use `\/brand-designer`\./, " In-product microcopy (buttons, errors, empty states) and visual identity are out of scope."],
    [/written by `\/design-empathy`/, "written by the design-empathy skill"],
    NO_EMPATHY_FILE,
    [/The full tell list and fixes live in `\/anti-slop-designer`, reference it rather than re-deriving it here\./, "If the anti-slop-designer skill is installed, use its full list of tells and fixes."],
    [/ and against `\/anti-slop-designer`'s copy-tell list/, ", and against the anti-slop-designer skill's copy tells if it is installed"],
  ],
};

const LEFTOVERS = [
  [/\$ARGUMENTS/, "slash-command arguments"],
  [/dwic-audit|\bMCP\b/i, "the audit or MCP server"],
  [/(?<![\w./])\/(design|anti-slop|content|brand)-[a-z-]+/, "a slash command"],
  [/design-with-claude:/, "a plugin command name"],
];

const problems = [];

function build(slug) {
  const source = readFileSync(join(COMMANDS, `${slug}.md`), "utf8");
  const [, front, rawBody] = source.match(/^---\n([\s\S]*?)\n---\n+([\s\S]*)$/);
  const field = (name) => {
    const line = front.split("\n").find((l) => l.startsWith(`${name}:`));
    return line ? JSON.parse(line.slice(name.length + 1).trim()) : "";
  };

  let body = rawBody;
  for (const [from, to] of SKILLS[slug]) {
    if (!from.test(body)) problems.push(`${slug}: wording to replace not found: ${from}`);
    body = body.replace(from, to);
  }
  body = body
    .replace(/When invoked with \$ARGUMENTS, you/g, "When invoked, you")
    .replace(/\$ARGUMENTS/g, "the request");

  // Other agents read only `description`, so the trigger line goes in there too.
  const description = [field("description"), field("when_to_use")].filter(Boolean).join(" ");
  if (description.length > 1024) problems.push(`${slug}: description is over 1024 characters`);
  for (const [pattern, what] of LEFTOVERS) {
    const hit = `${description}\n${body}`.match(pattern);
    if (hit) problems.push(`${slug}: still mentions ${what}: ${hit[0]}`);
  }

  return `---
name: ${slug}
description: ${JSON.stringify(description)}
license: MIT
metadata:
  author: imsaif
  homepage: https://www.designwithclaude.com/library
---

${body.trimEnd()}
`;
}

const stale = [];
const built = Object.keys(SKILLS).map((slug) => [slug, build(slug)]);
const extra = existsSync(OUT) ? readdirSync(OUT).filter((d) => !d.startsWith(".") && !(d in SKILLS)) : [];

if (problems.length) {
  console.error(`standalone skills: ${problems.length} problem(s)\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
for (const [slug, text] of built) {
  const file = join(OUT, slug, "SKILL.md");
  if (existsSync(file) && readFileSync(file, "utf8") === text) continue;
  stale.push(slug);
  if (check) continue;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
for (const dir of extra) {
  stale.push(`${dir} (not in the list)`);
  if (!check) rmSync(join(OUT, dir), { recursive: true });
}

if (check && stale.length) {
  console.error(`standalone skills are stale: ${stale.join(", ")}\nrun: npm run sync-standalone-skills`);
  process.exit(1);
}
console.log(`standalone skills: ${built.length} ${check || !stale.length ? "up to date" : `written, ${stale.length} changed`}`);
