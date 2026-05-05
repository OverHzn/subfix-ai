import { NextRequest } from "next/server";
import { stringifySubtitles } from "@/lib/parser";
import type { SubtitleFormat } from "@/lib/parser/types";
import { getJob } from "@/lib/store/jobs";
import { applyOffset } from "@/lib/util/sync";
import { exportName } from "@/lib/util/ids";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: { jobId: string } }) {
  const url = new URL(req.url);
  const fmt = (url.searchParams.get("format") ?? "srt").toLowerCase() as SubtitleFormat;
  const variant = url.searchParams.get("variant") ?? "polished"; // polished | original
  const offset = Number(url.searchParams.get("offsetMs") ?? "0");

  const job = await getJob(params.jobId);
  if (!job) return new Response("not found", { status: 404 });

  const blocks = applyOffset(job.blocks, offset);

  let suffix = "indonesia_polished";
  let useFixed = true;
  if (variant === "original") {
    useFixed = false;
    suffix = "original";
  } else if (variant === "fixed") {
    suffix = "indonesia_fixed";
  }

  const text = stringifySubtitles(blocks, fmt === "vtt" || fmt === "srt" || fmt === "txt" ? fmt : "srt", useFixed);
  const fileName = exportName(job.fileName, suffix, fmt);
  const mime = fmt === "vtt" ? "text/vtt" : fmt === "txt" ? "text/plain" : "application/x-subrip";

  return new Response(text, {
    headers: {
      "content-type": `${mime}; charset=utf-8`,
      "content-disposition": `attachment; filename="${fileName}"`,
      "cache-control": "no-store",
    },
  });
}
