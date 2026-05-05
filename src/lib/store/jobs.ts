import fs from "node:fs/promises";
import path from "node:path";
import { EventEmitter } from "node:events";
import type { JobRecord, JobProgress, JobStatus } from "./types";

const STORAGE_DIR = process.env.STORAGE_DIR
  ? path.resolve(process.cwd(), process.env.STORAGE_DIR)
  : path.resolve(process.cwd(), "storage");
const JOBS_DIR = path.join(STORAGE_DIR, "jobs");
const TTL_MIN = Number(process.env.JOB_TTL_MINUTES ?? "120");

let inited = false;
// Back the cross-cutting maps on globalThis so that Next.js dev mode
// on-demand route compilation and HMR don't end up giving different
// routes different module instances of this file (and therefore
// different, isolated `memJobs` / `emitters` maps). With globalThis
// backing, the runner's writes via /api/jobs/upload's module instance
// are visible to /api/jobs/[jobId] and the SSE events handler.
declare global {
  // eslint-disable-next-line no-var
  var __subfix_mem_jobs__: Map<string, JobRecord> | undefined;
  // eslint-disable-next-line no-var
  var __subfix_emitters__: Map<string, EventEmitter> | undefined;
  // eslint-disable-next-line no-var
  var __subfix_write_queues__: Map<string, Promise<void>> | undefined;
}
const memJobs: Map<string, JobRecord> =
  globalThis.__subfix_mem_jobs__ ??
  (globalThis.__subfix_mem_jobs__ = new Map());
const emitters: Map<string, EventEmitter> =
  globalThis.__subfix_emitters__ ??
  (globalThis.__subfix_emitters__ = new Map());
/** Serialize disk writes per-job so concurrent patchJob/saveJob calls
 * (e.g. fire-and-forget patches from onProgress and the final saveJob)
 * never interleave their fs.writeFile output. */
const writeQueues: Map<string, Promise<void>> =
  globalThis.__subfix_write_queues__ ??
  (globalThis.__subfix_write_queues__ = new Map());

async function writeFileAtomic(target: string, contents: string): Promise<void> {
  // Same-directory tmp file + rename = atomic on POSIX, so partial writes
  // never become visible to concurrent readers.
  const tmp = `${target}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  await fs.writeFile(tmp, contents, "utf8");
  try {
    await fs.rename(tmp, target);
  } catch (e) {
    try {
      await fs.unlink(tmp);
    } catch {
      // ignore
    }
    throw e;
  }
}

async function ensureInit() {
  if (inited) return;
  await fs.mkdir(JOBS_DIR, { recursive: true });
  inited = true;
  scheduleSweep();
}

function scheduleSweep() {
  if (TTL_MIN <= 0) return;
  setInterval(async () => {
    const cutoff = Date.now() - TTL_MIN * 60_000;
    for (const [id, job] of memJobs.entries()) {
      if (job.updatedAt < cutoff) {
        memJobs.delete(id);
        emitters.delete(id);
        try {
          await fs.unlink(path.join(JOBS_DIR, `${id}.json`));
        } catch {
          // ignore
        }
      }
    }
  }, 5 * 60_000).unref?.();
}

export function getEmitter(jobId: string): EventEmitter {
  let e = emitters.get(jobId);
  if (!e) {
    e = new EventEmitter();
    e.setMaxListeners(50);
    emitters.set(jobId, e);
  }
  return e;
}

export async function saveJob(job: JobRecord): Promise<void> {
  await ensureInit();
  job.updatedAt = Date.now();
  // Update the in-memory cache first so subsequent reads see the new state
  // immediately even if the queued disk write hasn't drained yet.
  memJobs.set(job.id, job);
  const target = path.join(JOBS_DIR, `${job.id}.json`);
  const contents = JSON.stringify(job);
  // Chain this write onto any in-flight write for the same job.
  const prev = writeQueues.get(job.id) ?? Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(() => writeFileAtomic(target, contents))
    .catch((e) => {
      console.warn("[jobs] failed to persist job", job.id, (e as Error).message);
    });
  writeQueues.set(job.id, next);
  await next;
  // Drop completed queue entry so the map doesn't grow unbounded.
  if (writeQueues.get(job.id) === next) writeQueues.delete(job.id);
  getEmitter(job.id).emit("update", job);
}

export async function getJob(id: string): Promise<JobRecord | null> {
  await ensureInit();
  const cached = memJobs.get(id);
  // Disk is the source of truth. The in-memory `memJobs` map is per
  // module-instance, and Next.js dev mode (on-demand route compilation,
  // HMR) can give different routes different module instances of this
  // file — meaning the runner's `saveJob` populates one memJobs while
  // a later GET handler reads from a different (stale) memJobs. To stay
  // correct under those conditions, prefer the disk file whenever it
  // exists, and only fall back to the cache if the file isn't there
  // (e.g. it was deleted by the TTL sweep but the runner still holds it).
  try {
    const raw = await fs.readFile(path.join(JOBS_DIR, `${id}.json`), "utf8");
    const job = JSON.parse(raw) as JobRecord;
    memJobs.set(id, job);
    return job;
  } catch {
    return cached ?? null;
  }
}

export async function patchJob(
  id: string,
  patch: Partial<JobRecord> & { progress?: Partial<JobProgress> }
): Promise<JobRecord | null> {
  const job = await getJob(id);
  if (!job) return null;
  const next: JobRecord = {
    ...job,
    ...patch,
    progress: { ...job.progress, ...(patch.progress ?? {}) },
    updatedAt: Date.now(),
  };
  await saveJob(next);
  return next;
}

export async function setJobStatus(id: string, status: JobStatus, error?: string) {
  return patchJob(id, { status, error });
}

export async function listRecentJobs(limit = 10): Promise<JobRecord[]> {
  await ensureInit();
  const all = Array.from(memJobs.values()).sort(
    (a, b) => b.updatedAt - a.updatedAt
  );
  return all.slice(0, limit);
}
