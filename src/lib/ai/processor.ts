import { blocksToSrtText, chunkBlocks } from "../parser/chunk";
import { stripAiPreamble, cleanLine } from "../parser/sanitize";
import { reconcileChunk, validateSrt } from "../parser/validate";
import type { SubtitleBlock } from "../parser/types";
import { aiChat } from "./provider";
import { buildSystemPrompt, type ModeConfig } from "./modes";

const STRICTER_HINT =
  "\n\nThe previous attempt failed validation. Output ONLY a valid SRT block: each block must have its number on its own line, then the timestamp line `HH:MM:SS,mmm --> HH:MM:SS,mmm`, then 1-2 lines of dialogue. NO markdown fences. NO commentary.";

export interface ProcessOptions {
  cfg: ModeConfig;
  /** Number of blocks per chunk. */
  chunkSize?: number;
  /** Max retry attempts per chunk. */
  maxRetries?: number;
  /** Concurrency for chunk processing. */
  concurrency?: number;
  /** Called when a chunk's status changes. */
  onProgress?: (p: ProgressEvent) => void;
  /** Cancel everything. */
  signal?: AbortSignal;
}

export type ChunkStatus = "pending" | "running" | "ok" | "failed";
export interface ProgressEvent {
  totalBlocks: number;
  totalChunks: number;
  processedBlocks: number;
  processedChunks: number;
  failedChunks: number;
  /** Number of blocks whose fixed text differs from the original so far. */
  repairedLines: number;
  currentChunk?: number;
  message?: string;
}

export interface ProcessResult {
  blocks: SubtitleBlock[];
  totals: ProgressEvent;
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = (err as { name?: unknown }).name;
  return name === "AbortError";
}

function blockChanged(orig: SubtitleBlock, fixedLines: string[]): boolean {
  if (!fixedLines.length) return false;
  const a = orig.originalLines.join("\n");
  const b = fixedLines.join("\n");
  return a !== b;
}

/**
 * Process a list of subtitle blocks through the AI with chunking, retries,
 * validation and reconciliation. Always returns blocks of equal length to
 * the input - timestamps and numbering are preserved.
 *
 * Returns an authoritative `totals` object so the caller doesn't have to
 * read it back from a (potentially stale) store.
 */
export async function processBlocks(
  blocks: SubtitleBlock[],
  opts: ProcessOptions
): Promise<ProcessResult> {
  const chunkSize = opts.chunkSize ?? 80;
  const maxRetries = opts.maxRetries ?? 3;
  const concurrency = Math.max(1, opts.concurrency ?? 2);
  const chunks = chunkBlocks(blocks, chunkSize);

  const merged: SubtitleBlock[] = blocks.map((b) => ({ ...b }));

  const totals: ProgressEvent = {
    totalBlocks: blocks.length,
    totalChunks: chunks.length,
    processedBlocks: 0,
    processedChunks: 0,
    failedChunks: 0,
    repairedLines: 0,
  };

  let cursor = 0;

  function recountRepairedFor(chunkIdx: number, chunk: SubtitleBlock[]) {
    let added = 0;
    for (let i = 0; i < chunk.length; i++) {
      const m = merged[chunkIdx * chunkSize + i];
      if (blockChanged(chunk[i], m.fixedLines)) added++;
    }
    totals.repairedLines += added;
  }

  async function worker() {
    while (true) {
      if (opts.signal?.aborted) {
        const e = new Error("Aborted");
        e.name = "AbortError";
        throw e;
      }
      const idx = cursor++;
      if (idx >= chunks.length) return;
      const chunk = chunks[idx];
      opts.onProgress?.({ ...totals, currentChunk: idx + 1, message: `Chunk ${idx + 1}/${chunks.length}` });

      let attempt = 0;
      let ok = false;
      while (attempt < maxRetries && !ok) {
        if (opts.signal?.aborted) {
          const e = new Error("Aborted");
          e.name = "AbortError";
          throw e;
        }
        try {
          const stricter = attempt > 0;
          const fixedChunk = await processChunk(chunk, opts.cfg, stricter, opts.signal);
          for (let i = 0; i < fixedChunk.length; i++) {
            merged[idx * chunkSize + i] = fixedChunk[i];
          }
          ok = true;
        } catch (err) {
          if (isAbortError(err)) throw err;
          attempt++;
          if (attempt >= maxRetries) {
            // Fallback: keep original timestamps + cleaned text.
            for (let i = 0; i < chunk.length; i++) {
              const src = chunk[i];
              merged[idx * chunkSize + i] = {
                ...src,
                fixedLines: src.originalLines.map(cleanLine),
                processed: true,
              };
            }
            totals.failedChunks++;
            opts.onProgress?.({
              ...totals,
              currentChunk: idx + 1,
              message: `Chunk ${idx + 1} failed after ${maxRetries} attempts: ${(err as Error).message}`,
            });
          }
        }
      }
      recountRepairedFor(idx, chunk);
      totals.processedChunks++;
      totals.processedBlocks += chunk.length;
      opts.onProgress?.({ ...totals, currentChunk: idx + 1 });
    }
  }

  const workers: Promise<void>[] = [];
  for (let i = 0; i < concurrency; i++) workers.push(worker());
  await Promise.all(workers);
  return { blocks: merged, totals };
}

async function processChunk(
  chunk: SubtitleBlock[],
  cfg: ModeConfig,
  stricter: boolean,
  signal?: AbortSignal
): Promise<SubtitleBlock[]> {
  const system = buildSystemPrompt(cfg) + (stricter ? STRICTER_HINT : "");
  const user = blocksToSrtText(chunk);

  const { text } = await aiChat({
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature: cfg.mode === "strict" ? 0.1 : 0.4,
    maxTokens: 4000,
    signal,
  });

  const cleaned = stripAiPreamble(text);
  const v = validateSrt(cleaned);
  if (!v.valid && v.blocks.length === 0) {
    throw new Error(v.errors.join("; "));
  }
  const { merged } = reconcileChunk(chunk, v.blocks);
  return merged;
}
