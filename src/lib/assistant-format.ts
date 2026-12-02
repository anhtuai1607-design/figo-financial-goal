export interface InlineRun {
  type: "text" | "bold" | "code";
  value: string;
}

export type AssistantBlock =
  | { type: "heading"; level: 2 | 3; runs: InlineRun[] }
  | { type: "paragraph"; runs: InlineRun[] }
  | { type: "bullet-list"; items: InlineRun[][] }
  | { type: "ordered-list"; items: InlineRun[][] };

export function parseInlineRuns(text: string): InlineRun[] {
  const runs: InlineRun[] = [];
  const pattern = /(\*\*[^*\n]+?\*\*|`[^`\n]+?`)/g;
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
    }
    lastIndex = idx + token.length;
  }

  if (lastIndex < text.length) {
    runs.push({ type: "text", value: text.slice(lastIndex) });
  }

  return runs.length > 0 ? runs : [{ type: "text", value: text }];
}

export function parseAssistantBlocks(raw: string): AssistantBlock[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const blocks: AssistantBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]?.trimEnd() ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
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
      if (!cur || /^(#{2,4})\s+/.test(cur) || /^[-*•]\s+/.test(cur) || /^\d+[.)]\s+/.test(cur)) {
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
