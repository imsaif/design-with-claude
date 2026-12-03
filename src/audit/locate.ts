// Says which files a finding lives in. The audits judge the project as a whole, and
// that stays the source of truth: nothing here adds, removes or changes a finding.
// It re-runs an audit on each file alone and matches the results back.

import { colorToHex } from "../tools/color.js";

interface Source {
  path: string;
  content: string;
}

interface Locatable {
  element?: string;
  token?: string;
  message: string;
  files?: string[];
  line?: number;
  // The element's real opening tag, when `element` is only a label like "<button>".
  tag?: string;
  // Which match of that tag it is, when several share the same text.
  nth?: number;
}

// Comments blanked, with line breaks kept so line numbers stay true.
function blankComments(source: string): string {
  const blank = (m: string) => m.replace(/[^\n]/g, " ");
  return source
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/(?<![\w"'`*/:.-])\/\*[\s\S]*?\*\//g, blank)
    .replace(/^[ \t]*\/\/[^\n]*$/gm, blank);
}

const lineAt = (text: string, index: number) => text.slice(0, index).split("\n").length;

// Finds a tag as the audit printed it: whitespace collapsed, `{...}` values shown as
// `{}`, and long tags cut short with an ellipsis.
function findTagLine(source: string, tag: string, nth = 0): number | undefined {
  const clean = blankComments(source);
  const all = tagMatchIndices(clean, tag);
  if (!all || all.length === 0) return undefined;
  return lineAt(clean, all[Math.min(nth, all.length - 1)]!);
}

// A balanced {...}, up to eight levels deep.
const BALANCED_BRACES = (function nest(depth: number): string {
  return depth === 0 ? "\\{[^{}]*\\}" : `\\{(?:[^{}]|${nest(depth - 1)})*\\}`;
})(8);

// Every place in the (comment-blanked) source where the printed tag matches.
function tagMatchIndices(clean: string, tag: string): number[] | undefined {
  const pattern = tag
    .replace(/…$/, "")
    .trim()
    .split(/(\{\})/)
    .map((part) =>
      part === "{}"
        ? // One balanced {...} value. A lazy "anything up to a }" ran past the
          // tag's own close into the next tag and gave it the wrong line (Dub
          // filter-list.tsx:248 twice); handlers nest braces 4+ deep.
          BALANCED_BRACES
        : part
            .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
            .replace(/\s+/g, "\\s+")
            // Uppercase tags in old HTML are lowercased before the audit reads them.
            .replace(/^<(\/?)([a-z0-9]+)/, (_, slash: string, name: string) => `<${slash}(?:${name}|${name.toUpperCase()})`),
    )
    .join("");
  let re: RegExp;
  try {
    re = new RegExp(pattern, "g");
  } catch {
    return undefined;
  }
  return [...clean.matchAll(re)].map((m) => m.index!);
}

// The element that starts at `index`: through its matching close tag, or just
// the tag when it closes itself.
function elementAt(clean: string, index: number): string {
  const open = clean.slice(index).match(/^<([A-Za-z][\w.]*)/);
  if (!open) return "";
  const name = open[1]!.replace(/[.]/g, "\\.");
  const tagEnd = clean.slice(index).search(/(?<!=)>/);
  if (tagEnd !== -1 && clean[index + tagEnd - 1] === "/") return clean.slice(index, index + tagEnd + 1);
  const re = new RegExp(`<(/?)${name}\\b[^>]*?(/?)>`, "g");
  re.lastIndex = index;
  let depth = 0;
  for (let m = re.exec(clean); m; m = re.exec(clean)) {
    if (m[2]) continue;
    depth += m[1] ? -1 : 1;
    if (depth === 0) return clean.slice(index, m.index + m[0].length);
    if (m.index - index > 20000) break;
  }
  return clean.slice(index, index + 2000);
}

// Motion findings point at a declaration rather than a tag.
const DECLARATION_BY_ELEMENT: Record<string, RegExp> = {
  "transition: all": /transition[\w-]*\s*:[^;{}]*\ball\b/i,
  "animation-iteration-count: infinite": /animation[\w-]*\s*:[^;{}]*\binfinite\b/i,
};

function lineFor(f: Locatable, source: string): number | undefined {
  const tag = f.tag ?? f.element;
  if (!tag) return undefined;
  const declaration = DECLARATION_BY_ELEMENT[tag];
  if (declaration) {
    const clean = source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
    const m = declaration.exec(clean);
    return m ? lineAt(clean, m.index) : undefined;
  }
  // Labels such as "<nav>" with no attributes could be any of several elements.
  if (!f.tag && !/^<[A-Za-z][\w.]*\s/.test(tag)) return undefined;
  return findTagLine(source, tag, f.nth ?? 0);
}

// About the project as a whole, so naming a file would mislead. Alone, every file
// "has no <main>".
const PROJECT_WIDE_RE =
  /^no <main>|^no <nav>|^no skip-to-content|^no <h1>|^Animations\/transitions declared|^Reduced-motion handling|outside any <form> element/;

// The same finding with its counts and quoted examples removed. A project-wide
// "9 inputs have no type" and one file's "2 inputs have no type" share this.
function kind(f: Locatable): string {
  const shape = f.message
    .replace(/\d+(\.\d+)?/g, "N")
    .replace(/"[^"]*"/g, '"x"')
    .replace(/`[^`]*`/g, "`x`")
    .slice(0, 48);
  return `${f.element ?? ""}|${shape}`;
}

export function locateMarkupFindings<T extends Locatable>(
  findings: T[],
  sources: Source[],
  auditOneFile: (content: string) => Locatable[],
): T[] {
  if (findings.length === 0 || sources.length === 0) return findings;
  const exact = new Map<string, Array<{ path: string; line?: number }>>();
  const byKind = new Map<string, Set<string>>();
  for (const { path, content } of sources) {
    // Identical tags are all flagged alike, so each next finding is the next match.
    const seen = new Map<string, number>();
    const fileFindings = auditOneFile(content);
    // When several elements print the same tag, counting "the nth match" breaks
    // as soon as the audit reads them in a different order from the file (JSX
    // inside a prop is read after its parent). Instead keep only the matches
    // whose own element raises this finding, and take the nth of those.
    const clean = blankComments(content);
    const qualifying = new Map<string, number[] | null>();
    const perKey = new Map<string, number>();
    for (const f of fileFindings) {
      const k = `${(f.tag ?? f.element ?? "").replace(/\s+/g, " ")}|${f.message}`;
      perKey.set(k, (perKey.get(k) ?? 0) + 1);
    }
    const qualifyingLines = (f: Locatable): number[] | null => {
      const tag = f.tag ?? f.element;
      const k = `${(tag ?? "").replace(/\s+/g, " ")}|${f.message}`;
      if (qualifying.has(k)) return qualifying.get(k)!;
      let lines: number[] | null = null;
      if (tag && /^<[A-Za-z][\w.]*/.test(tag) && !DECLARATION_BY_ELEMENT[tag]) {
        const hits = (tagMatchIndices(clean, tag) ?? []).filter((i) =>
          auditOneFile(elementAt(clean, i)).some((g) => g.message === f.message),
        );
        // Trust it only when it accounts for exactly the findings we have.
        if (hits.length === perKey.get(k)) lines = hits.map((i) => lineAt(clean, i));
      }
      qualifying.set(k, lines);
      return lines;
    };
    // Long tags are printed cut short, so two different tags can match the
    // same element. Each element's line goes to one finding only.
    const taken = new Map<string, Set<number>>();
    for (const f of fileFindings) {
      const tag = f.tag ?? f.element ?? "";
      const nth = f.nth ?? seen.get(tag) ?? 0;
      seen.set(tag, nth + 1);
      const key = `${f.element ?? ""}|${f.message}`;
      const used = taken.get(f.message) ?? new Set<number>();
      taken.set(f.message, used);
      const free = qualifyingLines(f)?.find((l) => !used.has(l));
      if (free !== undefined) used.add(free);
      const line = free ?? lineFor({ ...f, nth }, content);
      exact.set(key, [...(exact.get(key) ?? []), { path, line }]);
      const k = kind(f);
      if (!byKind.has(k)) byKind.set(k, new Set());
      byKind.get(k)!.add(path);
    }
  }
  return findings.map((f) => {
    if (PROJECT_WIDE_RE.test(f.message)) return f;
    // Heading findings already name their file.
    if (f.element && /\(.+\)$/.test(f.element)) return f;
    // Identical findings are separate elements, so each takes the next file.
    const queue = exact.get(`${f.element ?? ""}|${f.message}`);
    if (queue?.length) {
      const { path, line } = queue.shift()!;
      return { ...f, files: [path], ...(line ? { line } : {}) };
    }
    const files = byKind.get(kind(f));
    return files?.size ? { ...f, files: [...files].sort() } : f;
  });
}

export function locateTokenFindings<T extends Locatable>(findings: T[], sources: Source[]): T[] {
  if (findings.length === 0 || sources.length === 0) return findings;
  const cleaned = sources.map(({ path, content }) => ({ path, css: blankComments(content) }));
  return findings.map((f) => {
    if (!f.token?.startsWith("--")) return f;
    // Merged findings list several names ("--a / --b"); locate the first.
    const token = f.token.split(" / ")[0]!;
    const declared = new RegExp(`(?<![\\w-])${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*:`);
    const hits = cleaned.filter((s) => declared.test(s.css));
    if (hits.length === 0) return f;
    // The same token is often declared once per theme. Point at the
    // declaration whose value is the colour the finding is about, so a
    // dark-mode failure isn't shown at the light-mode line.
    const hex = f.message.match(/#[0-9a-f]{6}\b/i)?.[0]?.toLowerCase();
    if (hex) {
      const all = new RegExp(declared.source + "\\s*([^;{}]+)", "g");
      const matching: Array<{ path: string; line: number }> = [];
      for (const s of hits) {
        for (const m of s.css.matchAll(all)) {
          if (colorToHex(m[1]!.trim(), token) === hex) matching.push({ path: s.path, line: lineAt(s.css, m.index!) });
        }
      }
      if (matching.length > 0) {
        const files = [...new Set(matching.map((x) => x.path))];
        return { ...f, files, ...(files.length === 1 ? { line: matching[0]!.line } : {}) };
      }
    }
    const m = hits.length === 1 ? declared.exec(hits[0]!.css) : null;
    return { ...f, files: hits.map((s) => s.path), ...(m ? { line: lineAt(hits[0]!.css, m.index) } : {}) };
  });
}

// `src/App.tsx:18`, for reading and clicking in a terminal.
export function formatPlace(f: { files?: string[]; line?: number }): string {
  if (!f.files?.length) return "";
  if (f.files.length === 1) return f.line ? `${f.files[0]}:${f.line}` : f.files[0]!;
  return f.files.length > 5 ? `${f.files.slice(0, 5).join(", ")} and ${f.files.length - 5} more` : f.files.join(", ");
}
