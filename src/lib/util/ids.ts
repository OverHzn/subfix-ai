import crypto from "node:crypto";

export function makeId(prefix = "job"): string {
  const r = crypto.randomBytes(8).toString("hex");
  return `${prefix}_${Date.now().toString(36)}_${r}`;
}

const FILENAME_RE = /[^a-zA-Z0-9._-]+/g;

export function safeFilename(name: string): string {
  return name.replace(FILENAME_RE, "_").slice(-128) || "subtitle";
}

export function exportName(originalName: string, suffix: string, ext: string): string {
  const base = safeFilename(originalName).replace(/\.(srt|vtt|txt)$/i, "");
  return `${base}_${suffix}.${ext}`;
}
