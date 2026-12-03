#!/usr/bin/env node
// Regression tests for findings that pointed at the wrong place or were built
// from two files stitched together. Found auditing Cal.com, Dub and Supabase
// (Dec 2026).
//
// Run with `npm run test:audit-locations`.

import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..");
const { aggregate } = await import(resolve(repoRoot, "dist/audit/aggregator.js"));
const { runMotionAudit } = await import(resolve(repoRoot, "dist/tools/motion.js"));

let failed = 0;
const pass = (m) => process.stdout.write(`  ✔ ${m}\n`);
const fail = (m, extra) => {
  failed++;
  process.stderr.write(`  ✘ ${m}\n`);
  if (extra) process.stderr.write(`    ${extra}\n`);
};

function run({ css = [], markup = [] }) {
  const cssSources = css.map(([path, content]) => ({ path, content }));
  const markupSources = markup.map(([path, content]) => ({ path, content }));
  return aggregate({
    cssFiles: cssSources.map((s) => s.path),
    markupFiles: markupSources.map((s) => s.path),
    cssContent: cssSources.map((s) => s.content).join("\n\n"),
    markupContent: markupSources.map((s) => s.content).join("\n\n"),
    markupSources,
    cssSources,
    totals: { cssCount: cssSources.length, markupCount: markupSources.length, cappedAt: null },
  });
}
const cat = (results, c) => results.find((r) => r.category === c);

// 1. Dub filter-list: a named button, then two unnamed ones that differ from
// it only in indentation and a {} value. Each unnamed one gets its own line.
{
  // Same shape as Dub's: a text button inside a prop (read out of order by
  // the audit), and an unnamed button whose handler nests braces 4 deep.
  const file = [
    `export function F() {`,
    `  return (`,
    `    <div>`,
    `      <button type="button" onClick={() => remove(a)}>`,
    `        <X />`,
    `      </button>`,
    `      <Popover`,
    `        content={`,
    `          <button type="button" onClick={() => pick(b)}>`,
    `            is`,
    `          </button>`,
    `        }`,
    `      />`,
    `      <button type="button" onClick={() => {`,
    `        if (x) { values.forEach((v) => { onRemove(v); }); }`,
    `      }}>`,
    `        <X />`,
    `      </button>`,
    `    </div>`,
    `  );`,
    `}`,
  ].join("\n");
  const a11y = cat(run({ markup: [["filter-list.tsx", file]] }), "accessibility");
  const lines = a11y.findings.filter((f) => /unnamed button/.test(f.message)).map((f) => f.line).sort((a, b) => a - b);
  if (JSON.stringify(lines) !== JSON.stringify([4, 14])) fail(`unnamed buttons should be at lines 4 and 14, got ${JSON.stringify(lines)}`);
  else pass("each unnamed button gets its own line, not the named one before it");
}

// 2. Two files: one has an unclosed-looking self-closed <nav/>, the other a
// menu. No 4-level menu should be invented across them.
{
  const a = `export const Crumbs = (props) => <nav aria-label="breadcrumb" {...props} />;`;
  const b = `export const Menu = () => (<div><ul><li><ul><li><ul><li><ul><li><a href="/x">x</a></li></ul></li></ul></li></ul></li></ul></div>);\nexport const N = () => <nav aria-label="Main"><a href="/">Home</a></nav>;`;
  const nav = cat(run({ markup: [["breadcrumb.tsx", a], ["menu.tsx", b]] }), "navigation");
  if (nav.findings.some((f) => /levels deep/.test(f.message))) fail("no nesting finding should span files", JSON.stringify(nav.findings));
  else pass("menu nesting is measured inside one file; self-closed <nav/> opens nothing");
}

// 3. Two navs in two files that never render together: not "multiple navs".
{
  const a = `export const Mobile = () => <nav><a href="/">Home</a></nav>;`;
  const b = `export const Side = () => <nav><a href="/settings">Settings</a></nav>;`;
  const nav = cat(run({ markup: [["nav-mobile.tsx", a], ["sidebar-nav.tsx", b]] }), "navigation");
  if (nav.findings.some((f) => /landmarks detected/.test(f.message))) fail("navs in separate files shouldn't count as one page's", JSON.stringify(nav.findings));
  else pass("navs in separate files are not counted as sharing a page");
  // ...but two unlabeled navs in the same file still are.
  const both = cat(run({ markup: [["layout.tsx", a + "\n" + b]] }), "navigation");
  if (!both.findings.some((f) => /landmarks detected/.test(f.message))) fail("two unlabeled navs in one file should still warn");
  else pass("two unlabeled navs in one file still warn");
  // A file with a link list but no nav, alongside a file with a nav, is not
  // a page missing its nav.
  const list = `export const L = () => <ul><li><a href="/a">a</a></li></ul>;`;
  const mixed = cat(run({ markup: [["list.tsx", list], ["nav-mobile.tsx", a]] }), "navigation");
  if (mixed.findings.some((f) => /no <nav> landmark/.test(f.message))) fail("per-file run should not report missing nav", JSON.stringify(mixed.findings));
  else pass("a link list in a file without a nav isn't flagged when the project has a nav");
}

// 4. Minified keyframes don't run on into the next file.
{
  const css = `@keyframes a{from{opacity:0}to{opacity:1}}\n\n.x{animation:a 1s}\n@keyframes b {\n  from { left: 0 }\n}`;
  const f = runMotionAudit(css).find((x) => /layout properties/.test(x.message));
  if (!f || !/`left`/.test(f.message)) fail("keyframes b should still be flagged for left", JSON.stringify(f));
  else pass("balanced keyframes: b's `left` found, a's block ends at its own brace");
  // Old rule ended a keyframes block at the next "\n}", here .z's close.
  const clean = runMotionAudit(`@keyframes a{from{opacity:0}to{opacity:1}}\n.y{left:0;transition:opacity 1s}\n.z {\n  color: red;\n}`);
  if (clean.some((x) => /layout properties/.test(x.message))) fail("left outside any keyframes shouldn't be counted", JSON.stringify(clean));
  else pass("a property after a minified keyframes block isn't counted as animated");
}

// 5. A dark-mode colour failure points at the dark declaration's line.
{
  const css = [
    `:root {`,
    `  --text-subtle: #374151;`,
    `}`,
    `.dark {`,
    `  --text-subtle: #1f2937;`,
    `}`,
  ].join("\n");
  const color = cat(run({ css: [["tokens.css", css]] }), "color");
  const f = color.findings.find((x) => x.severity === "error");
  if (!f || f.line !== 5) fail(`dark failure should be at line 5, got ${JSON.stringify(f)}`);
  else pass("dark-mode colour failure points at the dark declaration");
}

// 6. Many identical findings in one file collapse into one with a count.
{
  const imgs = Array.from({ length: 8 }, (_, i) => `<img src="${i}.svg" />`).join("\n");
  const a11y = cat(run({ markup: [["flags.html", `<html>${imgs}</html>`], ["one.html", `<html><img src="x.png" /></html>`]] }), "accessibility");
  const alt = a11y.findings.filter((f) => /no alt/.test(f.message));
  const flags = alt.find((f) => f.files?.[0] === "flags.html");
  if (alt.length !== 2 || !/8 times in this file/.test(flags?.message ?? "") || a11y.counts.error !== 2)
    fail(`8 repeats should collapse to one (+1 elsewhere), got ${JSON.stringify(alt.map((f) => [f.files, f.message]))}`);
  else pass("repeated identical findings in one file collapse into one with a count");
}

if (failed > 0) {
  process.stderr.write(`\n${failed} test(s) failed\n`);
  process.exit(1);
}
process.stdout.write(`\nall location tests passed\n`);
