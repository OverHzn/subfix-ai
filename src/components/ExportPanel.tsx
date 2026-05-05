"use client";
import { useState } from "react";
import type { JobStatus } from "@/lib/store/types";
import { useToast } from "./Toast";

interface Props {
  jobId: string;
  fileName: string;
  status: JobStatus;
  defaultOffsetMs: number;
}

export function ExportPanel({ jobId, fileName, status, defaultOffsetMs }: Props) {
  const [format, setFormat] = useState<"srt" | "vtt" | "txt">("srt");
  const [variant, setVariant] = useState<"polished" | "fixed" | "original">("polished");
  const [offsetMs, setOffsetMs] = useState(defaultOffsetMs);
  const toast = useToast();
  const disabled = status !== "done" && status !== "paused" && status !== "failed";

  async function download() {
    try {
      const res = await fetch(
        `/api/jobs/${jobId}/export?format=${format}&variant=${variant}&offsetMs=${offsetMs}`
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Export failed");
      }
      const blob = await res.blob();
      const cd = res.headers.get("content-disposition") ?? "";
      const m = cd.match(/filename="([^"]+)"/);
      const name = m?.[1] ?? `${fileName}.${format}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast.push("success", `Downloaded ${name}`);
    } catch (e) {
      toast.push("error", (e as Error).message);
    }
  }

  return (
    <section className="glass-strong p-6">
      <h2 className="text-lg font-semibold tracking-tight">Export</h2>
      <p className="mt-1 text-sm text-white/60">
        Download the polished subtitle. File will be named{" "}
        <code className="text-neon-green">{fileName.replace(/\.[a-z]+$/i, "")}_indonesia_{variant}.{format}</code>.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div>
          <label className="label">Format</label>
          <select className="input mt-1" value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
            <option value="srt">.srt (SubRip)</option>
            <option value="vtt">.vtt (WebVTT)</option>
            <option value="txt">.txt (plain text)</option>
          </select>
        </div>
        <div>
          <label className="label">Variant</label>
          <select className="input mt-1" value={variant} onChange={(e) => setVariant(e.target.value as typeof variant)}>
            <option value="polished">Indonesian polished</option>
            <option value="fixed">Indonesian fixed</option>
            <option value="original">Original (untouched)</option>
          </select>
        </div>
        <div>
          <label className="label">Sync offset (ms)</label>
          <input
            type="number"
            className="input mt-1"
            value={offsetMs}
            onChange={(e) => setOffsetMs(Number(e.target.value) || 0)}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={download} disabled={disabled}>
          ⤓ Download {format.toUpperCase()}
        </button>
        {disabled && <span className="text-xs text-white/50">Available once processing completes</span>}
      </div>
    </section>
  );
}
