/**
 * Time helpers for SRT (00:00:00,000) and VTT (00:00:00.000) formats.
 */

const TIME_RE = /^(\d{1,3}):([0-5]?\d):([0-5]?\d)[,.](\d{1,3})$/;
const TIME_NO_HOUR_RE = /^([0-5]?\d):([0-5]?\d)[,.](\d{1,3})$/;

export function parseTimestamp(stamp: string): number | null {
  const s = stamp.trim();
  let m = s.match(TIME_RE);
  if (m) {
    const [, h, mm, ss, ms] = m;
    return (
      Number(h) * 3600000 +
      Number(mm) * 60000 +
      Number(ss) * 1000 +
      Number(ms.padEnd(3, "0").slice(0, 3))
    );
  }
  m = s.match(TIME_NO_HOUR_RE);
  if (m) {
    const [, mm, ss, ms] = m;
    return (
      Number(mm) * 60000 +
      Number(ss) * 1000 +
      Number(ms.padEnd(3, "0").slice(0, 3))
    );
  }
  return null;
}

export function formatSrtTime(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) ms = 0;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  return (
    `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}` +
    "," +
    `${pad(millis, 3)}`
  );
}

export function formatVttTime(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) ms = 0;
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const millis = Math.floor(ms % 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}.${pad(millis, 3)}`;
}

function pad(n: number, w: number): string {
  return String(n).padStart(w, "0");
}
