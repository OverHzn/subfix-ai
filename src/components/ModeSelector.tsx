"use client";
import { MODE_DESCRIPTIONS, MODE_LABELS, type ProcessingMode } from "@/lib/ai/modes";

interface Props {
  mode: ProcessingMode;
  onChange: (m: ProcessingMode) => void;
}

const ORDER: ProcessingMode[] = [
  "natural_polish",
  "drama_subtitle",
  "viral_caption",
  "translate_only",
  "quick_fix",
  "strict",
];

export function ModeSelector({ mode, onChange }: Props) {
  return (
    <section className="glass-strong p-6">
      <h2 className="text-lg font-semibold tracking-tight">2. Processing mode</h2>
      <p className="mt-1 text-sm text-white/60">
        Pick how aggressively SubFix should rewrite. You can change this any time and re-run.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ORDER.map((m) => {
          const active = m === mode;
          return (
            <button
              key={m}
              type="button"
              onClick={() => onChange(m)}
              className={`group rounded-xl border p-3 text-left transition-all ${
                active
                  ? "border-neon-green/60 bg-neon-green/[0.06] shadow-glow"
                  : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.05]"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className={`text-sm font-semibold ${active ? "text-neon-green" : "text-white"}`}>
                  {MODE_LABELS[m]}
                </div>
                {active && <span className="chip border-neon-green/40 text-neon-green/90">selected</span>}
              </div>
              <div className="mt-1 text-xs text-white/60">{MODE_DESCRIPTIONS[m]}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
