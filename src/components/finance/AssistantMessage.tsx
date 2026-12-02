import { parseAssistantBlocks, type InlineRun } from "@/lib/assistant-format";
import type { ChatSource } from "@/lib/types";

function renderRuns(runs: InlineRun[]) {
  return runs.map((r, idx) => {
    if (r.type === "bold") {
      return (
        <strong key={idx} className="font-semibold text-foreground tabular-nums">
          {r.value}
        </strong>
      );
    }
    if (r.type === "code") {
      return (
        <span
          key={idx}
          className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-[12px] font-medium text-emerald-700 dark:text-emerald-300"
        >
          {r.value}
        </span>
      );
    }
    if (r.type === "italic") {
      return (
        <em key={idx} className="italic text-foreground/85">
          {r.value}
        </em>
      );
    }
    return <span key={idx}>{r.value}</span>;
  });
}

export function AssistantMessage({
  content,
  sources,
}: {
  content: string;
  sources?: ChatSource[] | undefined;
}) {
  const blocks = parseAssistantBlocks(content);

  return (
    <div className="min-w-0 max-w-full space-y-2.5 break-words text-sm leading-relaxed text-foreground/90 tabular-nums [overflow-wrap:anywhere]">
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          return (
            <h4
              key={idx}
              className="flex min-w-0 items-center gap-2 pt-1 text-[13px] font-bold tracking-tight text-foreground first:pt-0"
            >
              <span
                aria-hidden
                className="inline-block size-1.5 shrink-0 rounded-full bg-emerald-500"
              />
              <span className="min-w-0">{renderRuns(block.runs)}</span>
            </h4>
          );
        }

        if (block.type === "table") {
          return (
            <div
              key={idx}
              className="min-w-0 max-w-full overflow-x-auto rounded-xl border border-emerald-500/20 bg-muted/25"
            >
              <table className="w-full min-w-[280px] border-collapse text-left text-xs sm:text-[13px]">
                <thead>
                  <tr className="border-b border-emerald-500/15 bg-emerald-500/10">
                    {block.headers.map((headerRuns, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-3 py-2 font-semibold text-foreground whitespace-nowrap"
                      >
                        {renderRuns(headerRuns)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {block.rows.map((rowCells, rIdx) => (
                    <tr key={rIdx} className="hover:bg-muted/35">
                      {rowCells.map((cellRuns, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 align-top text-foreground/90">
                          {renderRuns(cellRuns)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === "bullet-list") {
          return (
            <ul key={idx} className="min-w-0 space-y-1.5 pl-1">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex min-w-0 items-start gap-2">
                  <span
                    aria-hidden
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-emerald-500/75"
                  />
                  <span className="min-w-0 flex-1">{renderRuns(item)}</span>
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === "ordered-list") {
          return (
            <ol key={idx} className="min-w-0 space-y-1.5 pl-0.5">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-emerald-500/12 text-[11px] font-bold tabular-nums text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                    {itemIdx + 1}
                  </span>
                  <span className="min-w-0 flex-1">{renderRuns(item)}</span>
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={idx} className="min-w-0">
            {renderRuns(block.runs)}
          </p>
        );
      })}

      {sources && sources.length > 0 && (
        <div className="border-t border-border/60 pt-2.5">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            Nguồn tham khảo
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sources.map((src, sIdx) => (
              <a
                key={`${src.uri}-${sIdx}`}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-1 rounded-lg border border-emerald-500/20 bg-emerald-500/8 px-2 py-1 text-[11px] font-medium text-emerald-700 transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/15 dark:text-emerald-300"
              >
                <span className="truncate max-w-[200px] sm:max-w-[260px]">{src.title}</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
