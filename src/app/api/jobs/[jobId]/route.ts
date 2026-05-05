import { NextRequest, NextResponse } from "next/server";
import { cancelJob, runJob } from "@/lib/store/runner";
import { getJob, patchJob } from "@/lib/store/jobs";
import type { ModeConfig } from "@/lib/ai/modes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { jobId: string } }) {
  const job = await getJob(params.jobId);
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(job);
}

interface PatchBody {
  action?: "resume" | "cancel" | "rerun";
  cfg?: Partial<ModeConfig>;
}

export async function POST(req: NextRequest, { params }: { params: { jobId: string } }) {
  const body = (await req.json().catch(() => ({}))) as PatchBody;
  const job = await getJob(params.jobId);
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (body.action === "cancel") {
    cancelJob(job.id);
    await patchJob(job.id, { status: "paused" });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "resume" || body.action === "rerun") {
    const cfg: ModeConfig = { ...job.cfg, ...(body.cfg ?? {}) };
    await patchJob(job.id, { status: "queued", cfg });
    runJob(job.id, cfg).catch((e) => console.error("runJob failed", e));
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
