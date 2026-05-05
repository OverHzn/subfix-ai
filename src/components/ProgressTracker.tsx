"use client";
import type { JobLanguageSummary, JobStatus, JobProgress } from "@/lib/store/types";

interface Props {
  status: JobStatus;
  progress: JobProgress;
  langs?: JobLanguageSummary;
  fileName?: string;
  onCancel?: () => void;
  onRerun?: () => void;
}

const STATUS_LABEL: Record<JobStatus, string> = {
  queued: "Queued",
  parsing: "Parsing",
  processing: "Processing",
  paused: "Paused",
  done: "Done",
  failed: "Failed",
};

const STATUS_COLOR: Record<JobStatus, string> = {
  queued: "text-white/60",
  parsing: "text-neon-blue",
  processing: "text-neon-blue",
  paused: "text-amber-300",
  done: "text-neon-green",
  failed: "text-rose-300",
};

export function ProgressTracker({ status, progress, langs, fileName, onCancel, onRerun }: Props) {
  const pct = progress.totalBlocks
    ? Math.min(100, Math.round((progress.processedBlocks / progress.totalBlocks) * 100))
    : 0;
  return (
    <section className="glass-strong p-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-lg font-semibold tracking-tight">Progress</div>
          {fileName && <div className="text-xs text-white/40">{fileName}</div>}
        </div>
        <div className={`chip ${STATUS_COLOR[status]} border-current/30`}>{STATUS_LABEL[status]}</div>
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/5">
        <div
          className="h-full bg-gradient-to-r from-neon-green to-neon-blue transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-white/50">
        <span>
          {progress.processedBlocks} / {progress.totalBlocks} blocks
        </span>
        <span>
          chunk {progress.processedChunks}/{progress.totalChunks}
          {progress.currentChunk && status === "processing" ? ` (current ${progress.currentChunk})` : ""}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Total blocks" value={progress.totalBlocks} />
        <Stat label="Processed" value={progress.processedBlocks} />
        <Stat label="Repaired" value={progress.repairedLines} accent="green" />
        <Stat label="Failed chunks" value={progress.failedChunks} accent={progress.failedChunks ? "red" : undefined} />
      </div>

      {langs && (
        <div className="mt-4">
          <div className="label mb-1">Languages detected</div>
          <div className="flex flex-wrap gap-1">
            {Object.entries(langs.byLang)
              .sort((a, b) => b[1] - a[1])
              .map(([lang, n]) => (
                <span key={lang} className="chip">
                  <span className="text-white/80">{lang}</span>
                  <span className="text-white/40">×{n}</span>
                </span>
              ))}
            {langs.suspicious > 0 && (
              <span className="chip border-amber-300/40 text-amber-200">
                ⚑ {langs.suspicious} suspicious
              </span>
            )}
          </div>
        </div>
      )}

      {progress.message && (
        <div className="mt-3 text-xs text-white/50">{progress.message}</div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {(status === "processing" || status === "queued") && (
          <button type="button" className="btn-danger" onClick={onCancel}>
            Cancel
          </button>
        )}
        {(status === "paused" || status === "failed" || status === "done") && (
          <button type="button" className="btn-secondary" onClick={onRerun}>
            Re-run with current settings
          </button>
        )}
      </div>
    </section>
  );
}

function Stat({ label, value, accent }: { label: string; value: number; accent?: "green" | "red" }) {
  const cls =
    accent === "green"
      ? "text-neon-green"
      : accent === "red"
        ? "text-rose-300"
        : "text-white";
  return (
    <div className="stat-card">
      <div className="label">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${cls}`}>{value}</div>
    </div>
  );
}
