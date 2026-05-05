import { processBlocks } from "../ai/processor";
import { aiConfigured } from "../ai/provider";
import type { ModeConfig } from "../ai/modes";
import { detectLanguages } from "../parser/detect";
import type { SubtitleBlock } from "../parser/types";
import { enforceLineLength } from "../util/sync";
import { getJob, patchJob, saveJob, setJobStatus } from "./jobs";
import type { JobLanguageSummary } from "./types";

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = (err as { name?: unknown }).name;
  return name === "AbortError";
}

// Back the active-controllers map on globalThis so that Next.js dev-mode
// hot reloads don't accidentally produce two separate maps (one used by the
// route that started the job, another used by the route handling cancel).
declare global {
  // eslint-disable-next-line no-var
  var __subfix_active_jobs__: Map<string, AbortController> | undefined;
}
const ACTIVE: Map<string, AbortController> =
  globalThis.__subfix_active_jobs__ ?? (globalThis.__subfix_active_jobs__ = new Map());

export function isJobActive(id: string): boolean {
  return ACTIVE.has(id);
}

export function cancelJob(id: string): boolean {
  const c = ACTIVE.get(id);
  if (!c) return false;
  c.abort();
  ACTIVE.delete(id);
  return true;
}

export function summarizeLanguages(blocks: SubtitleBlock[]): JobLanguageSummary {
  const byLang: Record<string, number> = {};
  let suspicious = 0;
  for (const b of blocks) {
    const langs = b.detectedLangs ?? [];
    for (const l of langs) {
      byLang[l] = (byLang[l] ?? 0) + 1;
    }
    if (b.suspicious) suspicious++;
  }
  return { byLang, suspicious };
}

export async function runJob(id: string, cfg: ModeConfig): Promise<void> {
  // Refuse to start a parallel runner for the same job — otherwise the
  // second runner would overwrite the AbortController in ACTIVE and the
  // first runner becomes uncancellable.
  if (ACTIVE.has(id)) {
    console.warn("[runner] runJob skipped — job already active:", id);
    return;
  }

  const job = await getJob(id);
  if (!job) throw new Error(`Unknown job ${id}`);

  const cfgs = aiConfigured();
  if (!cfgs.groq && !cfgs.openai) {
    await setJobStatus(
      id,
      "failed",
      "No AI provider configured. Set GROQ_API_KEY or OPENAI_API_KEY in .env.local."
    );
    return;
  }

  const ctl = new AbortController();
  ACTIVE.set(id, ctl);
  try {
    await patchJob(id, { status: "processing", cfg });
    const chunkSize = Number(process.env.CHUNK_SIZE ?? "80");
    const maxRetries = Number(process.env.MAX_RETRIES ?? "3");
    const concurrency = Number(process.env.CONCURRENCY ?? "2");

    const { blocks: result, totals } = await processBlocks(job.blocks, {
      cfg,
      chunkSize,
      maxRetries,
      concurrency,
      signal: ctl.signal,
      onProgress: (p) => {
        patchJob(id, {
          progress: {
            totalBlocks: p.totalBlocks,
            totalChunks: p.totalChunks,
            processedBlocks: p.processedBlocks,
            processedChunks: p.processedChunks,
            failedChunks: p.failedChunks,
            repairedLines: p.repairedLines,
            currentChunk: p.currentChunk,
            message: p.message,
          },
        }).catch(() => undefined);
      },
    });

    if (ctl.signal.aborted) {
      // Defensive: processBlocks already throws AbortError on abort, but if a
      // future change ever made it return early on abort, this would still
      // prevent us from clobbering the "paused" status with "done".
      const e = new Error("Aborted");
      e.name = "AbortError";
      throw e;
    }

    // Belt-and-braces: even if the abort signal somehow didn't propagate, if
    // the cancel route already wrote `paused` to mem/disk, respect it instead
    // of clobbering it back to `done`.
    const current = await getJob(id);
    if (current?.status === "paused") return;

    const enforced = enforceLineLength(result, cfg.maxLineLength);

    for (const b of enforced) {
      const txt = (b.fixedLines.length ? b.fixedLines : b.originalLines).join(" ");
      const det = detectLanguages(txt);
      b.detectedLangs = det.langs;
      b.suspicious = det.suspicious && (!b.fixedLines.length || det.langs.some((l) => l !== "id"));
      b.suspicionReason = det.reason;
    }

    // Final guard right before the terminal write — minimises the race
    // window between the `paused` check and the `done` write.
    if (ctl.signal.aborted) {
      const e = new Error("Aborted");
      e.name = "AbortError";
      throw e;
    }
    const fresh = await getJob(id);
    if (fresh?.status === "paused") return;

    await saveJob({
      ...job,
      status: "done",
      blocks: enforced,
      languageSummary: summarizeLanguages(enforced),
      updatedAt: Date.now(),
      progress: {
        totalBlocks: totals.totalBlocks,
        totalChunks: totals.totalChunks,
        processedBlocks: totals.processedBlocks,
        processedChunks: totals.processedChunks,
        failedChunks: totals.failedChunks,
        repairedLines: totals.repairedLines,
        message: "Done",
      },
    });
  } catch (err) {
    if (isAbortError(err)) {
      await setJobStatus(id, "paused", "Cancelled by user");
    } else {
      await setJobStatus(id, "failed", (err as Error).message);
    }
  } finally {
    ACTIVE.delete(id);
  }
}
