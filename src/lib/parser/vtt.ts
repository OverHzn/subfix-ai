import { parseTimestamp, formatVttTime } from "./time";
import type { ParseResult, SubtitleBlock } from "./types";

/**
 * Minimal WebVTT parser - tolerant of cue identifiers, NOTE/STYLE/REGION
 * blocks (skipped) and missing milliseconds.
 */
export function parseVtt(input: string): ParseResult {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const lines = text.split("\n");
  const warnings: string[] = [];
  const blocks: SubtitleBlock[] = [];
  let i = 0;
  if (lines[0]?.startsWith("WEBVTT")) i = 1;

  let nextIndex = 1;
  while (i < lines.length) {
    while (i < lines.length && lines[i].trim() === "") i++;
    if (i >= lines.length) break;

    const headerLine = lines[i];
    if (/^(NOTE|STYLE|REGION)\b/.test(headerLine)) {
      while (i < lines.length && lines[i].trim() !== "") i++;
      continue;
    }

    let cueId: string | undefined;
    if (!headerLine.includes("-->")) {
      cueId = headerLine.trim();
      i++;
      if (i >= lines.length) break;
    }

    const tsLine = lines[i];
    if (!tsLine.includes("-->")) {
      warnings.push(`Bad cue header at line ${i + 1}: ${tsLine}`);
      i++;
      continue;
    }
    const [startStr, rest] = tsLine.split(/\s*-->\s*/);
    const endStr = (rest ?? "").split(/\s+/)[0];
    const startMs = parseTimestamp(startStr ?? "");
    const endMs = parseTimestamp(endStr ?? "");
    i++;
    if (startMs === null || endMs === null) {
      warnings.push(`Bad timestamp at line ${i}: ${tsLine}`);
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
      rawIndex: cueId && /^\d+$/.test(cueId) ? Number(cueId) : undefined,
      startMs,
      endMs,
      originalLines: textLines.length ? textLines : ["..."],
      fixedLines: [],
    });
  }
  return { format: "vtt", blocks, warnings };
}

export function stringifyVtt(blocks: SubtitleBlock[], useFixed = true): string {
  const out: string[] = ["WEBVTT", ""];
  for (const b of blocks) {
    out.push(String(b.index));
    out.push(`${formatVttTime(b.startMs)} --> ${formatVttTime(b.endMs)}`);
    const lines = useFixed && b.fixedLines.length ? b.fixedLines : b.originalLines;
    out.push(lines.length ? lines.join("\n") : "...");
    out.push("");
  }
  return out.join("\n");
}
