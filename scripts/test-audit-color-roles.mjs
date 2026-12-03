#!/usr/bin/env node
// Regression test for the color-audit role classifier + theme-aware contrast
// pairing. Pre-fix, every --background-*, --surface-*, --border-* token was
// tested for WCAG body-text contrast against #ffffff and #121212, producing
// dozens of false positives on real design systems. The classifier should now
// skip non-text roles and pair text/accent tokens against the correct surface
// based on their declaration scope.
//
// Run with `npm run test:audit-color-roles`.

import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..");

const { aggregate } = await import(resolve(repoRoot, "dist/audit/aggregator.js"));

let failed = 0;
function pass(m) { process.stdout.write(`  ✔ ${m}\n`); }
function fail(m, extra) { failed++; process.stderr.write(`  ✘ ${m}\n`); if (extra) process.stderr.write(`    ${extra}\n`); }

function runColor(css) {
  const inputs = {
    cssFiles: [],
    markupFiles: [],
    cssContent: css,
    markupContent: "",
    totals: { cssCount: 0, markupCount: 0, cappedAt: null },
  };
  const results = aggregate(inputs);
  return results.find((r) => r.category === "color");
}

// 1. Surface tokens are skipped entirely.
{
  const css = `
    :root {
      --background-primary: #ffffff;
      --background-secondary: #fafafa;
      --surface-primary: #ffffff;
      --surface-elevated: #f5f5f5;
    }
  `;
  const r = runColor(css);
  if (r.counts.error + r.counts.warn !== 0) fail(`surface tokens should not trigger contrast warns, got ${r.counts.warn}`);
  else pass("--background-* and --surface-* tokens are skipped");
}

// 2. Border / divider / ring tokens are skipped.
{
  const css = `
    :root {
      --border-primary: #e5e7eb;
      --border-secondary: #d1d5db;
      --divider-subtle: #fcfcfc;
      --ring-focus: #3b82f6;
      --outline-default: #f9f9f9;
    }
  `;
  const r = runColor(css);
  if (r.counts.error + r.counts.warn !== 0) fail(`border/divider/ring tokens should not trigger contrast warns, got ${r.counts.warn}`);
  else pass("--border-*, --divider-*, --ring-*, --outline-* tokens are skipped");
}

// 3. Decorative / status tokens are skipped.
{
  const css = `
    :root {
      --success: #10b981;
      --warning: #f59e0b;
      --shadow-elevated: #00000020;
      --highlight-subtle: #fff7ed;
    }
  `;
  const r = runColor(css);
  if (r.counts.error + r.counts.warn !== 0) fail(`decorative/status tokens should not trigger contrast warns, got ${r.counts.warn}`);
  else pass("--success/--warning/--shadow/--highlight tokens are skipped");
}

// 4. --accent-subtle / --accent-muted / --primary-bg classify as surface.
{
  const css = `
    :root {
      --accent-subtle: #f5f5f5;
      --accent-muted: #fafafa;
      --primary-bg: #ffffff;
    }
  `;
  const r = runColor(css);
  if (r.counts.error + r.counts.warn !== 0) fail(`accent-subtle/-muted/-bg should be classified as surface, got ${r.counts.warn} warn`);
  else pass("--accent-subtle / --accent-muted / --primary-bg classify as surface");
}

// 5. Real text-contrast failures still fire.
{
  const css = `
    :root {
      --text-secondary: #94a3b8;
    }
  `;
  const r = runColor(css);
  if (r.counts.error !== 1) fail(`expected 1 error for failing body-text token, got ${r.counts.error}`);
  else pass("body-text token failing AA contrast still fires (as error)");
  if (!/--text-secondary/.test(r.findings[0]?.token ?? "")) fail("finding should reference the text token");
  else pass("finding identifies the failing text token");
}

// 5b. Intentionally-low-contrast text variants are downgraded to decorative.
{
  const css = `
    :root {
      --text-disabled: #94a3b8;
      --text-placeholder: #cbd5e1;
      --text-hint: #94a3b8;
      --text-inactive: #94a3b8;
    }
  `;
  const r = runColor(css);
  if (r.counts.error + r.counts.warn !== 0) fail(`expected 0 warns for low-contrast-by-design text variants, got ${r.counts.warn}`);
  else pass("--text-disabled/-placeholder/-hint/-inactive treated as decorative (WCAG 1.4.3 inactive-UI exemption)");
}

// 6. Dark-mode tokens are paired against dark surface (not light).
{
  const css = `
    :root {
      --background-primary: #ffffff;
      --text-primary: #162036;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --background-primary: #0f0f0f;
        --text-primary: #fafafa;
      }
    }
  `;
  const r = runColor(css);
  // Light --text-primary on #ffffff: ratio 14.86 (passes). Dark --text-primary
  // on light #ffffff would be 1.04 (fails) — pre-fix bug.
  // With theme-aware pairing, dark token pairs against #0f0f0f → ratio 17.99 (passes).
  if (r.counts.error + r.counts.warn !== 0) {
    fail(`dark-mode --text-primary should pair against dark surface, got ${r.counts.warn} warn(s)`,
         JSON.stringify(r.findings.map(f => ({ tok: f.token, msg: f.message }))));
  } else {
    pass("dark-mode tokens pair against dark surface, not light");
  }
}

// 7. [data-theme="dark"] scope is recognized as dark.
{
  const css = `
    :root { --text-primary: #162036; }
    [data-theme="dark"] {
      --text-primary: #ffffff;
    }
  `;
  const r = runColor(css);
  if (r.counts.error + r.counts.warn !== 0) fail(`[data-theme="dark"] tokens should pair against dark surface, got ${r.counts.warn}`);
  else pass("[data-theme=\"dark\"] scope recognized as dark");
}

// 8. .dark scope is recognized as dark.
{
  const css = `
    :root { --text-primary: #162036; }
    .dark {
      --text-primary: #fafafa;
    }
  `;
  const r = runColor(css);
  if (r.counts.error + r.counts.warn !== 0) fail(`.dark scoped tokens should pair against dark surface, got ${r.counts.warn}`);
  else pass(".dark scope recognized as dark");
}

// 9. Accent tokens (without -subtle/-muted suffix) are still tested.
{
  const css = `
    :root {
      --accent-primary: #94a3b8;
    }
  `;
  const r = runColor(css);
  if (r.counts.error !== 1) fail(`accent token failing AA should error, got ${r.counts.error}`);
  else pass("accent token (used as text/CTA) still tested");
}

// 10. Project-specific surface is detected (not just hardcoded #ffffff).
{
  const css = `
    :root {
      --background-primary: #fafafa;
      --text-primary: #f0f0f0;
    }
  `;
  const r = runColor(css);
  // Text #f0f0f0 against detected surface #fafafa → ratio ~1.05 → fails
  if (r.counts.error !== 1) fail(`detected surface should be used (got ${r.counts.error} error)`);
  else if (!r.findings[0].message.includes("#fafafa")) fail(`finding should mention detected surface #fafafa, got: ${r.findings[0].message}`);
  else pass("project-specific surface detected and used in pairing");
}

// 11. Mandated-accent check still works.
{
  const css = `
    :root {
      --color-primary-500: #2d56d2;
    }
  `;
  const inputs = {
    cssFiles: [],
    markupFiles: [],
    cssContent: css,
    markupContent: "",
    totals: { cssCount: 0, markupCount: 0, cappedAt: null },
  };
  const { aggregate } = await import(resolve(repoRoot, "dist/audit/aggregator.js"));
  const r = aggregate(inputs, { mandatedAccent: "#1F3B90" }).find((x) => x.category === "color");
  if (r.counts.error !== 1) fail(`mandated-accent missing should still error, got ${r.counts.error}`);
  else pass("mandated-accent missing still surfaces as error");
}

// 12. Empty token set still returns clean.
{
  const r = runColor("");
  if (r.severity !== "clean") fail(`empty CSS should be clean, got ${r.severity}`);
  else pass("empty CSS is clean");
}

// 13. Namespace-prefixed tokens classify the same as bare tokens. Tailwind v4
// (`--color-bg-*`, `--color-text-*`), shadcn-style (`--theme-text-*`), and app
// prefixes (`--ds-bg-*`) should not produce false-positive contrast findings.
{
  const css = `
    :root {
      --color-background-50: #ffffff;
      --color-bg-primary: #ffffff;
      --color-surface-elevated: #f5f5f5;
      --color-border-subtle: #e5e7eb;
      --color-text-disabled: #b8b8b8;
      --theme-bg-default: #ffffff;
      --ds-border-divider: #e5e7eb;
    }
  `;
  const r = runColor(css);
  if (r.counts.error + r.counts.warn !== 0) {
    fail(`namespace-prefixed surface/border/disabled tokens should not warn, got ${r.counts.warn}`,
         JSON.stringify(r.findings.map(f => ({ tok: f.token, msg: f.message }))));
  } else {
    pass("namespace prefixes (--color-, --theme-, --ds-) are stripped before classification");
  }
}

// 14. Namespace-prefixed text tokens that genuinely fail AA still fire.
{
  const css = `
    :root {
      --color-text-secondary: #b8b8b8;
    }
  `;
  const r = runColor(css);
  if (r.counts.error !== 1) fail(`namespaced text token failing AA should error, got ${r.counts.error}`);
  else pass("namespace-prefixed text tokens still tested for contrast");
}

// 15. Custom-prefix non-text tokens (line/surface/soft under an arbitrary
// namespace like --dr-*) classify as border/surface via the generic-segment
// retry and are skipped, not false-flagged as failing body text.
{
  const css = `
    :root {
      --dr-line: #e6ebf5;
      --dr-line-strong: #d8dde8;
      --dr-surface: #ffffff;
      --dr-soft: #f7f9fd;
    }
  `;
  const r = runColor(css);
  if (r.counts.error + r.counts.warn !== 0)
    fail(`custom-prefix line/surface/soft tokens should be skipped, got ${r.counts.error}e/${r.counts.warn}w`,
         JSON.stringify(r.findings.map((f) => f.token)));
  else pass("custom-prefix (--dr-line / -surface / -soft) classify as border/surface, not flagged");
}

// 16. The retry must NOT suppress real failures: a custom-prefix TEXT token
// that genuinely fails AA still fires.
{
  const css = `
    :root {
      --dr-text-secondary: #b8b8b8;
    }
  `;
  const r = runColor(css);
  if (r.counts.error !== 1) fail(`custom-prefix failing text token should error, got ${r.counts.error}`);
  else pass("custom-prefix failing text token still flagged (retry does not hide real failures)");
}

// 17. hsl()/hsla() tokens are read. Cal.com writes every token this way; before
// the fix the whole file parsed to zero tokens and reported "clean".
{
  const css = `
    :root {
      --text-muted: hsla(220, 9%, 65%, 1);
      --text-default: hsl(0 0% 20%);
    }
  `;
  const r = runColor(css);
  const flagged = r.findings.filter((f) => f.severity === "error").map((f) => f.token);
  if (flagged.length !== 1 || flagged[0] !== "--text-muted")
    fail(`hsl tokens should be read: expected only --text-muted to fail, got ${JSON.stringify(flagged)}`);
  else pass("hsl()/hsla() tokens are parsed (failing one flagged, passing one clean)");
}

// 18. oklch() tokens are read. Tailwind v4's default palette is oklch.
{
  const css = `
    :root {
      --text-secondary-ok: oklch(87% 0 0);
      --text-primary-ok: oklch(20.5% 0 0);
    }
  `;
  const r = runColor(css);
  const flagged = r.findings.filter((f) => f.severity === "error").map((f) => f.token);
  if (flagged.length !== 1 || flagged[0] !== "--text-secondary-ok")
    fail(`oklch tokens should be read: expected only --text-secondary-ok to fail, got ${JSON.stringify(flagged)}`);
  else pass("oklch() tokens are parsed (light grey flagged, near-black clean)");
}

// 19. Named white/black are read.
{
  const css = `:root { --text-ghosted-named: white; }`;
  const r = runColor(css);
  if (r.counts.error !== 1) fail(`named white text on white page should error, got ${r.counts.error}`);
  else pass("named colors (white/black) are parsed");
}

// 20. Text meant to sit on a coloured fill is checked against that fill, not
// the page: shadcn --primary-foreground on --primary, --brand-text on --brand.
{
  const css = `
    :root {
      --primary: #111827;
      --primary-foreground: #ffffff;
      --cal-brand: #111827;
      --cal-brand-text: #ffffff;
      --on-accent: #ffffff;
      --accent: #1d4ed8;
    }
    .dark {
      --cal-brand: #ffffff;
      --cal-brand-text: #000000;
    }
  `;
  const r = runColor(css);
  const bad = r.findings.filter((f) => f.severity !== "info");
  if (bad.length !== 0)
    fail(`on-fill text paired with its fill should pass, got ${JSON.stringify(bad.map((f) => f.token + " " + f.message))}`);
  else pass("on-fill text (-foreground / -text / on-*) is checked against its own fill, per theme");
}

// 21. On-fill pairing still catches a real failure against the fill.
{
  const css = `
    :root {
      --primary: #60a5fa;
      --primary-foreground: #ffffff;
    }
  `;
  const r = runColor(css);
  const hit = r.findings.find((f) => f.token === "--primary-foreground");
  if (!hit || hit.severity !== "error" || !/--primary\b/.test(hit.message))
    fail(`white on light-blue fill should error and name the fill, got ${JSON.stringify(hit)}`);
  else pass("on-fill text that fails against its fill is still an error, naming the fill");
}

// 22. Inverted text pairs with the inverted background.
{
  const css = `
    :root {
      --cal-bg-inverted: #0a0c0f;
      --cal-text-inverted: #ffffff;
    }
    .dark {
      --cal-bg-inverted: #fafafa;
      --cal-text-inverted: #000000;
    }
  `;
  const r = runColor(css);
  const bad = r.findings.filter((f) => f.severity !== "info");
  if (bad.length !== 0) fail(`inverted text on inverted bg should pass, got ${JSON.stringify(bad.map((f) => f.token))}`);
  else pass("text-inverted is checked against bg-inverted");
}

// 23. On-fill text whose fill can't be found is not a build-failing error:
// comparing it to the page is a guess.
{
  const css = `:root { --primary-foreground: #ffffff; }`;
  const r = runColor(css);
  if (r.counts.error !== 0 || r.counts.info !== 1)
    fail(`orphan on-fill text should be info only, got ${r.counts.error}e/${r.counts.info}i`);
  else pass("on-fill text with no matching fill is reported as info, not an error");
}

// 24. Cal.com dark mode: dark-red emphasis text made for the light-red emphasis
// background. Fails on the page, passes on its named background: info only.
{
  const css = `
    .dark {
      --cal-bg-semantic-error-emphasis: #f87171;
      --cal-text-semantic-error-emphasis: #750a0a;
    }
  `;
  const r = runColor(css);
  const f = r.findings.find((x) => x.token === "--cal-text-semantic-error-emphasis");
  if (r.counts.error !== 0 || !f || f.severity !== "info")
    fail(`text passing on its mirrored bg should be info, got ${JSON.stringify(r.findings)}`);
  else pass("text that passes on its name-matched background is info, not an error");
}

// 25. Mirrored background does not rescue a token that fails on it too.
{
  const css = `
    :root {
      --bg-muted: #f3f4f6;
      --text-muted: #9ca3b0;
    }
  `;
  const r = runColor(css);
  if (r.counts.error !== 1) fail(`muted text failing on page and on bg-muted should error, got ${r.counts.error}`);
  else pass("text failing on both page and its matched background is still an error");
}

// 26. `--x-text` next to a status colour is "the text version of x", not text
// on x. dwc's own site: --dr-clean-text is small-text green for the page.
{
  const css = `
    :root {
      --dr-clean: #4f9634;
      --dr-clean-text: #3f7d29;
    }
  `;
  const r = runColor(css);
  if (r.findings.length !== 0)
    fail(`--dr-clean-text should be checked on the page (passes), got ${JSON.stringify(r.findings)}`);
  else pass("-text after a non-brand colour is a text variant, checked against the page");
}

// 27. shadcn v4: a colour with a -foreground partner is a fill, not text.
{
  const css = `
    :root {
      --accent: oklch(0.97 0 0);
      --accent-foreground: oklch(0.205 0 0);
      --sidebar-accent: oklch(0.97 0 0);
      --sidebar-accent-foreground: oklch(0.205 0 0);
    }
    .dark {
      --sidebar-primary: oklch(0.488 0.243 264.376);
      --sidebar-primary-foreground: oklch(0.985 0 0);
    }
  `;
  const r = runColor(css);
  if (r.counts.error !== 0)
    fail(`fills with a -foreground partner should be skipped, got ${JSON.stringify(r.findings.map((f) => f.token))}`);
  else pass("colours with a -foreground partner are treated as fills (shadcn accent, sidebar-primary)");
}

// 28. ...unless the markup really uses that fill as text colour.
{
  const css = `
    :root {
      --primary: #93c5fd;
      --primary-foreground: #111111;
    }
  `;
  const inputs = {
    cssFiles: [], markupFiles: [], cssContent: css,
    markupContent: '<a className="text-primary">Docs</a>',
    totals: { cssCount: 0, markupCount: 0, cappedAt: null },
  };
  const r = aggregate(inputs).find((x) => x.category === "color");
  if (!r.findings.some((f) => f.token === "--primary" && f.severity === "error"))
    fail(`--primary used as text-primary should still be contrast-checked, got ${JSON.stringify(r.findings)}`);
  else pass("a fill used as text (text-primary) is still checked as text");
}

// 29. Nothing readable is "not checked", never clean.
{
  const r = runColor(`:root { --bg-default: color-mix(in srgb, red, blue); }`);
  if (!r.notChecked || r.gist !== "not checked") fail(`unreadable-only CSS should be not checked, got ${JSON.stringify(r)}`);
  else pass("CSS with no readable colours is marked not checked, with a reason");
  const e = runColor(``);
  if (!e.notChecked) fail("empty CSS should be not checked");
  else pass("no CSS at all is not checked");
}

// 30. Bare channels: Dub's Tailwind v3 RGB triplets and shadcn v3 hsl.
{
  const css = `
    :root {
      --content-muted: 163 163 163;
      --foreground: 222.2 84% 4.9%;
      --gap-scale: 1 2 3;
    }
  `;
  const r = runColor(css);
  if (r.notChecked || !r.findings.some((f) => f.token === "--content-muted" && f.severity === "error"))
    fail(`bare channels should be read, got ${JSON.stringify(r)}`);
  else pass("bare rgb and hsl channel values are read; light grey text flagged");
}

// 31. Aliases are checked under the semantic name, merged with their target.
{
  const css = `
    :root { --gray-400: #a3a3a3; --text-subtle: var(--gray-400); --color-text-subtle: var(--text-subtle); }
  `;
  const r = runColor(css);
  const errs = r.findings.filter((f) => f.severity === "error");
  if (errs.length !== 1 || !/--text-subtle/.test(errs[0].token))
    fail(`alias chain should give one error naming the text token, got ${JSON.stringify(r.findings)}`);
  else pass("var() alias chains resolve, and alias + target merge into one finding");
}

// 32. .dark nested in @layer keeps its theme (shadcn v3 layout).
{
  const css = `
    @layer base {
      :root { --background: 0 0% 100%; --foreground: 222.2 84% 4.9%; }
      .dark { --background: 222.2 84% 4.9%; --foreground: 210 40% 98%; }
    }
  `;
  const r = runColor(css);
  if (r.counts.error !== 0) fail(`nested .dark should pair with the dark background, got ${JSON.stringify(r.findings)}`);
  else pass(".dark inside @layer base keeps its dark theme");
}

// 33. Values written as colours that can't be evaluated are reported.
{
  const css = `:root { --text-main: #111111; --brand-mix: color-mix(in oklab, #000 20%, #fff); --font-text: Inter, sans-serif; }`;
  const r = runColor(css);
  const note = r.findings.find((f) => f.token === "unread colours");
  if (!note || !/1 colour value/.test(note.message)) fail(`color-mix should be reported as unread (and only it), got ${JSON.stringify(r.findings)}`);
  else pass("unreadable colour values are counted and reported; font names are not");
}

// 34. Cal.com: a neutral-named alias takes its target's role (--color-default
// points at a background), and var(--runtime, white) is unread, not "white".
{
  const r = runColor(`:root{--cal-bg:#ffffff;--cal-text:#111111;--color-default:var(--cal-bg);--text-color-brand:var(--cal-brand-text,white);}`);
  if (r.counts.error !== 0 || !r.findings.some((f) => /unread/.test(f.token ?? "")))
    fail("alias to a background, or to an undeclared runtime colour, should not error", JSON.stringify(r.findings.map((f) => f.message)));
  else pass("aliases take their target's role; an undeclared target is unread, not its fallback");
}

// 35. Excalidraw-style SCSS: `.theme--dark` is dark mode, `--button-bg` is a
// surface, a component's own colours aren't page text, and the page surface
// isn't taken from a component rule.
{
  const css = `.app { --color-surface-lowest: #ffffff; --button-bg: #f1f0ff; --popup-text-inverted-color: #ffffff; --gray-50: #999999; }
.app.theme--dark { --color-surface-lowest: #121212; --button-bg: #2e2d39; }
.app .Help { --background: #363541; }
.app .Btn--danger { --text-color: #aaaaaa; color: var(--text-color); }
.app .Btn--ghost { --text-color: var(--gray-50); }`;
  const r = runColor(css);
  if (r.counts.error !== 0) fail("component and suffix-role tokens should not error", JSON.stringify(r.findings.map((f) => f.message)));
  else if (!r.findings.some((f) => /component rule/.test(f.message))) fail("component-scoped text should get a note", JSON.stringify(r.findings));
  else pass("theme--dark, suffix roles, inverted -color, and component-scoped colours");
  // A theme-level text colour that fails still errors.
  const bad = runColor(`.app { --text-muted: #cccccc; } .app.theme--dark { --text-muted: #333333; }`);
  if (bad.counts.error !== 2) fail(`theme-level failures should still error (got ${bad.counts.error})`, JSON.stringify(bad.findings.map((f) => f.message)));
  else pass("theme-level failures in both modes still error");
}

// 36. shadcn: one theme's text pairs with its own theme's fill; a :root alias
// doesn't override what .dark sets itself; Tailwind's --color- copies merge;
// see-through colours and chart fills aren't judged as text; @variant dark.
{
  const css = `.theme-zinc { --primary: #18181b; --primary-foreground: #fafafa; }
.theme-violet { --primary: #6d28d9; --primary-foreground: #f9fafb; }
:root { --background: #ffffff; --foreground: #0a0a0a; --surface: #f8f8f8; --surface-foreground: var(--foreground); --code: var(--surface); --code-foreground: var(--surface-foreground); --chart-1: #d4d4d4; --secondary: #f4f4f5; --secondary-foreground: #18181b; }
.dark { --background: #0a0a0a; --foreground: #fafafa; --surface: #161616; --surface-foreground: #a1a1a1; --code: var(--surface); --code-foreground: var(--surface-foreground); }
.theme-sketch { --secondary: #ffffff; --secondary-foreground: #4f46e5; @variant dark { --secondary: oklch(1 0 0 / 0.2); --secondary-foreground: oklch(1 0 0); } }
@theme inline { --color-primary: var(--primary); --color-primary-foreground: var(--primary-foreground); }
.x { color: var(--chart-1); }`;
  const r = runColor(css);
  if (r.counts.error !== 0) fail("shadcn themes should produce no errors", JSON.stringify(r.findings.filter((f) => f.severity === "error").map((f) => [f.token, f.message])));
  else pass("per-theme fills, dark overrides of aliases, --color- merge, alpha, chart, @variant dark");
  const one = runColor(`:root { --primary: #5ea500; --primary-foreground: #f7fee7; } @theme inline { --color-primary: var(--primary); --color-primary-foreground: var(--primary-foreground); }`);
  if (one.counts.error !== 1) fail(`a real failure should be reported once, not per Tailwind copy (got ${one.counts.error})`);
  else pass("a real on-fill failure is reported once, naming both copies");
}

if (failed > 0) {
  process.stderr.write(`\n${failed} test(s) failed\n`);
  process.exit(1);
}
process.stdout.write(`\nall color-roles tests passed\n`);
