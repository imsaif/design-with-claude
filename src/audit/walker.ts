// Filesystem walker for `dwic audit`. Finds the CSS + HTML/JSX inputs the
// audit helpers need, cheaply. Single-pass, sync, skip-set aware. No globs,
// no external dependencies — keeps startup < 50ms on a typical repo.

import { readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

const SKIP_DIRS = new Set([
  ".git",
  // Agent worktrees hold whole copies of the project; scanning them doubles
  // every finding.
  ".claude",
  ".worktrees",
  ".next",
  ".turbo",
  ".dwic",
  ".cache",
  ".vercel",
  "node_modules",
  "dist",
  "build",
  "out",
  "coverage",
  ".nyc_output",
  ".pnpm-store",
  // Test code renders markup too, but no user ever sees it.
  "__tests__",
  "__mocks__",
  "__fixtures__",
  "tests",
  "test",
  "e2e",
  "cypress",
  // Demo and sample apps ship with the repo, not to the product's users.
  "examples",
  "example",
  "playground",
  "vendor",
]);

const NON_UI_FILE_RE = /\.(test|spec|stories|story)\.[a-z]+$/i;

const CSS_EXTS = new Set([".css", ".scss"]);

// Build output committed to the repo: a compiled Tailwind bundle turns every
// one-off `[--brand:#fff]` class into a token declaration whose theme the
// audit can't read, so it reported white-on-white errors on Cal.com. A
// third-party bundle with a licence banner (Supabase ships Monaco's CSS) is
// someone else's design system. The source files are scanned instead.
const GENERATED_CSS_RE =
  /^\s*\/\*!\s*tailwindcss v\d|^\s*\/\*[\s*]*@generated\b|^\s*\/\*![^]*?\b(copyright|license|licence)\b/i;

// Minified: long and almost no line breaks. Nobody hand-writes CSS like this.
function isMinifiedCss(content: string): boolean {
  if (content.length < 5000) return false;
  const lines = content.split("\n").length;
  return content.length / lines > 500;
}

// Markup that never reaches the product's users: HTML copied into a
// `public/<package>/` folder (Cal.com ships a flag-icon demo page there, 251
// image findings), demo/playground pages, and API routes that render
// Open Graph images.
function isNonProductMarkup(rel: string, content: string): boolean {
  const parts = rel.split(/[\\/]/);
  const ext = extname(rel).toLowerCase();
  const pub = parts.indexOf("public");
  if ((ext === ".html" || ext === ".htm") && pub !== -1 && parts.length - pub > 2) return true;
  // Next.js API routes (`app/api`, `pages/api`, also under route groups) and
  // Open Graph image files. A UI folder that happens to be named `api` stays.
  const api = parts.findIndex((p, i) => p === "api" && i > 0 && /^(app|pages|\(.+\))$/.test(parts[i - 1]!));
  if (api !== -1) return true;
  if (/^(opengraph|twitter)-image\.[jt]sx$/.test(parts[parts.length - 1] ?? "")) return true;
  if (ext === ".html" || ext === ".htm") {
    const title = content.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "";
    if (/playground|demo|example/i.test(title)) return true;
  }
  return false;
}

// SCSS that the CSS parsers can read: drop `//` line comments (not `://` in
// URLs) and replace `#{...}` interpolation, whose braces break block parsing.
function scssToCss(content: string): string {
  return content.replace(/(^|[^:])\/\/[^\n]*/g, "$1").replace(/#\{[^}]*\}/g, "0");
}
const MARKUP_EXTS = new Set([".html", ".htm", ".jsx", ".tsx"]);

// Files we know carry design tokens even before we read them — prioritise in
// the merge order so the head of the combined CSS blob is the designer's
// intentional token surface, not a third-party preflight.
const HIGH_SIGNAL_CSS = new Set([
  "themes.css",
  "theme.css",
  "tokens.css",
  "design-tokens.css",
  "tokens",
]);

export interface WalkedInputs {
  cssFiles: string[];
  markupFiles: string[];
  cssContent: string;
  markupContent: string;
  // The same markup, file by file. Checks whose meaning depends on what shares
  // a page (heading order, <h1> count) use this instead of the concatenation.
  markupSources?: Array<{ path: string; content: string }>;
  cssSources?: Array<{ path: string; content: string }>;
  totals: {
    cssCount: number;
    markupCount: number;
    cappedAt: number | null;
    // Build output found and left out, e.g. a committed Tailwind bundle.
    generatedCssSkipped?: number;
    // Demo pages, vendored HTML and API routes left out of the markup scan.
    nonProductMarkupSkipped?: number;
  };
}

function safeReadFile(path: string): string | null {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
}

function safeReaddir(path: string): string[] {
  try {
    return readdirSync(path);
  } catch {
    return [];
  }
}

function isDir(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function realPath(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

function walkSync(root: string, onFile: (abs: string) => void): void {
  const stack: string[] = [root];
  // Each real folder once: a symlink back up the tree would otherwise scan the
  // same files over and over and multiply every finding.
  const visited = new Set<string>();
  while (stack.length > 0) {
    const cur = stack.pop()!;
    const real = realPath(cur);
    if (visited.has(real)) continue;
    visited.add(real);
    for (const name of safeReaddir(cur)) {
      if (name.startsWith(".") && SKIP_DIRS.has(name)) continue;
      if (SKIP_DIRS.has(name)) continue;
      const abs = join(cur, name);
      if (isDir(abs)) {
        stack.push(abs);
      } else {
        onFile(abs);
      }
    }
  }
}

// Quick pre-filter: only include JSX/TSX files that actually contain an
// opening element. Rules out hooks, reducers, utility modules full of pure TS.
// Cheap test — lives inside the reader so we only read files we'd include.
const JSX_MARKER_RE = /<[A-Za-z][A-Za-z0-9]*[\s/>]/;

export function walkProject(
  cwd: string,
  overrides?: { cssOverrides?: string[]; markupOverrides?: string[]; maxFiles?: number },
): WalkedInputs {
  const cssAll: Array<{ path: string; content: string; highSignal: boolean }> = [];
  const markupAll: Array<{ path: string; content: string }> = [];
  const maxFiles = overrides?.maxFiles ?? 200;
  // An override naming a file the walk already found must not scan it twice.
  const seenPaths = new Set<string>();
  const firstSighting = (abs: string): boolean => {
    const key = realPath(abs);
    if (seenPaths.has(key)) return false;
    seenPaths.add(key);
    return true;
  };

  let generatedCssSkipped = 0;
  const absorbCssFile = (abs: string, explicit = false) => {
    if (!firstSighting(abs)) return;
    const content = safeReadFile(abs);
    if (content === null) return;
    // A file the user named with --css is always read, even if generated.
    if (!explicit && (GENERATED_CSS_RE.test(content.slice(0, 400)) || isMinifiedCss(content))) {
      generatedCssSkipped++;
      return;
    }
    const base = abs.split("/").pop() ?? "";
    const highSignal = HIGH_SIGNAL_CSS.has(base) || HIGH_SIGNAL_CSS.has(base.replace(/\.scss$/, ".css"));
    const text = extname(abs).toLowerCase() === ".scss" ? scssToCss(content) : content;
    cssAll.push({ path: abs, content: text, highSignal });
  };
  let nonProductMarkupSkipped = 0;
  const absorbMarkupFile = (abs: string, explicit = false) => {
    if (!firstSighting(abs)) return;
    const content = safeReadFile(abs);
    if (content === null) return;
    if (!explicit && isNonProductMarkup(relative(cwd, abs), content)) {
      nonProductMarkupSkipped++;
      return;
    }
    const ext = extname(abs).toLowerCase();
    // JSX/TSX: only include if we see an element; .html always in.
    if ((ext === ".jsx" || ext === ".tsx") && !JSX_MARKER_RE.test(content)) return;
    markupAll.push({ path: abs, content });
  };

  walkSync(cwd, (abs) => {
    if (NON_UI_FILE_RE.test(abs)) return;
    const ext = extname(abs).toLowerCase();
    if (CSS_EXTS.has(ext)) absorbCssFile(abs);
    else if (MARKUP_EXTS.has(ext)) absorbMarkupFile(abs);
  });

  // Overrides are additive — absolute or cwd-relative paths.
  for (const rel of overrides?.cssOverrides ?? []) {
    const abs = rel.startsWith("/") ? rel : join(cwd, rel);
    absorbCssFile(abs, true);
  }
  for (const rel of overrides?.markupOverrides ?? []) {
    const abs = rel.startsWith("/") ? rel : join(cwd, rel);
    absorbMarkupFile(abs, true);
  }

  // High-signal CSS first so token parsers see the designer's canonical tokens
  // ahead of framework preflight / reset styles.
  cssAll.sort((a, b) => (a.highSignal === b.highSignal ? 0 : a.highSignal ? -1 : 1));

  // Cap markup files (common CSS repos are small, markup repos aren't).
  let cappedAt: number | null = null;
  let markupPicked = markupAll;
  if (markupAll.length > maxFiles) {
    cappedAt = markupAll.length;
    markupPicked = markupAll.slice(0, maxFiles);
  }

  return {
    cssFiles: cssAll.map((f) => relative(cwd, f.path) || f.path),
    markupFiles: markupPicked.map((f) => relative(cwd, f.path) || f.path),
    cssContent: cssAll.map((f) => `/* ${relative(cwd, f.path) || f.path} */\n${f.content}`).join("\n\n"),
    markupContent: markupPicked.map((f) => f.content).join("\n\n"),
    markupSources: markupPicked.map((f) => ({ path: relative(cwd, f.path) || f.path, content: f.content })),
    cssSources: cssAll.map((f) => ({ path: relative(cwd, f.path) || f.path, content: f.content })),
    totals: {
      cssCount: cssAll.length,
      markupCount: markupAll.length,
      cappedAt,
      generatedCssSkipped,
      nonProductMarkupSkipped,
    },
  };
}
