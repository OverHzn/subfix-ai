/**
 * Strip AI explanations, markdown fences, and Indonesian preamble phrases
 * that the model sometimes leaks into its SRT output.
 */
const PREAMBLE_PATTERNS: RegExp[] = [
  /^\s*```[a-zA-Z]*\s*$/gm,
  /^\s*```\s*$/gm,
  /^Here(?:'s| is)[^\n]*\n/i,
  /^Berikut[^\n]*\n/i,
  /^Hasil(?: terjemahan)?[^\n]*\n/i,
  /^Below is[^\n]*\n/i,
  /^Note[: ][^\n]*\n/i,
  /^\(\s*translated[^)]*\)\s*$/gim,
];

export function stripAiPreamble(text: string): string {
  let out = text;
  for (const re of PREAMBLE_PATTERNS) out = out.replace(re, "");
  out = out.replace(/^```[a-zA-Z]*\n/, "").replace(/\n```\s*$/, "");
  return out.trim();
}

const REPEAT_RE = /(.)\1{6,}/g;

export function cleanLine(line: string): string {
  return line
    .replace(REPEAT_RE, (m) => m.charAt(0).repeat(3))
    .replace(/\s+/g, " ")
    .trim();
}
