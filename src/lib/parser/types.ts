export type SubtitleFormat = "srt" | "vtt" | "txt";

export interface SubtitleBlock {
  /** 1-based number as it should appear in the output */
  index: number;
  /** Original numbering as parsed from the file (may differ for malformed files) */
  rawIndex?: number;
  /** Inclusive start time in milliseconds */
  startMs: number;
  /** Inclusive end time in milliseconds */
  endMs: number;
  /** Original lines (text only, no timestamps/numbers) */
  originalLines: string[];
  /** Rewritten / fixed lines (Indonesian). Empty until processed. */
  fixedLines: string[];
  /** Detected language code(s) for the original */
  detectedLangs?: string[];
  /** True when the parser/validator flagged this block as suspicious */
  suspicious?: boolean;
  /** True when this block has been confirmed by an AI pass */
  processed?: boolean;
  /** True when the user manually edited the fixed text */
  userEdited?: boolean;
  /** Reason flagged as suspicious (for UI tooltip) */
  suspicionReason?: string;
}

export interface ParseResult {
  format: SubtitleFormat;
  blocks: SubtitleBlock[];
  warnings: string[];
}
