export type ProcessingMode =
  | "quick_fix"
  | "translate_only"
  | "natural_polish"
  | "drama_subtitle"
  | "strict"
  | "viral_caption";

export const MODE_LABELS: Record<ProcessingMode, string> = {
  quick_fix: "Quick Fix",
  translate_only: "Translate Only",
  natural_polish: "Natural Polish",
  drama_subtitle: "Drama Subtitle",
  strict: "Strict Mode",
  viral_caption: "Viral Caption",
};

export const MODE_DESCRIPTIONS: Record<ProcessingMode, string> = {
  quick_fix: "Clean OCR garbage and basic grammar. Minimal rewriting.",
  translate_only: "Translate foreign text to Indonesian, preserve structure.",
  natural_polish: "Make dialogue natural and cinematic for Indonesian viewers.",
  drama_subtitle: "Emotional, short and punchy - tuned for Chinese/Korean short drama.",
  strict: "Stay very close to the original meaning. No creative liberty.",
  viral_caption: "Punchier, hook-driven phrasing for Reels / TikTok / Shorts.",
};

export type ProfanityTone = "soft" | "normal" | "strong";

export interface ModeConfig {
  mode: ProcessingMode;
  /** Optional user-supplied glossary, character names etc. */
  glossary?: { from: string; to: string }[];
  /** Optional custom style instruction appended to prompt. */
  customStyle?: string;
  /** Profanity intensity */
  profanity?: ProfanityTone;
  /** Max characters per line in fixed output */
  maxLineLength?: number;
}

const BASE = `You are a professional Indonesian subtitle translator and editor.
Fix the following subtitle chunk.
Rules:
- Preserve the EXACT SRT numbering.
- Preserve the EXACT timestamps (do not change a single character).
- Translate all non-Indonesian dialogue into natural Indonesian.
- Fix broken Indonesian machine translation.
- Remove OCR garbage words such as: "layanan kesehatan", "foto bisnis", "perjalanan bisnis", "Error 500", or meaningless repeated characters.
- Keep dialogue concise and natural.
- Do not add explanations.
- Do not remove subtitle blocks.
- If a line is impossible to understand, replace ONLY that dialogue with '...'.
- Output VALID SRT only, with no markdown fences, no commentary, no preface.`;

export function buildSystemPrompt(cfg: ModeConfig): string {
  const styleAdd = MODE_STYLE[cfg.mode];
  const glossary = (cfg.glossary ?? [])
    .map((g) => `- "${g.from}" => "${g.to}"`)
    .join("\n");
  const tone = profanityInstruction(cfg.profanity ?? "normal");
  const maxLen = cfg.maxLineLength
    ? `- Hard cap each subtitle line at ${cfg.maxLineLength} characters; split into a second line if needed (max 2 lines per block).`
    : "- Keep each line readable on a phone screen (about 42 characters max).";
  const custom = cfg.customStyle ? `\nAdditional style notes:\n${cfg.customStyle}` : "";
  const glossaryBlock = glossary ? `\nGlossary (always use these renderings):\n${glossary}` : "";
  return `${BASE}\nMode: ${cfg.mode}\n${styleAdd}\n${tone}\n${maxLen}${glossaryBlock}${custom}`;
}

const MODE_STYLE: Record<ProcessingMode, string> = {
  quick_fix:
    "- Do NOT translate or rephrase already-correct Indonesian.\n- Only fix obvious garbage, broken grammar, and OCR artifacts.",
  translate_only:
    "- Translate non-Indonesian lines into Indonesian.\n- Do not embellish, polish or shorten lines that are already understandable.",
  natural_polish:
    "- Rewrite into natural, cinematic Indonesian.\n- Avoid literal/word-for-word translation.\n- Match the emotional tone (angry, romantic, sarcastic, sad, dramatic, threatening).",
  drama_subtitle:
    "- Use casual, emotional drama-subtitle style for Chinese/Korean short dramas.\n- Keep lines short (max ~30 chars per line).\n- Preserve character names exactly.\n- Lean into emotion: angry, romantic, sarcastic, sad, dramatic.",
  strict:
    "- Stay extremely close to the original meaning, even if it sounds slightly stiff.\n- No creative additions, no shortening, no paraphrasing.",
  viral_caption:
    "- Punchy, hook-driven phrasing for Reels / TikTok / Shorts.\n- Front-load the hook, drop filler words, prefer short verbs.\n- Sound like an Indonesian creator captioning their own clip.",
};

function profanityInstruction(t: ProfanityTone): string {
  switch (t) {
    case "soft":
      return "- Soften profanity. Replace harsh swear words with milder Indonesian equivalents (e.g. 'sialan' instead of stronger words).";
    case "strong":
      return "- Keep the profanity raw and natural for Indonesian speakers. Do not censor.";
    default:
      return "- Preserve profanity at a natural Indonesian level. Do not amplify or soften.";
  }
}
