"use client";
import { useMemo, useState } from "react";
import type { SubtitleBlock } from "@/lib/parser/types";
import { useToast } from "./Toast";

interface Props {
  jobId: string;
  blocks: SubtitleBlock[];
  onBlockUpdated: (idx: number, block: SubtitleBlock) => void;
}

export function SubtitleEditor({ jobId, blocks, onBlockUpdated }: Props) {
  const [query, setQuery] = useState("");
  const [onlySuspicious, setOnlySuspicious] = useState(false);
  const toast = useToast();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return blocks
      .map((b, idx) => ({ b, idx }))
      .filter(({ b }) => {
        if (onlySuspicious && !b.suspicious) return false;
        if (!q) return true;
        const hay = [
          ...b.originalLines,
          ...b.fixedLines,
          String(b.index),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
  }, [blocks, query, onlySuspicious]);

  async function applyEdit(idx: number, fixedLines: string[]) {
    try {
      const res = await fetch(`/api/jobs/${jobId}/blocks/${idx}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fixedLines }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      onBlockUpdated(idx, data.block);
    } catch (e) {
      toast.push("error", (e as Error).message);
    }
  }

  async function regenerate(idx: number, action: "translate" | "polish" | "replaceGarbage") {
    try {
      const res = await fetch(`/api/jobs/${jobId}/blocks/${idx}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Regenerate failed");
      onBlockUpdated(idx, data.block);
      toast.push("success", `Block ${blocks[idx].index} ${action} done`);
    } catch (e) {
      toast.push("error", (e as Error).message);
    }
  }

  return (
    <section className="glass-strong p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-lg font-semibold tracking-tight">Subtitle editor</div>
          <div className="text-xs text-white/50">
            {filtered.length} / {blocks.length} blocks shown
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="input w-60"
            placeholder="Search subtitle text..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <label className="flex items-center gap-2 text-xs text-white/70">
            <input
              type="checkbox"
              checked={onlySuspicious}
              onChange={(e) => setOnlySuspicious(e.target.checked)}
            />
            Only suspicious
          </label>
        </div>
      </div>

      <div className="mt-4 max-h-[640px] overflow-y-auto rounded-xl border border-white/5">
        {filtered.length === 0 && (
          <div className="p-8 text-center text-sm text-white/40">No matching blocks.</div>
        )}
        {filtered.map(({ b, idx }) => (
          <BlockRow
            key={`${b.index}-${idx}`}
            block={b}
            onSave={(lines) => applyEdit(idx, lines)}
            onRegenerate={(action) => regenerate(idx, action)}
          />
        ))}
      </div>
    </section>
  );
}

function BlockRow({
  block,
  onSave,
  onRegenerate,
}: {
  block: SubtitleBlock;
  onSave: (lines: string[]) => void;
  onRegenerate: (action: "translate" | "polish" | "replaceGarbage") => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(
    (block.fixedLines.length ? block.fixedLines : block.originalLines).join("\n")
  );

  return (
    <div
      className={`grid grid-cols-1 gap-3 border-b border-white/5 p-3 last:border-0 md:grid-cols-2 ${
        block.suspicious ? "bg-amber-500/[0.04]" : ""
      }`}
    >
      <div>
        <div className="flex items-center gap-2 text-[11px] text-white/40">
          <span className="chip">#{block.index}</span>
          <span className="font-mono">{formatTime(block.startMs)}</span>
          <span>→</span>
          <span className="font-mono">{formatTime(block.endMs)}</span>
          {block.suspicious && (
            <span className="chip border-amber-300/40 text-amber-200" title={block.suspicionReason}>
              ⚑ {block.suspicionReason ?? "flagged"}
            </span>
          )}
          {block.detectedLangs && block.detectedLangs.length > 0 && (
            <span className="chip">{block.detectedLangs.join("/")}</span>
          )}
        </div>
        <div className="mt-2 whitespace-pre-wrap rounded-lg bg-white/[0.03] p-2 font-mono text-xs text-white/80">
          {block.originalLines.join("\n")}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <span className="label">Indonesian (fixed)</span>
          <div className="flex items-center gap-1">
            <button className="btn-ghost px-2 py-1 text-[11px]" onClick={() => onRegenerate("translate")}>
              ↻ Translate
            </button>
            <button className="btn-ghost px-2 py-1 text-[11px]" onClick={() => onRegenerate("polish")}>
              ↻ Polish
            </button>
            <button className="btn-ghost px-2 py-1 text-[11px]" onClick={() => onRegenerate("replaceGarbage")}>
              ⚑ Clean
            </button>
          </div>
        </div>

        {editing ? (
          <>
            <textarea
              className="input mt-2 h-24 font-mono text-xs"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              spellCheck={false}
            />
            <div className="mt-2 flex gap-2">
              <button
                className="btn-primary px-3 py-1 text-xs"
                onClick={() => {
                  onSave(draft.split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
                  setEditing(false);
                }}
              >
                Save
              </button>
              <button
                className="btn-ghost px-3 py-1 text-xs"
                onClick={() => {
                  setDraft((block.fixedLines.length ? block.fixedLines : block.originalLines).join("\n"));
                  setEditing(false);
                }}
              >
                Cancel
              </button>
            </div>
          </>
        ) : (
          <div
            className={`mt-2 cursor-text whitespace-pre-wrap rounded-lg p-2 font-mono text-xs transition-colors ${
              block.fixedLines.length
                ? block.userEdited
                  ? "bg-neon-blue/[0.06] text-white"
                  : "bg-neon-green/[0.06] text-white"
                : "bg-white/[0.02] text-white/40"
            }`}
            onClick={() => {
              setDraft((block.fixedLines.length ? block.fixedLines : block.originalLines).join("\n"));
              setEditing(true);
            }}
          >
            {block.fixedLines.length ? block.fixedLines.join("\n") : "(not yet processed)"}
          </div>
        )}
      </div>
    </div>
  );
}

function formatTime(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(millis, 3)}`;
}
function pad(n: number, w: number): string {
  return String(n).padStart(w, "0");
}
