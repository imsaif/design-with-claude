import { stripCssComments } from "./css-utils.js";

type Hsl = { h: number; s: number; l: number };

export function hexToHsl(hex: string): Hsl {
  const m = hex.replace("#", "").match(/^([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/);
  if (!m) throw new Error(`Invalid hex color: ${hex}`);
  let h6 = m[1];
  if (h6.length === 3) h6 = h6.split("").map((c) => c + c).join("");
  const r = parseInt(h6.slice(0, 2), 16) / 255;
  const g = parseInt(h6.slice(2, 4), 16) / 255;
  const b = parseInt(h6.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s, l };
}

export function hslToHex({ h, s, l }: Hsl): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function buildPrimaryRamp(accentHex: string): Array<{ step: number; hex: string }> {
  const { h, s, l } = hexToHsl(accentHex);
  const saturation = Math.max(0.35, Math.min(0.85, s));
  const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
  // Step 500 is ALWAYS the exact accent — lift toward 0.97 for lighter steps,
  // darken toward 0.12 for darker steps. Prior versions forced L=0.5 at step
  // 500 which silently shifted mandated brand hexes (e.g. navy #1F3B90 → #2d56d2).
  const lightUpper = 0.97;
  const darkLower = 0.12;
  const lightRatios = [1, 0.82, 0.62, 0.4, 0.2]; // 50, 100, 200, 300, 400
  const darkRatios = [0.22, 0.45, 0.65, 0.8]; // 600, 700, 800, 900
  return steps.map((step, i) => {
    if (step === 500) return { step, hex: accentHex.startsWith("#") ? accentHex : `#${accentHex}` };
    const mix = step < 500 ? lightRatios[i] : darkRatios[i - 6];
    const targetL = step < 500 ? l + (lightUpper - l) * mix : l - (l - darkLower) * mix;
    return { step, hex: hslToHex({ h, s: saturation, l: targetL }) };
  });
}

// WCAG 2.1 relative luminance — https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
function channelLuminance(srgb: number): number {
  return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const m = hex.replace("#", "").match(/^([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/);
  if (!m) throw new Error(`Invalid hex color: ${hex}`);
  let h6 = m[1];
  if (h6.length === 3) h6 = h6.split("").map((c) => c + c).join("");
  const r = channelLuminance(parseInt(h6.slice(0, 2), 16) / 255);
  const g = channelLuminance(parseInt(h6.slice(2, 4), 16) / 255);
  const b = channelLuminance(parseInt(h6.slice(4, 6), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  const [lighter, darker] = la > lb ? [la, lb] : [lb, la];
  return (lighter + 0.05) / (darker + 0.05);
}

export interface ContrastClassification {
  ratio: number;
  aaBody: boolean; // 4.5:1
  aaLarge: boolean; // 3:1 — text ≥24px or ≥18.66px bold
  aaNonText: boolean; // 3:1 — UI components and graphical objects
  aaaBody: boolean; // 7:1
  aaaLarge: boolean; // 4.5:1
}

export function classifyContrast(ratio: number): ContrastClassification {
  return {
    ratio,
    aaBody: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaNonText: ratio >= 3,
    aaaBody: ratio >= 7,
    aaaLarge: ratio >= 4.5,
  };
}

export interface ColorToken {
  name: string;
  hex: string;
  scope?: string;
  // Set when the value was `var(--target)`: the same colour under a second
  // name, so checks can merge the two instead of reporting it twice.
  aliasOf?: string;
}

export interface ParsedColors {
  tokens: ColorToken[];
  // Colour-looking declarations we could not turn into a colour (color-mix(),
  // relative colours, var() to something undeclared). Reported, never dropped.
  unread: Array<{ name: string; raw: string }>;
}

// Parses CSS text for custom-property colours, normalising to hex. Reads
// #rgb/#rgba/#rrggbb/#rrggbbaa, rgb(), hsl(), oklch(), white/black, bare
// channel values (`255 255 255`, `222.2 47.4% 11.2%`) and var() aliases.
export function parseTokensFromCss(rawCss: string): ColorToken[] {
  return parseColorTokens(rawCss).tokens;
}

export function parseColorTokens(rawCss: string): ParsedColors {
  // SCSS interpolation (`#{$x}`) carries braces that would break the block walk.
  const css = stripCssComments(rawCss).replace(/#\{[^}]*\}/g, "0");
  const decls = collectCustomProps(css);
  const tokens: ColorToken[] = [];
  const aliases: Array<{ name: string; target: string; fallback?: string; scope?: string }> = [];
  const unread: Array<{ name: string; raw: string }> = [];
  for (const d of decls) {
    const hex = normalizeToHex(d.raw, d.name);
    if (hex) {
      tokens.push({ name: d.name, hex, scope: d.scope });
      continue;
    }
    const v = d.raw.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)$/);
    if (v) {
      aliases.push({ name: d.name, target: v[1], fallback: v[2]?.trim(), scope: d.scope });
      continue;
    }
    if (looksLikeColor(d.name, d.raw)) unread.push({ name: d.name, raw: d.raw });
  }
  resolveAliases(tokens, aliases, unread);
  return { tokens, unread };
}

// Walks the CSS once, keeping the stack of enclosing selectors so a token in
// `@layer base { .dark { ... } }` or `@media (prefers-color-scheme: dark)
// { :root { ... } }` keeps its theme.
function collectCustomProps(css: string): Array<{ name: string; raw: string; scope?: string }> {
  const out: Array<{ name: string; raw: string; scope?: string }> = [];
  const stack: string[] = [];
  let buf = "";
  const flushDecl = () => {
    const m = buf.match(/^\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/);
    if (m) {
      const scope = stack.filter((s) => s !== ":root").join(" ").trim();
      out.push({ name: m[1], raw: m[2].replace(/\s*!important$/i, "").trim(), scope: scope || undefined });
    }
    buf = "";
  };
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === "{") {
      stack.push(buf.trim());
      buf = "";
    } else if (ch === "}") {
      flushDecl();
      stack.pop();
    } else if (ch === ";") {
      flushDecl();
    } else {
      buf += ch;
    }
  }
  flushDecl();
  return out;
}

function resolveAliases(
  tokens: ColorToken[],
  aliases: Array<{ name: string; target: string; fallback?: string; scope?: string }>,
  unread: Array<{ name: string; raw: string }>,
): void {
  const isDark = (s?: string) => !!s && /dark/i.test(s);
  let pending = aliases;
  // What each scope declares itself. `:root { --x: var(--y) }` follows --y
  // into .dark only when .dark doesn't set --x of its own.
  const declared = new Set([...tokens, ...aliases].map((t) => `${t.name}|${t.scope ?? ""}`));
  // Wait for a target that is itself still an unresolved alias, so a chain
  // gets every theme rather than whichever resolved first. Once a pass makes
  // no progress (a cycle), stop waiting.
  let strict = true;
  // A few passes resolve chains (`--a: var(--b)`, `--b: var(--c)`).
  for (let pass = 0; pass < 8 && pending.length > 0; pass++) {
    const next: typeof pending = [];
    const unresolved = new Set(pending.map((a) => a.name));
    for (const a of pending) {
      if (strict && unresolved.has(a.target)) {
        next.push(a);
        continue;
      }
      let targets = tokens.filter((t) => t.name === a.target);
      // An alias declared inside a dark scope means the dark value; one in a
      // neutral scope (`:root`, `@theme inline`) follows every theme the
      // target is defined for.
      if (isDark(a.scope)) targets = targets.filter((t) => isDark(t.scope));
      if (targets.length > 0) {
        const seen = new Set<string>();
        for (const t of targets) {
          // Keep the alias's own scope too: `.menu { --x: var(--gray) }` is
          // still a component's colour once resolved, not a theme colour.
          const scope = isDark(a.scope) ? a.scope : [a.scope, t.scope].filter(Boolean).join(" ") || undefined;
          const key = `${scope ?? ""}`;
          if (seen.has(key)) continue;
          if (scope !== a.scope && declared.has(`${a.name}|${scope ?? ""}`)) continue;
          seen.add(key);
          tokens.push({ name: a.name, hex: t.hex, scope, aliasOf: t.aliasOf ?? t.name });
        }
      } else {
        next.push(a);
      }
    }
    if (next.length === pending.length) {
      pending = next;
      if (!strict) break;
      strict = false;
      continue;
    }
    pending = next;
  }
  // Pointing at something this CSS never declares: set at runtime (Cal.com
  // sets brand colours per customer) or in a package we didn't scan. The
  // fallback in var(--x, white) is only a default, so don't check it as if
  // it were the colour; report the token as unread instead.
  for (const a of pending) {
    if (looksLikeColor(a.name, "")) unread.push({ name: a.name, raw: `var(${a.target}${a.fallback ? `, ${a.fallback}` : ""})` });
  }
}

const COLOR_NAME_RE = /colou?r|(^|-)(bg|background|fg|foreground|brand|primary|secondary|accent|surface|ink)(-|$)/i;
// Written as a colour but in a form we can't evaluate: color-mix(), lab(),
// relative `oklch(from ...)`, malformed hex.
const COLOR_SYNTAX_RE = /^(#|(rgba?|hsla?|oklch|oklab|lab|lch|hwb|color|color-mix)\()/i;

// raw === "" means an unresolved var() alias: judge by name alone.
function looksLikeColor(name: string, raw: string): boolean {
  if (raw === "") return COLOR_NAME_RE.test(name);
  return COLOR_SYNTAX_RE.test(raw);
}

// Names that hold three plain numbers but are not colours.
const NON_COLOR_NAME_RE = /size|space|spacing|gap|width|height|radius|index|duration|delay|weight|opacity|grid|column|row|order|scale|offset|blur|leading|tracking/i;

export function colorToHex(raw: string, name = ""): string | null {
  return normalizeToHex(raw, name);
}

// The alpha written in a colour, or 1. `oklch(1 0 0 / 0.2)`, `rgba(...,.5)`,
// `#ffffff33`.
function alphaOf(raw: string): number {
  const hex = raw.match(/^#(?:[0-9a-f]{3}([0-9a-f])|[0-9a-f]{6}([0-9a-f]{2}))$/i);
  if (hex) return parseInt(hex[1] ? hex[1] + hex[1] : hex[2]!, 16) / 255;
  const fn = raw.match(/(?:\/|,(?=[^,]*\)$))\s*([\d.]+)(%?)\s*\)$/);
  if (fn && /^(rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i.test(raw)) {
    const commas = (raw.match(/,/g) ?? []).length;
    if (fn[0].trimStart().startsWith(",") && commas < 3) return 1;
    return parseFloat(fn[1]!) / (fn[2] ? 100 : 1);
  }
  return 1;
}

function normalizeToHex(raw: string, name = ""): string | null {
  // A see-through colour's contrast depends on what's behind it, which source
  // can't tell; reading it as solid made `white / 0.2` on dark look like
  // white. Nearly opaque (>= 0.9) is close enough to judge.
  if (alphaOf(raw.trim()) < 0.9) return null;
  // #rgb, #rgba, #rrggbb, #rrggbbaa. Alpha is ignored, as for rgba() below.
  const hexMatch = raw.match(/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/);
  if (hexMatch) {
    let h = hexMatch[1];
    if (h.length <= 4) h = h.slice(0, 3).split("").map((c) => c + c).join("");
    return `#${h.slice(0, 6).toLowerCase()}`;
  }
  // Bare channels for `hsl(var(--x))` / `rgb(var(--x) / <alpha-value>)`:
  // shadcn v3 (`222.2 47.4% 11.2%`) and Tailwind v3 RGB triplets.
  const bareHsl = raw.match(/^(-?[\d.]+)(?:deg)?\s+([\d.]+)%\s+([\d.]+)%$/);
  if (bareHsl) return normalizeToHex(`hsl(${bareHsl[1]} ${bareHsl[2]}% ${bareHsl[3]}%)`);
  const bareRgb = raw.match(/^(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})$/);
  if (bareRgb && !NON_COLOR_NAME_RE.test(name) && [1, 2, 3].every((i) => Number(bareRgb[i]) <= 255)) {
    return normalizeToHex(`rgb(${bareRgb[1]} ${bareRgb[2]} ${bareRgb[3]})`);
  }
  const rgbMatch = raw.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (rgbMatch) {
    const r = Math.max(0, Math.min(255, parseInt(rgbMatch[1], 10)));
    const g = Math.max(0, Math.min(255, parseInt(rgbMatch[2], 10)));
    const b = Math.max(0, Math.min(255, parseInt(rgbMatch[3], 10)));
    return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  }
  // hsl()/hsla(), comma or space syntax, optional deg unit and alpha. Alpha is
  // ignored, as it is for rgba() above.
  const hslMatch = raw.match(
    /^hsla?\(\s*(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/i,
  );
  if (hslMatch) {
    const h = ((parseFloat(hslMatch[1]) % 360) + 360) % 360;
    const s = Math.min(100, parseFloat(hslMatch[2])) / 100;
    const l = Math.min(100, parseFloat(hslMatch[3])) / 100;
    return hslToHex({ h, s, l });
  }
  // oklch(L C H), L as % or 0-1. Tailwind v4's default palette uses this.
  const oklchMatch = raw.match(
    /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+(-?[\d.]+)(?:deg)?(?:\s*\/\s*[\d.]+%?)?\s*\)$/i,
  );
  if (oklchMatch) {
    const L = parseFloat(oklchMatch[1]) / (oklchMatch[2] ? 100 : 1);
    return oklchToHex(L, parseFloat(oklchMatch[3]), parseFloat(oklchMatch[4]));
  }
  const named = NAMED_COLORS[raw.toLowerCase()];
  if (named) return named;
  return null;
}

// Only the names that turn up as token values in practice. Anything else stays
// unparsed, as before.
const NAMED_COLORS: Record<string, string> = { white: "#ffffff", black: "#000000" };

function oklchToHex(L: number, C: number, hDeg: number): string {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const toSrgb = (x: number) => {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(1, v)) * 255);
  };
  return `#${lin.map((x) => toSrgb(x).toString(16).padStart(2, "0")).join("")}`;
}

export function buildNeutralRamp(accentHex: string): Array<{ step: number; hex: string }> {
  const { h } = hexToHsl(accentHex);
  const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
  const lightness = [0.98, 0.95, 0.9, 0.82, 0.66, 0.48, 0.36, 0.26, 0.17, 0.1];
  return steps.map((step, i) => ({
    step,
    hex: hslToHex({ h, s: 0.04, l: lightness[i] }),
  }));
}

export const SEMANTIC_HUES = {
  success: 150,
  warning: 38,
  danger: 2,
  info: 210,
} as const;

export function buildSemanticColors(): Array<{ role: string; hex: string }> {
  return (Object.entries(SEMANTIC_HUES) as Array<[keyof typeof SEMANTIC_HUES, number]>).map(
    ([role, hue]) => ({
      role,
      hex: hslToHex({ h: hue, s: 0.65, l: 0.5 }),
    }),
  );
}
