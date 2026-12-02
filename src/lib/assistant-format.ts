export interface InlineRun {
  type: "text" | "bold" | "italic" | "code";
  value: string;
}

export type AssistantBlock =
  | { type: "heading"; level: 2 | 3; runs: InlineRun[] }
  | { type: "paragraph"; runs: InlineRun[] }
  | { type: "bullet-list"; items: InlineRun[][] }
  | { type: "ordered-list"; items: InlineRun[][] }
  | { type: "table"; headers: InlineRun[][]; rows: InlineRun[][][] };

function findMatchingBrace(input: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < input.length; i++) {
    const ch = input[i];
    if (ch === "\\" && i + 1 < input.length) {
      i++;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function replaceLatexCommandWithBraces(
  input: string,
  commands: string[],
  transform: (inner: string) => string,
): string {
  let out = input;
  const cmdRegex = new RegExp(`\\\\(?:${commands.join("|")})\\s*\\{`, "g");
  let safety = 0;
  while (safety++ < 40) {
    cmdRegex.lastIndex = 0;
    const match = cmdRegex.exec(out);
    if (!match) break;
    const openIdx = match.index + match[0].length - 1;
    const closeIdx = findMatchingBrace(out, openIdx);
    if (closeIdx === -1) break;
    const inner = out.slice(openIdx + 1, closeIdx);
    out = out.slice(0, match.index) + transform(inner) + out.slice(closeIdx + 1);
  }
  return out;
}

function replaceLatexFrac(input: string): string {
  let out = input;
  const fracRegex = /\\(?:d?frac)\s*\{/g;
  let safety = 0;
  while (safety++ < 30) {
    fracRegex.lastIndex = 0;
    const match = fracRegex.exec(out);
    if (!match) break;
    const open1 = match.index + match[0].length - 1;
    const close1 = findMatchingBrace(out, open1);
    if (close1 === -1) break;
    let nextIdx = close1 + 1;
    while (nextIdx < out.length && /\s/.test(out[nextIdx] ?? "")) nextIdx++;
    if (out[nextIdx] !== "{") break;
    const close2 = findMatchingBrace(out, nextIdx);
    if (close2 === -1) break;
    const num = out.slice(open1 + 1, close1).trim();
    const den = out.slice(nextIdx + 1, close2).trim();
    const numWrap = /[+\-×÷]/.test(num) ? `(${num})` : num;
    const denWrap = /[+\-×÷]/.test(den) ? `(${den})` : den;
    out = out.slice(0, match.index) + `${numWrap} / ${denWrap}` + out.slice(close2 + 1);
  }
  return out;
}

function convertLatexBody(body: string): string {
  let s = body;
  // Unwrap \text, \mathrm, etc. inside \mathbf first so nested formatting stays clean
  s = replaceLatexCommandWithBraces(
    s,
    ["text", "textrm", "textup", "mathrm", "operatorname", "textit", "emph"],
    (inner) => inner,
  );
  s = replaceLatexCommandWithBraces(s, ["mathbf", "textbf", "boldsymbol", "bm"], (inner) => {
    const clean = inner.replace(/\s+/g, " ").trim();
    return clean ? `**${clean}**` : "";
  });
  // Unwrap any remaining plain text wrappers introduced inside bold
  s = replaceLatexCommandWithBraces(
    s,
    ["text", "textrm", "textup", "mathrm", "operatorname", "textit", "emph"],
    (inner) => inner,
  );
  s = replaceLatexFrac(s);

  s = s
    .replace(/\\left\s*([([{|.])/g, "$1")
    .replace(/\\right\s*([)\]}|.])/g, "$1")
    .replace(/\\(times|cdot)\b/g, "×")
    .replace(/\\div\b/g, "÷")
    .replace(/\\approx\b/g, "≈")
    .replace(/\\sim\b/g, "~")
    .replace(/\\neq?\b/g, "≠")
    .replace(/\\leq?\b/g, "≤")
    .replace(/\\geq?\b/g, "≥")
    .replace(/\\pm\b/g, "±")
    .replace(/\\(?:rightarrow|to)\b/g, "→")
    .replace(/\\Rightarrow\b/g, "⇒")
    .replace(/\\%/g, "%")
    .replace(/\\([&$_#{}])/g, "$1")
    .replace(/\\(?:quad|qquad|,|;|:|!)\b/g, " ")
    .replace(/\\ /g, " ");

  // Clean stray spaces around punctuation inside math formulas
  s = s
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .trim();

  return s;
}

/**
 * Strips raw LaTeX delimiters/macros ($$...$$, $...$, \text{...}, \mathbf{...}, etc.)
 * into clean, natural Vietnamese plain text / Markdown while preserving normal currency ($100).
 */
export function cleanAssistantText(raw: string): string {
  if (!raw) return "";
  let s = raw.replace(/\r\n/g, "\n");

  // 1. Block LaTeX: $$...$$ and \[...\]
  s = s.replace(/\$\$([\s\S]*?)\$\$/g, (_m, inner: string) => convertLatexBody(inner));
  s = s.replace(/\\\[([\s\S]*?)\\\]/g, (_m, inner: string) => convertLatexBody(inner));

  // 2. Inline LaTeX: \(...\)
  s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_m, inner: string) => convertLatexBody(inner));

  // 3. Inline $...$ when it actually contains LaTeX macros or math operators (not plain $100 currency)
  s = s.replace(/(?<!\\)\$([^$\n]{2,}?)\$/g, (full, inner: string) => {
    const looksLikeMath =
      /\\[a-zA-Z]+|[=^_{}]|\s[+\-×÷≈≤≥]\s/.test(inner) && !/^\s*\d[\d.,]*\s*$/.test(inner);
    return looksLikeMath ? convertLatexBody(inner) : full;
  });

  // 4. Catch any bare LaTeX commands outside $ delimiters (e.g. from partial/unwrapped lines)
  if (/\\(?:text|textbf|mathbf|frac|dfrac|times|div|approx|leq?|geq?|rightarrow)\b/.test(s)) {
    s = s
      .split("\n")
      .map((line) =>
        /\\(?:text|textbf|mathbf|frac|dfrac|times|div|approx|leq?|geq?|rightarrow)\b/.test(line)
          ? convertLatexBody(line)
          : line,
      )
      .join("\n");
  }

  return s;
}

export function parseInlineRuns(text: string): InlineRun[] {
  const runs: InlineRun[] = [];
  const pattern = /(\*\*[^*\n]+?\*\*|`[^`\n]+?`|\*[^*\s\n](?:[^*\n]*?[^*\s\n])?\*)/g;
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      runs.push({ type: "text", value: text.slice(lastIndex, idx) });
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      runs.push({ type: "bold", value: token.slice(2, -2) });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      runs.push({ type: "code", value: token.slice(1, -1) });
    } else if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      runs.push({ type: "italic", value: token.slice(1, -1) });
    }
    lastIndex = idx + token.length;
  }

  if (lastIndex < text.length) {
    runs.push({ type: "text", value: text.slice(lastIndex) });
  }

  return runs.length > 0 ? runs : [{ type: "text", value: text }];
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const t = line.trim();
  if (!t.includes("|") || !t.includes("-")) return false;
  const cells = splitTableRow(t);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function isTableCandidateLine(line: string): boolean {
  const t = line.trim();
  return t.includes("|") && splitTableRow(t).length >= 2;
}

export function parseAssistantBlocks(raw: string): AssistantBlock[] {
  const lines = cleanAssistantText(raw).split("\n");
  const blocks: AssistantBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]?.trimEnd() ?? "";
    const trimmed = line.trim();

    if (!trimmed || /^[-*_]{3,}$/.test(trimmed)) {
      i++;
      continue;
    }

    const headingMatch = /^(#{2,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const hashes = headingMatch[1] ?? "###";
      const content = headingMatch[2] ?? "";
      blocks.push({
        type: "heading",
        level: hashes.length <= 2 ? 2 : 3,
        runs: parseInlineRuns(content),
      });
      i++;
      continue;
    }

    const nextLine = (lines[i + 1] ?? "").trim();
    if (isTableCandidateLine(trimmed) && isTableSeparatorLine(nextLine)) {
      const headerCells = splitTableRow(trimmed);
      const colCount = headerCells.length;
      const headers = headerCells.map((cell) => parseInlineRuns(cell));
      i += 2;
      const rows: InlineRun[][][] = [];
      while (i < lines.length) {
        const cur = (lines[i] ?? "").trim();
        if (!cur || !isTableCandidateLine(cur)) break;
        const rawCells = splitTableRow(cur);
        const normalized = Array.from({ length: colCount }, (_, colIdx) =>
          parseInlineRuns(rawCells[colIdx] ?? ""),
        );
        rows.push(normalized);
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: InlineRun[][] = [];
      while (i < lines.length) {
        const cur = (lines[i] ?? "").trim();
        const bulletMatch = /^[-*•]\s+(.+)$/.exec(cur);
        if (!bulletMatch) break;
        items.push(parseInlineRuns(bulletMatch[1] ?? ""));
        i++;
      }
      blocks.push({ type: "bullet-list", items });
      continue;
    }

    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: InlineRun[][] = [];
      while (i < lines.length) {
        const cur = (lines[i] ?? "").trim();
        const ordMatch = /^\d+[.)]\s+(.+)$/.exec(cur);
        if (!ordMatch) break;
        items.push(parseInlineRuns(ordMatch[1] ?? ""));
        i++;
      }
      blocks.push({ type: "ordered-list", items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = (lines[i] ?? "").trim();
      const lookahead = (lines[i + 1] ?? "").trim();
      if (
        !cur ||
        /^[-*_]{3,}$/.test(cur) ||
        /^(#{2,4})\s+/.test(cur) ||
        (isTableCandidateLine(cur) && isTableSeparatorLine(lookahead)) ||
        /^[-*•]\s+/.test(cur) ||
        /^\d+[.)]\s+/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({
        type: "paragraph",
        runs: parseInlineRuns(paraLines.join(" ")),
      });
    }
  }

  return blocks;
}
