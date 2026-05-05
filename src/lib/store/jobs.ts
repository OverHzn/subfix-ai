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
const memJobs: Map<string, JobRecord> = new Map();
const emitters: Map<string, EventEmitter> = new Map();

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
  memJobs.set(job.id, job);
  try {
    await fs.writeFile(
      path.join(JOBS_DIR, `${job.id}.json`),
      JSON.stringify(job),
      "utf8"
    );
  } catch (e) {
    console.warn("[jobs] failed to persist job", job.id, (e as Error).message);
  }
  getEmitter(job.id).emit("update", job);
}

export async function getJob(id: string): Promise<JobRecord | null> {
  await ensureInit();
  const cached = memJobs.get(id);
  if (cached) return cached;
  try {
    const raw = await fs.readFile(path.join(JOBS_DIR, `${id}.json`), "utf8");
    const job = JSON.parse(raw) as JobRecord;
    memJobs.set(id, job);
    return job;
  } catch {
    return null;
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
