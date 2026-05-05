"use client";
import { useEffect } from "react";

export interface RecentProject {
  jobId: string;
  fileName: string;
  createdAt: number;
}

interface Props {
  active?: string;
  onPick: (jobId: string, fileName: string) => void;
}

const KEY = "subfix.recent";

export function loadRecent(): RecentProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    return (JSON.parse(raw) as RecentProject[]).slice(0, 10);
  } catch {
    return [];
  }
}

export function pushRecent(p: RecentProject) {
  if (typeof window === "undefined") return;
  const cur = loadRecent().filter((x) => x.jobId !== p.jobId);
  cur.unshift(p);
  localStorage.setItem(KEY, JSON.stringify(cur.slice(0, 10)));
}

export function RecentProjects({ active, onPick }: Props) {
  useEffect(() => {}, []);
  const items = typeof window === "undefined" ? [] : loadRecent();
  if (!items.length) return null;
  return (
    <section className="glass-strong p-6">
      <h2 className="text-lg font-semibold tracking-tight">Recent projects</h2>
      <p className="mt-1 text-xs text-white/50">Stored locally in your browser. Click to reopen.</p>
      <div className="mt-3 space-y-1.5">
        {items.map((it) => (
          <button
            key={it.jobId}
            type="button"
            onClick={() => onPick(it.jobId, it.fileName)}
            className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
              active === it.jobId
                ? "border-neon-green/40 bg-neon-green/[0.06] text-neon-green"
                : "border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.06]"
            }`}
          >
            <span className="truncate">{it.fileName}</span>
            <span className="text-[10px] text-white/40">
              {new Date(it.createdAt).toLocaleString()}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
