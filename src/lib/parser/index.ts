import { parseSrt, stringifySrt } from "./srt";
import { parseTxt, stringifyTxt } from "./txt";
import { parseVtt, stringifyVtt } from "./vtt";
import type { ParseResult, SubtitleFormat, SubtitleBlock } from "./types";

export type { ParseResult, SubtitleBlock, SubtitleFormat };

/**
 * Auto-detect SRT/VTT/TXT and parse. Returns blocks plus warnings.
 */
export function parseSubtitles(
  input: string,
  hint?: SubtitleFormat
): ParseResult {
  if (hint === "srt") return parseSrt(input);
  if (hint === "vtt") return parseVtt(input);
  if (hint === "txt") return parseTxt(input);

  const trimmed = input.trim();
  if (/^WEBVTT(\s|$)/.test(trimmed)) return parseVtt(input);

  if (/-->/.test(trimmed)) {
    const srt = parseSrt(input);
    if (srt.blocks.length > 0) return srt;
    const vtt = parseVtt(input);
    if (vtt.blocks.length > 0) return vtt;
  }

  return parseTxt(input);
}

export function stringifySubtitles(
  blocks: SubtitleBlock[],
  format: SubtitleFormat,
  useFixed = true
): string {
  if (format === "srt") return stringifySrt(blocks, useFixed);
  if (format === "vtt") return stringifyVtt(blocks, useFixed);
  return stringifyTxt(blocks, useFixed);
}

export function detectFormatFromName(name: string): SubtitleFormat {
  const lower = name.toLowerCase();
  if (lower.endsWith(".vtt")) return "vtt";
  if (lower.endsWith(".srt")) return "srt";
  return "txt";
}
