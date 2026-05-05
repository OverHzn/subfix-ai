import type { SubtitleBlock } from "./types";

/**
 * Split blocks into batches of `size` items. Never splits inside a block.
 */
export function chunkBlocks<T>(blocks: T[], size: number): T[][] {
  const out: T[][] = [];
  if (size <= 0) size = 80;
  for (let i = 0; i < blocks.length; i += size) {
    out.push(blocks.slice(i, i + size));
  }
  return out;
}

export function blocksToSrtText(blocks: SubtitleBlock[]): string {
  return blocks
    .map((b) => {
      const lines = b.originalLines.length ? b.originalLines : ["..."];
      return `${b.index}\n${msToSrt(b.startMs)} --> ${msToSrt(b.endMs)}\n${lines.join("\n")}`;
    })
    .join("\n\n");
}

function msToSrt(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) ms = 0;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(millis, 3)}`;
}
function pad(n: number, w: number): string {
  return String(n).padStart(w, "0");
}
