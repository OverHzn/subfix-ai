import { parseTimestamp, formatSrtTime } from "./time";
import type { ParseResult, SubtitleBlock } from "./types";

const ARROW_RE = /\s*-->\s*/;

/**
 * Tolerant SRT parser - handles BOM, CRLF, missing numbers, blank lines,
 * extra whitespace and bad numbering. Always returns valid blocks (even
 * if some inputs were malformed).
 */
export function parseSrt(input: string): ParseResult {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const lines = text.split("\n");

  const blocks: SubtitleBlock[] = [];
  const warnings: string[] = [];

  let i = 0;
  let nextIndex = 1;

  while (i < lines.length) {
    while (i < lines.length && lines[i].trim() === "") i++;
    if (i >= lines.length) break;

    let rawIndex: number | undefined;
    if (/^\d+$/.test(lines[i].trim())) {
      rawIndex = Number(lines[i].trim());
      i++;
    }

    if (i >= lines.length) break;

    const tsLine = lines[i];
    if (!tsLine.includes("-->")) {
      // Drop unrelated stray line.
      warnings.push(`Skipped non-block line near line ${i + 1}`);
      i++;
      continue;
    }
    const [startStr, endStr] = tsLine.split(ARROW_RE);
    const startMs = parseTimestamp((startStr || "").split(/\s+/)[0] ?? "");
    const endMs = parseTimestamp((endStr || "").split(/\s+/)[0] ?? "");
    i++;
    if (startMs === null || endMs === null) {
      warnings.push(`Bad timestamp line ${i}: ${tsLine}`);
      while (i < lines.length && lines[i].trim() !== "") i++;
      continue;
    }

    const textLines: string[] = [];
    while (i < lines.length && lines[i].trim() !== "") {
      textLines.push(lines[i]);
      i++;
    }

    blocks.push({
      index: nextIndex++,
      rawIndex,
      startMs,
      endMs,
      originalLines: textLines.length ? textLines : ["..."],
      fixedLines: [],
    });
  }

  return { format: "srt", blocks, warnings };
}

export function stringifySrt(blocks: SubtitleBlock[], usefixed = true): string {
  const out: string[] = [];
  for (const b of blocks) {
    const lines = pickLines(b, usefixed);
    out.push(String(b.index));
    out.push(`${formatSrtTime(b.startMs)} --> ${formatSrtTime(b.endMs)}`);
    out.push(lines.length ? lines.join("\n") : "...");
    out.push("");
  }
  return out.join("\n").replace(/\n+$/, "\n");
}

function pickLines(b: SubtitleBlock, useFixed: boolean): string[] {
  if (useFixed && b.fixedLines.length) return b.fixedLines;
  return b.originalLines.length ? b.originalLines : ["..."];
}
