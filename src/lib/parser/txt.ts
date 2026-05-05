import type { ParseResult, SubtitleBlock } from "./types";

/**
 * TXT fallback parser. Splits the text into "blocks" of 1-2 lines each, with
 * synthetic 2.5-second timestamps that the user can re-sync later. We only
 * fall back to this when SRT/VTT parsing produced no blocks.
 */
export function parseTxt(input: string): ParseResult {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  const rawLines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const blocks: SubtitleBlock[] = [];
  const warnings: string[] = [
    "Plain text input - synthetic timestamps were generated. Use 'sync offset' if needed.",
  ];

  const PER_BLOCK = 2500;
  rawLines.forEach((line, idx) => {
    blocks.push({
      index: idx + 1,
      startMs: idx * PER_BLOCK,
      endMs: idx * PER_BLOCK + PER_BLOCK,
      originalLines: [line],
      fixedLines: [],
    });
  });

  return { format: "txt", blocks, warnings };
}

export function stringifyTxt(blocks: { fixedLines: string[]; originalLines: string[] }[], useFixed = true): string {
  return blocks
    .map((b) => {
      const lines = useFixed && b.fixedLines.length ? b.fixedLines : b.originalLines;
      return (lines.length ? lines : ["..."]).join(" ");
    })
    .join("\n");
}
