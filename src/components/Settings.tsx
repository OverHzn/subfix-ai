"use client";
import { useState } from "react";
import type { ProfanityTone } from "@/lib/ai/modes";

export interface SettingsState {
  glossary: { from: string; to: string }[];
  customStyle: string;
  profanity: ProfanityTone;
  maxLineLength: number;
  syncOffsetMs: number;
}

interface Props {
  value: SettingsState;
  onChange: (s: SettingsState) => void;
}

export function Settings({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <section className="glass-strong p-6">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between"
      >
        <div className="text-lg font-semibold tracking-tight">3. Advanced settings</div>
        <span className="text-white/50 text-sm">{open ? "hide" : "show"}</span>
      </button>

      {open && (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="label">Profanity tone</label>
            <select
              className="input mt-1"
              value={value.profanity}
              onChange={(e) =>
                onChange({ ...value, profanity: e.target.value as ProfanityTone })
              }
            >
              <option value="soft">soft</option>
              <option value="normal">normal</option>
              <option value="strong">strong</option>
            </select>
          </div>

          <div>
            <label className="label">Max characters per line</label>
            <input
              type="number"
              min={20}
              max={120}
              className="input mt-1"
              value={value.maxLineLength}
              onChange={(e) =>
                onChange({ ...value, maxLineLength: Number(e.target.value) || 42 })
              }
            />
          </div>

          <div>
            <label className="label">Sync offset (ms, ± shifts all timestamps)</label>
            <input
              type="number"
              className="input mt-1"
              value={value.syncOffsetMs}
              onChange={(e) =>
                onChange({ ...value, syncOffsetMs: Number(e.target.value) || 0 })
              }
            />
          </div>

          <div className="md:col-span-2">
            <label className="label">Custom style prompt (optional)</label>
            <textarea
              className="input mt-1 h-24 font-mono text-xs"
              placeholder="e.g. Karakter Min-Jun selalu sopan dan formal."
              value={value.customStyle}
              onChange={(e) => onChange({ ...value, customStyle: e.target.value })}
            />
          </div>

          <div className="md:col-span-2">
            <label className="label">Character / glossary entries</label>
            <p className="mt-1 text-xs text-white/40">
              Force-renders specific words. Useful for character names, brands, places.
            </p>
            <div className="mt-2 space-y-2">
              {value.glossary.map((g, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    className="input"
                    placeholder="from (any language)"
                    value={g.from}
                    onChange={(e) => {
                      const next = [...value.glossary];
                      next[i] = { ...next[i], from: e.target.value };
                      onChange({ ...value, glossary: next });
                    }}
                  />
                  <span className="text-white/30">→</span>
                  <input
                    className="input"
                    placeholder="to (Indonesian)"
                    value={g.to}
                    onChange={(e) => {
                      const next = [...value.glossary];
                      next[i] = { ...next[i], to: e.target.value };
                      onChange({ ...value, glossary: next });
                    }}
                  />
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      const next = value.glossary.filter((_, j) => j !== i);
                      onChange({ ...value, glossary: next });
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn-secondary"
                onClick={() =>
                  onChange({ ...value, glossary: [...value.glossary, { from: "", to: "" }] })
                }
              >
                + Add entry
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export const DEFAULT_SETTINGS: SettingsState = {
  glossary: [],
  customStyle: "",
  profanity: "normal",
  maxLineLength: 42,
  syncOffsetMs: 0,
};
