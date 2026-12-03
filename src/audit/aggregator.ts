// Audit aggregator. Calls each category's pure audit helpers on the walked
// project inputs, rolls findings up into CategoryResult objects that the
// dashboard + markdown report both render from.

import type { WalkedInputs } from "./walker.js";
import { locateMarkupFindings, locateTokenFindings } from "./locate.js";
import { parseColorTokens, contrastRatio, classifyContrast } from "../tools/color.js";
import { stripCssComments } from "../tools/css-utils.js";
import {
  parseTypeTokensFromCss,
  auditSizeTokens,
  auditLineHeightTokens,
  auditWeightTokens,
} from "../tools/typography.js";
import { parseSpacingTokensFromCss, auditSpacingTokens } from "../tools/spacing.js";
import { checkMandatedFamily } from "../tools/typography.js";
import { runA11yAudit } from "../tools/accessibility.js";
import { runFormAudit } from "../tools/form.js";
import { runNavAudit, runNavAuditBySource } from "../tools/navigation.js";
import { runMotionAudit } from "../tools/motion.js";
import { runContentAudit } from "../tools/content.js";

export type Category =
  | "color"
  | "typography"
  | "spacing"
  | "accessibility"
  | "form"
  | "navigation"
  | "motion"
  | "copy";

export type Severity = "clean" | "info" | "warn" | "error";

export interface GenericFinding {
  severity: Exclude<Severity, "clean">;
  message: string;
  token?: string;
  element?: string;
  // Where it lives. Absent when a finding is about the whole project.
  files?: string[];
  // Set when it's one element in one file.
  line?: number;
}

export interface CategoryResult {
  category: Category;
  severity: Severity;
  findings: GenericFinding[];
  gist: string;
  counts: { error: number; warn: number; info: number };
  // Set when the category had nothing it could read, so "no findings" means
  // "not checked", never "clean". The reason says what was missing.
  notChecked?: string;
}

const CATEGORY_ORDER: Category[] = [
  "color",
  "typography",
  "spacing",
  "accessibility",
  "form",
  "navigation",
  "motion",
  "copy",
];

export const CATEGORY_LABELS: Record<Category, string> = {
  color: "Color",
  typography: "Typography",
  spacing: "Spacing",
  accessibility: "Accessibility",
  form: "Forms",
  navigation: "Navigation",
  motion: "Motion",
  copy: "Copy",
};

// Each specialist's finding type has slightly different fields; normalize into
// GenericFinding so the downstream renderers don't care which category they're
// looking at.
function escalate(a: Severity, b: Severity): Severity {
  const order: Severity[] = ["clean", "info", "warn", "error"];
  return order[Math.max(order.indexOf(a), order.indexOf(b))];
}

function counts(findings: GenericFinding[]): { error: number; warn: number; info: number } {
  return {
    error: findings.filter((f) => f.severity === "error").length,
    warn: findings.filter((f) => f.severity === "warn").length,
    info: findings.filter((f) => f.severity === "info").length,
  };
}

function worstSeverity(findings: GenericFinding[]): Severity {
  if (findings.length === 0) return "clean";
  if (findings.some((f) => f.severity === "error")) return "error";
  if (findings.some((f) => f.severity === "warn")) return "warn";
  return "info";
}

function truncateGist(s: string, max = 55): string {
  if (s.length <= max) return s;
  return s.slice(0, max - 1).trimEnd() + "…";
}

// --- Category builders ----------------------------------------------------

export interface AggregateOptions {
  mandatedAccent?: string;
  mandatedFontFamily?: string;
  baseUnitPx?: number;
}

// Classifies a CSS custom-property name into a semantic role so the contrast
// audit can skip non-text tokens (background/border/divider/etc.) instead of
// noisily flagging every surface token as "fails AA against itself". Order
// matters — check the more-specific compound patterns (e.g. `--accent-subtle`
// is a surface, not an accent) before the generic prefixes.
type TokenRole = "text" | "accent" | "surface" | "border" | "decorative" | "unknown";

// Match a normalized token name against the role patterns. Order matters —
// check the more-specific compound patterns (e.g. `--accent-subtle` is a
// surface, not an accent) before the generic prefixes.
function matchTokenRole(n: string): TokenRole {
  if (/^--(accent|primary|brand)-(subtle|muted|soft|tint|background|bg|surface|fill)\b/.test(n)) return "surface";
  // Intentionally-low-contrast text variants — WCAG SC 1.4.3 exempts inactive
  // UI components, and placeholder/hint text is meant to recede so it doesn't
  // compete with typed input. Treat as decorative so the body-text 4.5:1 check
  // doesn't fire on tokens whose visual semantic is "muted on purpose".
  if (/^--(text|foreground|fg|content|caption)-(disabled|placeholder|hint|inactive|ghost|faint|dim)\b/.test(n)) return "decorative";
  if (/^--(text|foreground|fg|on-|content|caption|placeholder|label-text)\b/.test(n)) return "text";
  if (/^--(background|bg|surface|elevated|overlay|backdrop|panel|sheet|tint|fill|soft|canvas|sunken)\b/.test(n)) return "surface";
  if (/^--(border|divider|outline|ring|stroke|hairline|separator|rule|line|keyline)\b/.test(n)) return "border";
  // `--chart-*`: data-viz fills, held to 3:1 as graphics, not 4.5:1 as text.
  if (/^--(success|warning|error|danger|info|focus|state|status|muted|disabled|highlight|shadow|caret|selection|chart)\b/.test(n)) return "decorative";
  if (/^--(accent|primary|brand|action|cta|link|interactive|button)\b/.test(n)) return "accent";
  return "unknown";
}

function classifyTokenRole(name: string): TokenRole {
  // Strip a single leading namespace segment so namespaced systems classify
  // correctly: Tailwind v4 (`--color-bg-*`, `--color-text-*`), shadcn-style
  // (`--theme-text-*`), or app prefixes (`--ds-bg-*`, `--ui-border-*`).
  const lower = name.toLowerCase();
  const stripped = lower.replace(/^--(?:color|theme|ds|ui|app|brand-tokens)-/, "--");
  // Component systems put the role last (`--button-bg`, `--popup-bg-color`,
  // `--input-border`, `--scrollbar-thumb`). That beats a leading `--button-`.
  if (/-(bg|background|surface|fill|backdrop)(-colou?r)?$/.test(lower)) return "surface";
  if (/-(border|outline|ring|divider|stroke|separator)(-colou?r)?$/.test(lower)) return "border";
  if (/-(shadow|thumb|track|glow)(-colou?r)?$/.test(lower)) return "decorative";
  const role = matchTokenRole(stripped);
  if (role !== "unknown") return role;
  // Still unknown: retry after stripping ONE generic leading segment, so
  // arbitrary custom prefixes classify too (`--dr-line`, `--x-surface`,
  // `--brand2-soft`). This only ever turns an unknown — which was already
  // being contrast-tested as if it were text — into a recognized role, so it
  // can reduce false positives but never introduce one.
  const reStripped = stripped.replace(/^--[a-z0-9]+-/, "--");
  if (reStripped !== stripped) {
    const again = matchTokenRole(reStripped);
    if (again !== "unknown") return again;
  }
  return "unknown";
}

// Names ending in a palette step: a number, light/dark grades, white/black.
const PALETTE_STEP_RE = /-(\d{1,3}|(light|dark)(er|est)?(-(light|dark)(er|est)?)?|white|black)$/i;

// A token declared inside one component's rule (`.app .menu { --x: ... }`)
// sits on that component's background, which source can't tell us. Theme-level
// scopes are :root/html/body, one root class, and dark-mode markers.
function isComponentScope(scope?: string): boolean {
  if (!scope) return false;
  const s = scope
    .replace(/@[\w-]+(?:\s*\([^)]*\))*(?:\s+(?![.#[&:])[^\s,.#[&:]+)*/g, " ")
    .replace(/\[data-[\w-]+=["']?[\w-]+["']?\]/g, " ");
  const parts = s
    .split(/[\s>,~+]+/)
    .filter(Boolean)
    .filter((p) => !/^(:root|html|body|&)$/i.test(p) && !isDarkScope(p) && !isDarkScope(` ${p}`))
    .map((p) => p.replace(/^&/, ""))
    .filter((p) => p && !/^[.:]?(root|light|theme[\w-]*)$/i.test(p.replace(/^\./, "")));
  return new Set(parts).size >= 2;
}

// Detects tokens declared inside a dark-mode scope so we pair them against a
// dark surface, not the light-mode default. Covers the three common patterns:
// `@media (prefers-color-scheme: dark)`, `[data-theme="dark"]`, and `.dark`.
function isDarkScope(scope?: string): boolean {
  if (!scope) return false;
  const s = scope.toLowerCase();
  return (
    /@(?:custom-)?variant\s+dark\b|prefers-color-scheme:\s*dark|\bdata-theme=["']?dark["']?\]|(^|\s|>)\.dark(\s|$|>|\.)|\b(html|body)\.dark\b/.test(s) ||
    // `.theme--dark`, `.dark-theme`, `.theme-dark`, `[data-mode="dark"]`: a
    // class or attribute whose dash-separated words include "dark".
    /\.(?:\w+[-_]+)*dark(?!\w)|\[data-[\w-]+=["']?dark["']?\]/.test(s)
  );
}

// Picks a project-specific surface for contrast pairing. Looks for a
// `--background-*` or `--surface-*` token in the matching theme; falls back to
// pure white / pure black when the design system doesn't declare one.
function detectSurface(tokens: Array<{ name: string; hex: string; scope?: string }>, dark: boolean): string {
  const wantDark = dark;
  // The page surface is declared at the top (:root, .dark, the app's root
  // class), not in a component's hover rule: take the least nested match.
  const depth = (scope?: string) => (scope ?? "").split(/[\s>]+/).filter(Boolean).length;
  const candidate = tokens
    .filter((t) => {
      if (isDarkScope(t.scope) !== wantDark || isComponentScope(t.scope)) return false;
      const name = t.name.replace(/^--(?:color|theme|ds|ui|app)-/i, "--");
      return /^--(background|bg|surface)(-(primary|default|base|main|page|app|0|50|elevated))?$/i.test(name);
    })
    .sort((a, b) => depth(a.scope) - depth(b.scope))[0];
  return candidate?.hex ?? (wantDark ? "#121212" : "#ffffff");
}

// A name in any language outside the role patterns says nothing about what a
// token does, but its usage does. Reads Tailwind utilities (`text-papel`,
// `bg-[var(--papel)]`, `bg-(--papel)`) and CSS declarations on `var(--papel)`.
function tokenUsage(name: string, css: string, markup: string): { text: boolean; nonText: boolean } {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const v = esc(name);
  // `--color-x` and, with shadcn's `@theme inline` mapping, bare `--x` both
  // surface as the `x` utility (`text-x`, `bg-x`).
  const suffix = esc(name.toLowerCase().startsWith("--color-") ? name.slice("--color-".length) : name.slice(2));
  const utility = (prefixes: string) => {
    const forms = [`\\[var\\(${v}\\)\\]`, `\\(${v}\\)`];
    if (suffix) forms.push(suffix);
    return new RegExp(`(?<![\\w-])(?:${prefixes})-(?:${forms.join("|")})(?![\\w-])`);
  };
  const declared = (props: string) => new RegExp(`(?<![\\w-])(?:${props})\\s*:[^;}]*var\\(\\s*${v}\\s*[,)]`, "i");
  const classes = `${css}\n${markup}`;
  return {
    text: utility("text").test(classes) || declared("color").test(css),
    nonText:
      utility("bg|border(?:-[trblxyse])?|ring|divide|outline|fill|stroke|shadow|from|via|to|accent|caret|decoration").test(classes) ||
      declared("background(?:-color)?|border(?:-[a-z-]+)?|outline(?:-color)?|box-shadow|fill|stroke").test(css),
  };
}

// Text that sits on a coloured fill rather than the page: shadcn
// `--primary-foreground` on `--primary`, `--brand-text` on `--brand`,
// `--on-accent` on `--accent`, `--text-inverted` on `--bg-inverted`. Returns
// the fill names to look for, or null when the name doesn't say "on a fill".
function onFillCandidates(name: string): string[] | null {
  const lower = name.toLowerCase();
  const out: string[] = [];
  const suffix = lower.match(/^(--.+)-(foreground|fg|text|contrast)$/);
  // `--color-text`, `--theme-fg`: plain text tokens, not text on a fill.
  if (suffix && !/^--(?:color|theme|ds|ui|app)$/.test(suffix[1])) {
    // `-text` is ambiguous: `--brand-text` is text on the brand fill, but
    // `--clean-text` is the small-text version of a status green, used on the
    // page. Only a brand/primary/accent base reads as a fill.
    if (suffix[2] !== "text" || classifyTokenRole(suffix[1]) === "accent") out.push(suffix[1]);
  }
  const on = lower.match(/^--((?:[a-z0-9]+-)*?)on-(.+)$/);
  if (on) out.push(`--${on[1]}${on[2]}`);
  const inv = /(^--|-)(text|fg|foreground|content)-(invert(?:ed|se))(?:-colou?r)?$/;
  if (inv.test(lower)) {
    out.push(lower.replace(inv, "$1bg-$3"), lower.replace(inv, "$1background-$3"));
  }
  return out.length > 0 ? out : null;
}

// `--cal-text-semantic-error-emphasis` → `--cal-bg-semantic-error-emphasis`.
// Needs something after the text segment, so plain `--text` never mirrors.
function mirroredBackgrounds(name: string): string[] {
  const lower = name.toLowerCase();
  const re = /(^--|-)(text|fg|foreground)-(?=.)/;
  if (!re.test(lower)) return [];
  return [lower.replace(re, "$1bg-"), lower.replace(re, "$1background-")];
}

// Same theme only: a dark-mode label is checked against the dark-mode fill.
// Later declarations win, as they do in CSS.
function findFill(
  tokens: Array<{ name: string; hex: string; scope?: string }>,
  names: string[],
  dark: boolean,
  scope?: string,
): { name: string; hex: string } | null {
  // Same scope first: `.theme-zinc --primary-foreground` goes with
  // `.theme-zinc --primary`, not with whichever theme was declared last.
  for (const n of names) {
    const hit = tokens.find((t) => t.name.toLowerCase() === n && (t.scope ?? "") === (scope ?? ""));
    if (hit) return { name: hit.name, hex: hit.hex };
  }
  for (const n of names) {
    let hit: { name: string; hex: string } | null = null;
    for (const t of tokens) {
      if (t.name.toLowerCase() === n && isDarkScope(t.scope) === dark) hit = { name: t.name, hex: t.hex };
    }
    if (hit) return hit;
  }
  return null;
}

function buildColorResult(rawCss: string, opts: AggregateOptions, markup = ""): CategoryResult {
  const css = stripCssComments(rawCss);
  const { tokens, unread } = parseColorTokens(css);
  const unreadExample = unread[0] ? ` (e.g. ${unread[0].name}: ${unread[0].raw})` : "";
  if (tokens.length === 0) {
    return {
      category: "color",
      severity: "clean",
      findings: [],
      gist: "not checked",
      counts: { error: 0, warn: 0, info: 0 },
      notChecked:
        unread.length > 0
          ? `${unread.length} colour value${unread.length === 1 ? "" : "s"} in a format dwic can't read${unreadExample}`
          : "no colour tokens found in the scanned CSS",
    };
  }
  // One finding per colour problem: an alias (`--color-muted: var(--muted)`),
  // the token it points at, and the same token declared in two files all
  // describe one pairing. Keep the most severe, list every name.
  const findings: GenericFinding[] = [];
  const byKey = new Map<string, GenericFinding>();
  const rank = { info: 0, warn: 1, error: 2 } as const;
  const add = (t: { name: string; aliasOf?: string; hex: string }, against: string, f: GenericFinding) => {
    // Tailwind v4's `@theme inline` re-declares every token as `--color-x:
    // var(--x)`, so the same failure arrives once per name; key on the base.
    const base = (n: string) => n.replace(/--color-/g, "--");
    const key = `${base(t.aliasOf ?? t.name)}|${t.hex}|${base(against)}`;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, f);
      findings.push(f);
      return;
    }
    const names = new Set([...(prev.token ?? "").split(" / "), t.name].filter(Boolean));
    if (rank[f.severity] > rank[prev.severity]) {
      prev.severity = f.severity;
      prev.message = f.message;
    }
    prev.token = [...names].join(" / ");
  };
  const lightSurface = detectSurface(tokens, false);
  const darkSurface = detectSurface(tokens, true);
  // A colour that some other token is "text on" is a fill: shadcn's --accent
  // is a hover background because --accent-foreground exists.
  const fills = new Set<string>();
  for (const t of tokens) for (const n of onFillCandidates(t.name) ?? []) fills.add(n);
  let aaFailCount = 0;
  let skippedRole = 0;
  for (const t of tokens) {
    // An alias whose own name says nothing (`--color-default: var(--cal-bg)`)
    // takes the role of the colour it points at. One whose name does say
    // (`--text-subtle: var(--gray-400)`) keeps its own.
    const ownRole = classifyTokenRole(t.name);
    const role = ownRole === "unknown" && t.aliasOf ? classifyTokenRole(t.aliasOf) : ownRole;
    const names = t.aliasOf ? [t.name, t.aliasOf] : [t.name];
    // Surfaces, borders, and decorative tokens aren't body text — skip the
    // 4.5:1 check that would flag every background-*, border-*, ring-* token.
    if (role === "surface" || role === "border" || role === "decorative") {
      skippedRole++;
      continue;
    }
    const usedAsText = () => names.some((n) => tokenUsage(n, css, markup).text);
    // A fill is still checked if the markup uses it as text (`text-primary`).
    if (names.some((n) => fills.has(n.toLowerCase())) && !usedAsText()) {
      skippedRole++;
      continue;
    }
    // Accent-named colours (`--button-gray-1`) are text only if something
    // uses them as text: one used only for backgrounds and borders is a fill.
    const usage =
      role === "unknown" || role === "accent"
        ? names.map((n) => tokenUsage(n, css, markup)).reduce((a, b) => ({ text: a.text || b.text, nonText: a.nonText || b.nonText }))
        : null;
    if (usage?.nonText && !usage.text) {
      skippedRole++;
      continue;
    }
    // Text + accent + unknown get tested against the surface that matches
    // their scope. Pairing a dark-mode --text-primary against #ffffff is the
    // class of false positive this whole helper exists to prevent.
    const dark = isDarkScope(t.scope);
    // A theme block that declares its own page background (`.theme-rose {
    // --background: ... }`) is checked against that, not the default theme's.
    const ownSurface = t.scope
      ? tokens.find(
          (s) =>
            (s.scope ?? "") === t.scope &&
            /^--(?:color-)?(background|bg|surface)(-(default|base|main|page|app))?$/i.test(s.name),
        )
      : undefined;
    let surface = ownSurface?.hex ?? (dark ? darkSurface : lightSurface);
    let surfaceLabel = surface;
    // Text made for a coloured fill (button labels) is checked against that
    // fill, never the page: white-on-brand is fine, white-on-page is not.
    const fillNames = onFillCandidates(t.name) ?? (t.aliasOf ? onFillCandidates(t.aliasOf) : null);
    if (fillNames) {
      const fill = findFill(tokens, fillNames, dark, t.scope);
      if (!fill) {
        // The fill isn't in the scanned CSS, so any ratio would be a guess.
        if (!classifyContrast(contrastRatio(t.hex, surface)).aaLarge) {
          add(t, fillNames[0], {
            severity: "info",
            token: t.name,
            message: `${t.hex} is text for a coloured fill (${fillNames[0]}), which wasn't found in the scanned CSS. Check its contrast against that fill.`,
          });
        }
        continue;
      }
      surface = fill.hex;
      surfaceLabel = `${fill.name} (${fill.hex})`;
    }
    const ratio = contrastRatio(t.hex, surface);
    const c = classifyContrast(ratio);
    if (!c.aaBody && !c.aaLarge) {
      // Unknown role and no usage found: it may be text in a file type we don't
      // scan, so say so, but don't fail a build on a guess.
      if (role === "unknown" && usage && !usage.text) {
        add(t, surfaceLabel, {
          severity: "info",
          token: t.name,
          message: `${t.hex} on ${surfaceLabel} would fail WCAG AA (ratio ${ratio.toFixed(2)}) if used as text, but no use of this token was found in the scanned files. Check it if it colors text.`,
        });
        continue;
      }
      // `--text-semantic-error-emphasis` next to `--bg-semantic-error-emphasis`:
      // the name says which background it was made for. If it fails on the
      // page but passes on that background, the page is probably the wrong
      // pairing; say so without failing the build. Fails on both: still an error.
      if (!fillNames) {
        const mirror = findFill(tokens, names.flatMap((n) => mirroredBackgrounds(n)), dark, t.scope);
        if (mirror && classifyContrast(contrastRatio(t.hex, mirror.hex)).aaLarge) {
          add(t, surfaceLabel, {
            severity: "info",
            token: t.name,
            message: `${t.hex} on ${surfaceLabel} fails WCAG AA (ratio ${ratio.toFixed(2)}) but passes on ${mirror.name} (${mirror.hex}), which its name pairs it with. Check it is never used directly on the page.`,
          });
          continue;
        }
      }
      // A palette swatch (`--color-gray-10`, `--primary-light`, `--icon-white`)
      // names a colour, not a job: whether it fails depends on the background
      // where each rule uses it, which the token can't tell us.
      // An accent's numbered step (`--accent-500`) is often the brand text
      // colour itself, so only its named tints and shades count here.
      const swatch =
        role === "unknown"
          ? PALETTE_STEP_RE.test(t.name)
          : role === "accent" && /-(light|dark)(er|est)?(-(light|dark)(er|est)?)?$/i.test(t.name);
      if (swatch && !fillNames) {
        add(t, surfaceLabel, {
          severity: "info",
          token: t.name,
          message: `${t.hex} is a palette colour that's used as text somewhere and would fail WCAG AA on the page background (ratio ${ratio.toFixed(2)}). Check the places it colours text.`,
        });
        continue;
      }
      if (isComponentScope(t.scope) && !fillNames) {
        add(t, surfaceLabel, {
          severity: "info",
          token: t.name,
          message: `${t.hex} would fail WCAG AA on the page background (ratio ${ratio.toFixed(2)}), but it's declared inside a component rule (${t.scope!.replace(/\s+/g, " ").slice(0, 60)}) whose background dwic can't see. Check it in place.`,
        });
        continue;
      }
      add(t, surfaceLabel, {
        // WCAG AA contrast failures are build-blocking errors, not warnings:
        // under the EU Accessibility Act (in force since June 2025) they are
        // compliance failures, and dwic exits non-zero so they fail CI.
        severity: "error",
        token: t.name,
        message: `${t.hex} on ${surfaceLabel} fails WCAG AA (ratio ${ratio.toFixed(2)}; AA large 3, AA body 4.5).`,
      });
    }
  }

  aaFailCount = findings.filter((f) => f.severity === "error").length;
  if (unread.length > 0) {
    findings.push({
      severity: "info",
      token: "unread colours",
      message: `${unread.length} colour value${unread.length === 1 ? "" : "s"} couldn't be read, so ${unread.length === 1 ? "it was" : "they were"} not checked${unreadExample}.`,
    });
  }

  // Mandated-accent check.
  if (opts.mandatedAccent) {
    const hit = tokens.find((t) => t.hex.toLowerCase() === opts.mandatedAccent!.toLowerCase());
    if (!hit) {
      findings.push({
        severity: "error",
        token: "mandated accent",
        message: `Brand-mandated accent ${opts.mandatedAccent} is not present in any --color-* token. Drift risk — verify the primary ramp is pinned.`,
      });
    }
  }

  const gistParts: string[] = [];
  if (aaFailCount > 0) gistParts.push(`${aaFailCount} AA fail${aaFailCount === 1 ? "" : "s"}`);
  if (opts.mandatedAccent) {
    const hit = tokens.find((t) => t.hex.toLowerCase() === opts.mandatedAccent!.toLowerCase());
    if (!hit) gistParts.push(`mandated ${opts.mandatedAccent} missing`);
  }
  if (gistParts.length === 0) gistParts.push(`${tokens.length} tokens, no failures`);

  return {
    category: "color",
    severity: worstSeverity(findings),
    findings,
    gist: truncateGist(gistParts.join(" · ")),
    counts: counts(findings),
  };
}

function buildTypographyResult(css: string, opts: AggregateOptions): CategoryResult {
  const tokens = parseTypeTokensFromCss(css);
  if (tokens.length === 0) {
    return {
      category: "typography",
      severity: "clean",
      findings: [],
      gist: "not checked",
      notChecked: "no type tokens (font sizes, line heights, weights) found in the scanned CSS",
      counts: { error: 0, warn: 0, info: 0 },
    };
  }
  const sizes = tokens.filter((t) => t.kind === "size");
  const lh = tokens.filter((t) => t.kind === "lineHeight");
  const weights = tokens.filter((t) => t.kind === "weight");
  const families = tokens.filter((t) => t.kind === "family");
  const raw = [
    ...auditSizeTokens(sizes),
    ...auditLineHeightTokens(lh),
    ...auditWeightTokens(weights),
  ];
  const findings: GenericFinding[] = raw.map((f) => ({
    severity: f.severity,
    token: f.token,
    message: f.message,
  }));

  if (opts.mandatedFontFamily) {
    const check = checkMandatedFamily(families, css, opts.mandatedFontFamily);
    if (check.status === "missing") {
      findings.push({
        severity: "error",
        token: "mandated font",
        message: check.detail,
      });
    }
  }
  const sev = worstSeverity(findings);
  const gist =
    findings.length > 0
      ? truncateGist(
          `${sizes.length} size · ${lh.length} lh · ${weights.length} weight; ${findings.length} finding${findings.length === 1 ? "" : "s"}`,
        )
      : truncateGist(`${sizes.length} size · ${lh.length} lh · ${weights.length} weight, clean`);
  return { category: "typography", severity: sev, findings, gist, counts: counts(findings) };
}

function buildSpacingResult(css: string, opts: AggregateOptions): CategoryResult {
  const tokens = parseSpacingTokensFromCss(css);
  if (tokens.length === 0) {
    return {
      category: "spacing",
      severity: "clean",
      findings: [],
      gist: "not checked",
      notChecked: "no spacing tokens found in the scanned CSS",
      counts: { error: 0, warn: 0, info: 0 },
    };
  }
  const raw = auditSpacingTokens(tokens, opts.baseUnitPx);
  const findings: GenericFinding[] = raw.map((f) => ({
    severity: f.severity,
    token: f.token,
    message: f.message,
  }));
  const offGrid = findings.filter((f) => /not a clean multiple/.test(f.message));
  const gist =
    offGrid.length > 0
      ? truncateGist(`${tokens.length} steps; ${offGrid.length} off-grid`)
      : truncateGist(`${tokens.length} steps, clean`);
  return { category: "spacing", severity: worstSeverity(findings), findings, gist, counts: counts(findings) };
}

function buildA11yResult(markup: string, sources?: WalkedInputs["markupSources"]): CategoryResult {
  if (!markup.trim()) {
    return {
      category: "accessibility",
      severity: "clean",
      findings: [],
      gist: "not checked",
      notChecked: "no HTML, JSX or TSX files found",
      counts: { error: 0, warn: 0, info: 0 },
    };
  }
  const raw = runA11yAudit(markup, sources);
  const findings: GenericFinding[] = raw.map((f) => ({
    severity: f.severity,
    element: f.element,
    message: f.message,
  }));
  const c = counts(findings);
  const gist =
    findings.length > 0
      ? truncateGist(`${c.error} error${c.error === 1 ? "" : "s"} · ${c.warn} warn${c.warn === 1 ? "" : "s"}`)
      : "clean";
  return { category: "accessibility", severity: worstSeverity(findings), findings, gist, counts: c };
}

function buildFormResult(markup: string, sources?: WalkedInputs["markupSources"]): CategoryResult {
  if (!/<(form|input|textarea|select|button)\b/i.test(markup)) {
    return {
      category: "form",
      severity: "clean",
      findings: [],
      gist: "no form markup detected",
      counts: { error: 0, warn: 0, info: 0 },
    };
  }
  const raw = runFormAudit(markup, sources);
  const findings: GenericFinding[] = raw.map((f) => ({
    severity: f.severity,
    element: f.element,
    message: f.message,
  }));
  const unlabeled = findings.filter((f) => /label/i.test(f.message)).length;
  const fieldset = findings.filter((f) => /fieldset/i.test(f.message)).length;
  const parts: string[] = [];
  if (unlabeled > 0) parts.push(`${unlabeled} unlabeled input${unlabeled === 1 ? "" : "s"}`);
  if (fieldset > 0) parts.push(`${fieldset} missing fieldset${fieldset === 1 ? "" : "s"}`);
  if (parts.length === 0 && findings.length > 0) parts.push(`${findings.length} finding${findings.length === 1 ? "" : "s"}`);
  if (parts.length === 0) parts.push("clean");
  return { category: "form", severity: worstSeverity(findings), findings, gist: truncateGist(parts.join(" · ")), counts: counts(findings) };
}

function buildNavResult(markup: string, sources?: Array<{ content: string }>): CategoryResult {
  if (!/<nav\b/i.test(markup)) {
    return {
      category: "navigation",
      severity: "clean",
      findings: [],
      gist: "no <nav> detected",
      counts: { error: 0, warn: 0, info: 0 },
    };
  }
  const raw = sources && sources.length > 0 ? runNavAuditBySource(sources) : runNavAudit(markup);
  const findings: GenericFinding[] = raw.map((f) => ({
    severity: f.severity,
    element: f.element,
    message: f.message,
  }));
  const gist = findings.length > 0 ? truncateGist(`${findings.length} finding${findings.length === 1 ? "" : "s"}`) : "clean";
  return { category: "navigation", severity: worstSeverity(findings), findings, gist, counts: counts(findings) };
}

function buildMotionResult(css: string, markup: string): CategoryResult {
  if (!/\b(transition|animation|@keyframes)\b/i.test(css)) {
    return {
      category: "motion",
      severity: "clean",
      findings: [],
      gist: "no motion declared",
      counts: { error: 0, warn: 0, info: 0 },
    };
  }
  const raw = runMotionAudit(css, markup);
  const findings: GenericFinding[] = raw.map((f) => ({
    severity: f.severity,
    element: f.element,
    message: f.message,
  }));
  const reducedMotionMissing = findings.some((f) => /prefers-reduced-motion/i.test(f.message) && f.severity === "error");
  const gist = reducedMotionMissing
    ? "no @media (prefers-reduced-motion)"
    : findings.length > 0
      ? truncateGist(`${findings.length} finding${findings.length === 1 ? "" : "s"}`)
      : "clean";
  return { category: "motion", severity: worstSeverity(findings), findings, gist, counts: counts(findings) };
}

function buildCopyResult(markup: string): CategoryResult {
  if (!markup.trim()) {
    return {
      category: "copy",
      severity: "clean",
      findings: [],
      gist: "not checked",
      notChecked: "no UI text found to read",
      counts: { error: 0, warn: 0, info: 0 },
    };
  }
  // `markup` here is concatenated component source, not markup or pasted prose.
  const raw = runContentAudit(markup, { source: true });
  const findings: GenericFinding[] = raw.map((f) => ({
    severity: f.severity,
    element: f.element,
    message: f.message,
  }));
  const ctaHits = findings.filter((f) => /CTA/.test(f.message)).length;
  const jargon = findings.filter((f) => /Jargon/i.test(f.message)).length;
  const parts: string[] = [];
  if (ctaHits > 0) parts.push(`${ctaHits} weak CTA${ctaHits === 1 ? "" : "s"}`);
  if (jargon > 0) parts.push(`jargon detected`);
  if (parts.length === 0 && findings.length > 0) parts.push(`${findings.length} finding${findings.length === 1 ? "" : "s"}`);
  if (parts.length === 0) parts.push("clean");
  return { category: "copy", severity: worstSeverity(findings), findings, gist: truncateGist(parts.join(" · ")), counts: counts(findings) };
}

// More than this many identical findings in one file read as one problem
// repeated (a generated list, a copied table), so they show as one finding
// with a count, pointing at the first.
const REPEAT_LIMIT = 5;

function collapseRepeats(findings: GenericFinding[]): GenericFinding[] {
  const groups = new Map<string, GenericFinding[]>();
  for (const f of findings) {
    if (f.files?.length !== 1) continue;
    const key = `${f.severity}|${f.files[0]}|${f.message}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  const out: GenericFinding[] = [];
  const done = new Set<string>();
  for (const f of findings) {
    const key = f.files?.length === 1 ? `${f.severity}|${f.files[0]}|${f.message}` : null;
    const group = key ? groups.get(key)! : null;
    if (!group || group.length <= REPEAT_LIMIT) {
      out.push(f);
      continue;
    }
    if (done.has(key!)) continue;
    done.add(key!);
    const first = group.reduce((a, b) => ((b.line ?? Infinity) < (a.line ?? Infinity) ? b : a));
    out.push({ ...first, message: `${f.message} (${group.length} times in this file)` });
  }
  return out;
}

export function aggregate(inputs: WalkedInputs, opts: AggregateOptions = {}): CategoryResult[] {
  const { cssContent, markupContent, markupSources = [], cssSources = [] } = inputs;
  const withFiles = (r: CategoryResult, findings: GenericFinding[]): CategoryResult => ({ ...r, findings });
  const tokens = (r: CategoryResult) => withFiles(r, locateTokenFindings(r.findings, cssSources));
  const markup = (r: CategoryResult, audit: (content: string) => Array<{ element: string; message: string }>) => {
    const located = collapseRepeats(locateMarkupFindings(r.findings, markupSources, audit));
    const c = counts(located);
    // Accessibility's summary quotes its counts; keep it matching the collapsed list.
    const gist =
      r.category === "accessibility" && located.length > 0
        ? truncateGist(`${c.error} error${c.error === 1 ? "" : "s"} · ${c.warn} warn${c.warn === 1 ? "" : "s"}`)
        : r.gist;
    return { ...r, findings: located, counts: c, gist };
  };
  const motion = buildMotionResult(cssContent, markupContent);
  return [
    tokens(buildColorResult(cssContent, opts, markupContent)),
    tokens(buildTypographyResult(cssContent, opts)),
    tokens(buildSpacingResult(cssContent, opts)),
    markup(buildA11yResult(markupContent, markupSources), (c) => runA11yAudit(c)),
    markup(buildFormResult(markupContent, markupSources), (c) => runFormAudit(c)),
    markup(buildNavResult(markupContent, markupSources), (c) => runNavAudit(c)),
    withFiles(motion, locateMarkupFindings(motion.findings, cssSources, (c) => runMotionAudit(c))),
    markup(buildCopyResult(markupContent), (c) => runContentAudit(c, { source: true })),
  ];
}

export function worstOverall(results: CategoryResult[]): Severity {
  return results.reduce<Severity>((acc, r) => escalate(acc, r.severity), "clean");
}

export function exitCodeFromSeverity(sev: Severity): number {
  if (sev === "error") return 2;
  if (sev === "warn") return 1;
  return 0;
}

export { CATEGORY_ORDER };
