import { NextRequest, NextResponse } from "next/server";
import { aiChat } from "@/lib/ai/provider";
import { buildSystemPrompt } from "@/lib/ai/modes";
import { stripAiPreamble } from "@/lib/parser/sanitize";
import { getJob, saveJob } from "@/lib/store/jobs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface PatchBody {
  fixedLines?: string[];
  action?: "translate" | "polish" | "replaceGarbage";
  text?: string; // optional override input
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { jobId: string; blockIndex: string } }
) {
  const job = await getJob(params.jobId);
  if (!job) return NextResponse.json({ error: "not found" }, { status: 404 });
  const idx = Number(params.blockIndex);
  if (!Number.isFinite(idx) || idx < 0 || idx >= job.blocks.length) {
    return NextResponse.json({ error: "bad block index" }, { status: 400 });
  }
  const body = (await req.json().catch(() => ({}))) as PatchBody;

  const block = job.blocks[idx];

  if (Array.isArray(body.fixedLines) && body.action == null) {
    block.fixedLines = body.fixedLines.map((l) => l.trim()).filter(Boolean);
    if (!block.fixedLines.length) block.fixedLines = ["..."];
    block.userEdited = true;
    block.processed = true;
    await saveJob(job);
    return NextResponse.json({ ok: true, block });
  }

  if (body.action === "translate" || body.action === "polish" || body.action === "replaceGarbage") {
    const sys = buildSystemPrompt({ ...job.cfg, mode: body.action === "translate" ? "translate_only" : body.action === "polish" ? "natural_polish" : "quick_fix" });
    const single = `1\n00:00:00,000 --> 00:00:05,000\n${(body.text ?? block.originalLines.join("\n")).trim()}`;
    const { text } = await aiChat({
      messages: [
        { role: "system", content: sys },
        { role: "user", content: single },
      ],
      temperature: 0.3,
      maxTokens: 500,
    });
    const cleaned = stripAiPreamble(text);
    const lines = extractLines(cleaned);
    block.fixedLines = lines.length ? lines : ["..."];
    block.processed = true;
    block.userEdited = false;
    await saveJob(job);
    return NextResponse.json({ ok: true, block });
  }

  return NextResponse.json({ error: "no action" }, { status: 400 });
}

function extractLines(srt: string): string[] {
  const lines = srt.split(/\r?\n/).map((l) => l.trim());
  // Drop block number, timestamp lines.
  return lines.filter((l) => !!l && !/^\d+$/.test(l) && !/-->/.test(l));
}
