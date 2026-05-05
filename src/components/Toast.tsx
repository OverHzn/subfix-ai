"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

interface Toast {
  id: number;
  kind: "info" | "success" | "error";
  message: string;
}

interface ToastCtx {
  push: (kind: Toast["kind"], message: string) => void;
}

const Ctx = createContext<ToastCtx | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback<ToastCtx["push"]>((kind, message) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  return (
    <Ctx.Provider value={{ push }}>
      {children}
      <div className="fixed inset-x-0 bottom-6 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`glass-strong px-4 py-2 text-sm shadow-glowBlue ${
              t.kind === "success"
                ? "border-neon-green/30"
                : t.kind === "error"
                  ? "border-rose-400/40"
                  : "border-neon-blue/30"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("ToastProvider missing");
  return v;
}
