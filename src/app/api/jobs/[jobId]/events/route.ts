import { NextRequest } from "next/server";
import { getJob, getEmitter } from "@/lib/store/jobs";
import type { JobRecord } from "@/lib/store/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, { params }: { params: { jobId: string } }) {
  const job = await getJob(params.jobId);
  if (!job) {
    return new Response("not found", { status: 404 });
  }
  const emitter = getEmitter(job.id);

  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };
      send("snapshot", lite(job));

      const onUpdate = (j: JobRecord) => {
        send("update", lite(j));
        if (j.status === "done" || j.status === "failed") {
          emitter.off("update", onUpdate);
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // ignore
            }
          }
        }
      };
      emitter.on("update", onUpdate);

      const heartbeat = setInterval(() => {
        if (closed) {
          clearInterval(heartbeat);
          return;
        }
        try {
          controller.enqueue(enc.encode(`event: ping\ndata: ${Date.now()}\n\n`));
        } catch {
          closed = true;
          clearInterval(heartbeat);
        }
      }, 15000);

      req.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        emitter.off("update", onUpdate);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // ignore
          }
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}

function lite(j: JobRecord) {
  return {
    id: j.id,
    status: j.status,
    progress: j.progress,
    error: j.error,
    languageSummary: j.languageSummary,
  };
}
