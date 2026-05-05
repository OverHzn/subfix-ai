import { NextResponse } from "next/server";
import { aiConfigured } from "@/lib/ai/provider";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ok: true,
    name: "SubFix AI",
    providers: aiConfigured(),
    chunkSize: Number(process.env.CHUNK_SIZE ?? "80"),
    maxUploadMb: Number(process.env.MAX_UPLOAD_MB ?? "25"),
  });
}
