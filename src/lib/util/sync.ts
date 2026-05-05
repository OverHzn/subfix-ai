import type { SubtitleBlock } from "../parser/types";

export function applyOffset(blocks: SubtitleBlock[], offsetMs: number): SubtitleBlock[] {
  if (!offsetMs) return blocks;
  return blocks.map((b) => ({
    ...b,
    startMs: Math.max(0, b.startMs + offsetMs),
    endMs: Math.max(0, b.endMs + offsetMs),
  }));
}

/**
 * Hard-cap each block's fixed lines at `maxLen` characters per line, splitting
 * into at most 2 lines.
 */
export function enforceLineLength(blocks: SubtitleBlock[], maxLen: number | undefined): SubtitleBlock[] {
  if (!maxLen || maxLen <= 0) return blocks;
  return blocks.map((b) => {
    const lines = b.fixedLines.length ? b.fixedLines : b.originalLines;
    const merged = lines.join(" ").trim();
    if (merged.length <= maxLen) {
      return { ...b, fixedLines: lines };
    }
    const words = merged.split(/\s+/);
    const out: string[] = ["", ""];
    let row = 0;
    for (const w of words) {
      const candidate = out[row] ? `${out[row]} ${w}` : w;
      if (candidate.length > maxLen && row === 0 && out[1].length === 0) {
        row = 1;
        out[1] = w;
      } else if (candidate.length > maxLen && row === 1) {
        out[1] += `… `;
        break;
      } else {
        out[row] = candidate;
      }
    }
    return { ...b, fixedLines: out.filter(Boolean) };
  });
}
