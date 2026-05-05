import { NextRequest, NextResponse } from "next/server";
import { detectFormatFromName, parseSubtitles } from "@/lib/parser";
import { annotateBlocks } from "@/lib/parser/detect";
import { saveJob } from "@/lib/store/jobs";
import { runJob, summarizeLanguages } from "@/lib/store/runner";
import type { JobRecord } from "@/lib/store/types";
import { makeId, safeFilename } from "@/lib/util/ids";
import type { ModeConfig, ProcessingMode } from "@/lib/ai/modes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_EXT = new Set([".srt", ".vtt", ".txt"]);

const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB ?? "25") * 1024 * 1024;

interface UploadBody {
  fileName?: string;
  text?: string;
  mode?: ProcessingMode;
  glossary?: { from: string; to: string }[];
  customStyle?: string;
  profanity?: "soft" | "normal" | "strong";
  maxLineLength?: number;
  syncOffsetMs?: number;
  autoStart?: boolean;
}

export async function POST(req: NextRequest) {
  const ct = req.headers.get("content-type") ?? "";
  let payload: UploadBody = {};
  let rawText = "";
  let originalName = "subtitle.txt";

  if (ct.includes("multipart/form-data")) {
    const fd = await req.formData();
    const file = fd.get("file");
    if (file && typeof file !== "string") {
      const name = safeFilename(file.name || "subtitle.txt");
      const ext = name.toLowerCase().match(/\.[a-z]+$/)?.[0] ?? "";
      if (!ALLOWED_EXT.has(ext)) {
        return NextResponse.json(
          { error: `Unsupported file extension '${ext}'. Allowed: .srt, .vtt, .txt` },
          { status: 400 }
        );
      }
      const buf = Buffer.from(await file.arrayBuffer());
      if (buf.byteLength > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: `File too large (${buf.byteLength} bytes, max ${MAX_UPLOAD_BYTES})` },
          { status: 413 }
        );
      }
      rawText = buf.toString("utf8");
      originalName = name;
    } else {
      const t = fd.get("text");
      if (typeof t === "string" && t.length > 0) {
        rawText = t;
        originalName = (fd.get("fileName") as string) || "pasted.txt";
      }
    }
    const meta = fd.get("meta");
    if (typeof meta === "string" && meta) {
      try {
        payload = JSON.parse(meta);
      } catch {
        return NextResponse.json({ error: "Invalid meta JSON" }, { status: 400 });
      }
    }
  } else {
    payload = (await req.json().catch(() => ({}))) as UploadBody;
    rawText = payload.text ?? "";
    originalName = payload.fileName ?? "pasted.txt";
  }

  if (!rawText.trim()) {
    return NextResponse.json({ error: "No subtitle text provided" }, { status: 400 });
  }
  if (rawText.length > MAX_UPLOAD_BYTES * 1.5) {
    return NextResponse.json({ error: "Text too large" }, { status: 413 });
  }

  const fmt = detectFormatFromName(originalName);
  const parsed = parseSubtitles(rawText, fmt);
  if (!parsed.blocks.length) {
    return NextResponse.json(
      { error: "Could not parse any subtitle blocks from input" },
      { status: 400 }
    );
  }
  annotateBlocks(parsed.blocks);

  const jobId = makeId("job");
  const cfg: ModeConfig = {
    mode: payload.mode ?? "natural_polish",
    glossary: payload.glossary ?? [],
    customStyle: payload.customStyle,
    profanity: payload.profanity ?? "normal",
    maxLineLength: payload.maxLineLength ?? 42,
  };

  const job: JobRecord = {
    id: jobId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    fileName: originalName,
    format: parsed.format,
    status: "queued",
    cfg,
    warnings: parsed.warnings,
    blocks: parsed.blocks,
    progress: {
      totalBlocks: parsed.blocks.length,
      totalChunks: Math.max(1, Math.ceil(parsed.blocks.length / Number(process.env.CHUNK_SIZE ?? "80"))),
      processedBlocks: 0,
      processedChunks: 0,
      failedChunks: 0,
      repairedLines: 0,
    },
    languageSummary: summarizeLanguages(parsed.blocks),
  };
  await saveJob(job);

  if (payload.autoStart !== false) {
    runJob(jobId, cfg).catch((e) => console.error("runJob failed", e));
  }

  return NextResponse.json({ jobId, job });
}
