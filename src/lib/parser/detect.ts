import type { SubtitleBlock } from "./types";

const HAS_CJK = /[\u3400-\u4DBF\u4E00-\u9FFF]/;
const HAS_HIRAGANA = /[\u3040-\u309F]/;
const HAS_KATAKANA = /[\u30A0-\u30FF]/;
const HAS_HANGUL = /[\uAC00-\uD7AF]/;
const HAS_CYRILLIC = /[\u0400-\u04FF]/;
const HAS_ARABIC = /[\u0600-\u06FF]/;
const HAS_THAI = /[\u0E00-\u0E7F]/;
const HAS_LATIN = /[A-Za-z]/;

const ID_HINT = /\b(yang|tidak|aku|kamu|saya|dia|kita|adalah|akan|sudah|nggak|bukan|kalau|sini|sana|tapi|atau|gak|gue|lo|cuma|sangat|sekali|banget)\b/i;

const OCR_GARBAGE_PATTERNS: RegExp[] = [
  /\bError\s*\d{3}\b/i,
  /\bundefined\b/i,
  /\bNaN\b/,
  /\b(layanan kesehatan|foto bisnis|perjalanan bisnis)\b/i,
  /(.)\1{6,}/, // long char repetitions
];

export interface LangDetect {
  langs: string[];
  suspicious: boolean;
  reason?: string;
}

export function detectLanguages(text: string): LangDetect {
  const langs: string[] = [];
  if (HAS_CJK.test(text)) langs.push("zh");
  if (HAS_HIRAGANA.test(text) || HAS_KATAKANA.test(text)) langs.push("ja");
  if (HAS_HANGUL.test(text)) langs.push("ko");
  if (HAS_CYRILLIC.test(text)) langs.push("ru");
  if (HAS_ARABIC.test(text)) langs.push("ar");
  if (HAS_THAI.test(text)) langs.push("th");

  const hasLatin = HAS_LATIN.test(text);
  const idHint = ID_HINT.test(text);
  if (hasLatin) {
    if (idHint) langs.push("id");
    else langs.push("en");
  }

  const dedup = Array.from(new Set(langs));

  let suspicious = false;
  let reason: string | undefined;

  for (const re of OCR_GARBAGE_PATTERNS) {
    if (re.test(text)) {
      suspicious = true;
      reason = "Looks like OCR garbage / repeated characters";
      break;
    }
  }

  // Mixed languages including non-Indonesian -> mark for translation review.
  if (!suspicious && dedup.length > 1 && dedup.some((l) => l !== "id")) {
    suspicious = true;
    reason = `Mixed languages detected: ${dedup.join(", ")}`;
  }

  // Pure foreign language -> needs translation.
  if (!suspicious && dedup.length === 1 && dedup[0] !== "id" && dedup[0] !== "en") {
    suspicious = true;
    reason = `Foreign language (${dedup[0]}) - needs translation`;
  }

  if (!suspicious && dedup.includes("en") && !dedup.includes("id")) {
    suspicious = true;
    reason = "English line - will be translated";
  }

  return { langs: dedup, suspicious, reason };
}

export function annotateBlocks(blocks: SubtitleBlock[]): void {
  for (const b of blocks) {
    const joined = (b.originalLines.length ? b.originalLines : ["..."])
      .join(" ")
      .trim();
    const det = detectLanguages(joined);
    b.detectedLangs = det.langs;
    b.suspicious = det.suspicious;
    b.suspicionReason = det.reason;
  }
}
