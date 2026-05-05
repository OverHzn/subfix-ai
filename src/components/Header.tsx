"use client";
import { useEffect, useState } from "react";

export function Header() {
  const [providers, setProviders] = useState<{ groq: boolean; openai: boolean } | null>(null);
  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setProviders(d.providers))
      .catch(() => undefined);
  }, []);

  return (
    <header className="border-b border-white/5 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-neon-green to-neon-blue text-ink-950 shadow-glow">
            <span className="text-lg font-black">S</span>
          </div>
          <div>
            <div className="text-base font-semibold tracking-tight accent-text">SubFix AI</div>
            <div className="text-[11px] text-white/40">Translate, clean &amp; polish messy subtitles into natural Indonesian</div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {providers && (
            <>
              <span
                className={`chip ${providers.groq ? "border-neon-green/40 text-neon-green" : "border-rose-400/30 text-rose-300"}`}
                title="Groq API key"
              >
                Groq {providers.groq ? "ready" : "missing"}
              </span>
              <span
                className={`chip ${providers.openai ? "border-neon-blue/40 text-neon-blue" : "border-white/10 text-white/40"}`}
                title="OpenAI fallback"
              >
                OpenAI {providers.openai ? "fallback" : "off"}
              </span>
            </>
          )}
          <a
            href="https://github.com/OverHzn/subfix-ai"
            target="_blank"
            rel="noreferrer"
            className="btn-ghost text-xs"
          >
            GitHub ↗
          </a>
        </div>
      </div>
    </header>
  );
}
