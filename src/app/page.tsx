"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Header } from "@/components/Header";
import { UploadPanel } from "@/components/UploadPanel";
import { ModeSelector } from "@/components/ModeSelector";
import { Settings, DEFAULT_SETTINGS, type SettingsState } from "@/components/Settings";
import { ProgressTracker } from "@/components/ProgressTracker";
import { SubtitleEditor } from "@/components/SubtitleEditor";
import { ExportPanel } from "@/components/ExportPanel";
import { RecentProjects, pushRecent } from "@/components/RecentProjects";
import { ToastProvider, useToast } from "@/components/Toast";
import type { ProcessingMode } from "@/lib/ai/modes";
import type { JobRecord } from "@/lib/store/types";

const SETTINGS_KEY = "subfix.settings";
const MODE_KEY = "subfix.mode";

function HomeInner() {
  const [mode, setMode] = useState<ProcessingMode>("natural_polish");
  const [settings, setSettings] = useState<SettingsState>(DEFAULT_SETTINGS);
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<JobRecord | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const toast = useToast();
  const esRef = useRef<EventSource | null>(null);

  // Restore prefs from localStorage.
  useEffect(() => {
    try {
      const s = localStorage.getItem(SETTINGS_KEY);
      if (s) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(s) });
      const m = localStorage.getItem(MODE_KEY);
      if (m) setMode(m as ProcessingMode);
    } catch {
      // ignore
    }
  }, []);
  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }, [settings]);
  useEffect(() => {
    localStorage.setItem(MODE_KEY, mode);
  }, [mode]);

  const fetchJob = useCallback(async (id: string) => {
    const r = await fetch(`/api/jobs/${id}`);
    if (!r.ok) return null;
    const j = (await r.json()) as JobRecord;
    setJob(j);
    return j;
  }, []);

  // Subscribe to SSE while a job is active.
  useEffect(() => {
    if (!jobId) return;
    fetchJob(jobId);
    const es = new EventSource(`/api/jobs/${jobId}/events`);
    esRef.current = es;
    es.addEventListener("update", () => {
      fetchJob(jobId);
    });
    es.addEventListener("snapshot", () => {
      fetchJob(jobId);
    });
    es.onerror = () => {
      es.close();
    };
    return () => {
      es.close();
      esRef.current = null;
    };
  }, [jobId, fetchJob]);

  // When job completes, refresh once more to pull final blocks.
  useEffect(() => {
    if (!jobId || !job) return;
    if (job.status === "done" || job.status === "failed") {
      fetchJob(jobId);
    }
  }, [job?.status, jobId, fetchJob, job]);

  const onUploaded = useCallback(
    (newJobId: string, name: string) => {
      setJobId(newJobId);
      setFileName(name);
      pushRecent({ jobId: newJobId, fileName: name, createdAt: Date.now() });
      toast.push("info", "Job created");
    },
    [toast]
  );

  const cancel = useCallback(async () => {
    if (!jobId) return;
    await fetch(`/api/jobs/${jobId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "cancel" }),
    });
  }, [jobId]);

  const rerun = useCallback(async () => {
    if (!jobId) return;
    await fetch(`/api/jobs/${jobId}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "rerun",
        cfg: {
          mode,
          glossary: settings.glossary,
          customStyle: settings.customStyle,
          profanity: settings.profanity,
          maxLineLength: settings.maxLineLength,
        },
      }),
    });
    toast.push("info", "Re-running with current settings");
  }, [jobId, mode, settings, toast]);

  const modeSettings = useCallback(
    () => ({
      mode,
      glossary: settings.glossary.filter((g) => g.from && g.to),
      customStyle: settings.customStyle,
      profanity: settings.profanity,
      maxLineLength: settings.maxLineLength,
      syncOffsetMs: settings.syncOffsetMs,
    }),
    [mode, settings]
  );

  const onBlockUpdated = useCallback(
    (idx: number, block: JobRecord["blocks"][number]) => {
      setJob((j) => {
        if (!j) return j;
        const blocks = j.blocks.slice();
        blocks[idx] = block;
        return { ...j, blocks };
      });
    },
    []
  );

  const showEditor = useMemo(
    () => job && (job.status === "done" || job.status === "processing" || job.status === "paused" || job.status === "failed"),
    [job]
  );

  return (
    <main>
      <Header />
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 p-6 lg:grid-cols-[300px,1fr]">
        <aside className="flex flex-col gap-6">
          <RecentProjects
            active={jobId ?? undefined}
            onPick={(id, name) => {
              setJobId(id);
              setFileName(name);
            }}
          />
          <div className="glass-strong p-6">
            <h3 className="text-base font-semibold tracking-tight">How it works</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-4 text-xs text-white/60">
              <li>Drop your messy subtitle file (any language).</li>
              <li>SubFix detects mixed languages, OCR garbage and broken machine translation.</li>
              <li>The AI translates &amp; polishes it into natural Indonesian, while keeping every timestamp byte-for-byte intact.</li>
              <li>Edit anything by hand in the split editor, then export <code>.srt</code> / <code>.vtt</code> / <code>.txt</code>.</li>
            </ol>
          </div>
        </aside>

        <div className="space-y-6">
          {!job && (
            <>
              <UploadPanel onUploaded={onUploaded} modeSettings={modeSettings} />
              <ModeSelector mode={mode} onChange={setMode} />
              <Settings value={settings} onChange={setSettings} />
            </>
          )}

          {job && (
            <>
              <ProgressTracker
                status={job.status}
                progress={job.progress}
                langs={job.languageSummary}
                fileName={job.fileName}
                onCancel={cancel}
                onRerun={rerun}
              />
              {job.warnings.length > 0 && (
                <div className="glass border-amber-300/30 p-4 text-xs text-amber-200">
                  <div className="font-semibold">Warnings while parsing:</div>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {job.warnings.slice(0, 5).map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                    {job.warnings.length > 5 && <li>… +{job.warnings.length - 5} more</li>}
                  </ul>
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                <div className="xl:col-span-1">
                  <ModeSelector mode={mode} onChange={setMode} />
                </div>
                <div className="xl:col-span-2">
                  <Settings value={settings} onChange={setSettings} />
                </div>
              </div>

              {showEditor && (
                <SubtitleEditor
                  jobId={job.id}
                  blocks={job.blocks}
                  onBlockUpdated={onBlockUpdated}
                />
              )}

              <ExportPanel
                jobId={job.id}
                fileName={job.fileName || fileName}
                status={job.status}
                defaultOffsetMs={settings.syncOffsetMs}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-white/50">
                <span>Job id: <code>{job.id}</code></span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setJob(null);
                    setJobId(null);
                    setFileName("");
                  }}
                >
                  + New project
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <footer className="mx-auto max-w-7xl px-6 pb-10 pt-4 text-xs text-white/30">
        SubFix AI · {new Date().getFullYear()} · Indonesian subtitle fixer
      </footer>
    </main>
  );
}

export default function HomePage() {
  return (
    <ToastProvider>
      <HomeInner />
    </ToastProvider>
  );
}
