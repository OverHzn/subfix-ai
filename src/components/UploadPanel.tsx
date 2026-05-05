"use client";
import { useCallback, useRef, useState } from "react";
import { useToast } from "./Toast";

interface Props {
  disabled?: boolean;
  onUploaded: (jobId: string, fileName: string) => void;
  modeSettings: () => Record<string, unknown>;
}

const ACCEPT = ".srt,.vtt,.txt";

export function UploadPanel({ disabled, onUploaded, modeSettings }: Props) {
  const [hover, setHover] = useState(false);
  const [pasted, setPasted] = useState("");
  const [uploading, setUploading] = useState(false);
  const [previewName, setPreviewName] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const submitFile = useCallback(
    async (file: File) => {
      setUploading(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("meta", JSON.stringify(modeSettings()));
        const res = await fetch("/api/jobs/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Upload failed");
        toast.push("success", `Loaded ${file.name} - processing started`);
        onUploaded(data.jobId, file.name);
      } catch (e) {
        toast.push("error", (e as Error).message);
      } finally {
        setUploading(false);
      }
    },
    [modeSettings, onUploaded, toast]
  );

  const submitText = useCallback(async () => {
    if (!pasted.trim()) return;
    setUploading(true);
    try {
      const res = await fetch("/api/jobs/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          text: pasted,
          fileName: "pasted.srt",
          ...modeSettings(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      toast.push("success", "Pasted text loaded - processing started");
      onUploaded(data.jobId, "pasted.srt");
    } catch (e) {
      toast.push("error", (e as Error).message);
    } finally {
      setUploading(false);
    }
  }, [pasted, modeSettings, onUploaded, toast]);

  const handleFile = useCallback(
    (file: File) => {
      const ext = file.name.toLowerCase().match(/\.[a-z]+$/)?.[0] ?? "";
      if (![".srt", ".vtt", ".txt"].includes(ext)) {
        toast.push("error", `Unsupported file type ${ext}`);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setPreviewName(file.name);
        const txt = String(reader.result ?? "");
        setPreviewText(txt.slice(0, 4000));
      };
      reader.readAsText(file);
      submitFile(file);
    },
    [submitFile, toast]
  );

  return (
    <section className="glass-strong p-6">
      <h2 className="text-lg font-semibold tracking-tight">1. Upload subtitle</h2>
      <p className="mt-1 text-sm text-white/60">
        Drop a <code className="text-neon-green">.srt</code>, <code className="text-neon-green">.vtt</code> or{" "}
        <code className="text-neon-green">.txt</code> file, or paste a transcript below. Format is auto-detected.
      </p>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setHover(true);
        }}
        onDragLeave={() => setHover(false)}
        onDrop={(e) => {
          e.preventDefault();
          setHover(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
        onClick={() => inputRef.current?.click()}
        className={`mt-4 flex h-44 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed transition-all ${
          hover
            ? "border-neon-green/70 bg-neon-green/5"
            : "border-white/15 bg-white/[0.02] hover:border-white/30 hover:bg-white/[0.04]"
        } ${disabled ? "pointer-events-none opacity-50" : ""}`}
      >
        <div className="text-3xl">📄</div>
        <div className="mt-2 text-sm font-medium">Drag &amp; drop, or click to choose a file</div>
        <div className="mt-1 text-xs text-white/40">SRT / VTT / TXT, max upload size from .env</div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
      </div>

      <details className="mt-4 group">
        <summary className="cursor-pointer text-sm text-white/70 hover:text-white">
          Or paste subtitle text directly
        </summary>
        <textarea
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          placeholder={"1\n00:00:01,000 --> 00:00:04,000\nMessy line here..."}
          spellCheck={false}
          className="input mt-3 h-40 font-mono text-xs"
        />
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            disabled={!pasted.trim() || uploading}
            onClick={submitText}
            className="btn-primary"
          >
            Process pasted text
          </button>
          {uploading && <span className="text-xs text-white/60">Uploading…</span>}
        </div>
      </details>

      {previewName && (
        <div className="mt-4">
          <div className="label mb-1">Preview · {previewName}</div>
          <pre className="glass max-h-44 overflow-auto p-3 font-mono text-[11px] leading-5 text-white/70">
            {previewText}
            {previewText.length >= 4000 ? "\n…" : ""}
          </pre>
        </div>
      )}
    </section>
  );
}
