import type { SubtitleBlock, SubtitleFormat } from "../parser/types";
import type { ModeConfig } from "../ai/modes";

export type JobStatus =
  | "queued"
  | "parsing"
  | "processing"
  | "paused"
  | "done"
  | "failed";

export interface JobProgress {
  totalBlocks: number;
  totalChunks: number;
  processedBlocks: number;
  processedChunks: number;
  failedChunks: number;
  repairedLines: number;
  currentChunk?: number;
  message?: string;
}

export interface JobLanguageSummary {
  /** language code -> count of blocks */
  byLang: Record<string, number>;
  suspicious: number;
}

export interface JobRecord {
  id: string;
  createdAt: number;
  updatedAt: number;
  fileName: string;
  format: SubtitleFormat;
  status: JobStatus;
  cfg: ModeConfig;
  warnings: string[];
  blocks: SubtitleBlock[];
  progress: JobProgress;
  languageSummary?: JobLanguageSummary;
  provider?: "groq" | "openai";
  error?: string;
}
