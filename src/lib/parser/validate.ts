import { parseSrt } from "./srt";
import type { SubtitleBlock } from "./types";

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  blocks: SubtitleBlock[];
}

/**
 * Validate an SRT chunk that came back from the AI. Ensures every block has
 * a number, a timestamp and at least one line. If a block is missing/empty
 * we replace its text with "..." (per spec), but timestamps must be intact.
 */
export function validateSrt(input: string): ValidationResult {
  const errors: string[] = [];
  const { blocks } = parseSrt(input);
  if (blocks.length === 0) {
    errors.push("No subtitle blocks parsed");
    return { valid: false, errors, blocks: [] };
  }

  let prev = -Infinity;
  for (const b of blocks) {
    if (b.startMs < 0 || b.endMs <= b.startMs) {
      errors.push(`Block ${b.index}: bad timestamp ${b.startMs}->${b.endMs}`);
    }
    if (b.endMs < prev) {
      errors.push(`Block ${b.index}: timestamps go backwards`);
    }
    prev = b.endMs;
    if (b.originalLines.every((l) => !l.trim())) {
      b.originalLines = ["..."];
    }
  }
  return { valid: errors.length === 0, errors, blocks };
}

/**
 * Reconcile AI output back onto the input chunk. We KEEP the input timestamps
 * and numbering (per spec) and only adopt the AI's text lines, matching by
 * order. This makes it impossible for the AI to drift timestamps even if it
 * hallucinates them.
 */
export function reconcileChunk(
  input: SubtitleBlock[],
  aiBlocks: SubtitleBlock[]
): { merged: SubtitleBlock[]; mismatched: number } {
  let mismatched = 0;
  const merged = input.map((src, i) => {
    const ai = aiBlocks[i];
    let lines: string[];
    if (!ai || !ai.originalLines.length) {
      mismatched++;
      lines = src.originalLines.length ? src.originalLines : ["..."];
    } else {
      lines = ai.originalLines.map((l) => l.trim()).filter(Boolean);
      if (!lines.length) lines = ["..."];
    }
    return {
      ...src,
      fixedLines: lines,
      processed: true,
    };
  });
  return { merged, mismatched };
}
