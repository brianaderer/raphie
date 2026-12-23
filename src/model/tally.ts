import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { AttemptOutcomeKind } from "../events/events.ts";

/**
 * Counts how fast and how often each provider and model answers or fails, so a choice between
 * them can later be made on the figures (plans/07-agentic-request-handler.md).
 *
 * It is kept in files because one run of the tool makes about one model request: figures held
 * only in memory would never have enough in them to decide by. The request log holds what was
 * said; this holds only the numbers.
 */

export interface ModelCall {
  provider: string;
  model: string;
  durationMs: number;
  outcome: AttemptOutcomeKind;
  /**
   * The input tokens the service served from its prompt cache, when the provider's caching is
   * on and the answer reported them. Absent otherwise: caching off, or no figure in the answer.
   */
  cachedInputTokens?: number;
}

export interface ModelFigures {
  calls: number;
  failures: number;
  /** Between 0 and 1. */
  failureShare: number;
  medianMs: number;
  slowestMs: number;
}

export interface TallySettings {
  directory: string;
  /** Figures cover this many days, today included. Older entries stay in their files. */
  windowDays?: number;
}

interface TallyEntry extends ModelCall {
  time: string;
}

const DEFAULT_WINDOW_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DAY_LENGTH = "YYYY-MM-DD".length;
const NO_CALLS: ModelFigures = {
  calls: 0,
  failures: 0,
  failureShare: 0,
  medianMs: 0,
  slowestMs: 0,
};

export class ModelCallTally {
  private readonly directory: string;
  private readonly windowDays: number;
  private hasSaidWritingFailed = false;

  constructor(settings: TallySettings) {
    this.directory = settings.directory;
    this.windowDays = settings.windowDays ?? DEFAULT_WINDOW_DAYS;
  }

  record(call: ModelCall): void {
    const entry: TallyEntry = { time: new Date().toISOString(), ...call };
    try {
      mkdirSync(this.directory, { recursive: true });
      appendFileSync(this.fileOfDay(entry.time), `${JSON.stringify(entry)}\n`);
    } catch (error) {
      this.sayOnceThatWritingFailed(error);
    }
  }

  // Like the request log: a tally that cannot be written must not stop the call it describes.
  private sayOnceThatWritingFailed(error: unknown): void {
    if (this.hasSaidWritingFailed) return;
    this.hasSaidWritingFailed = true;
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`The model call tally in ${this.directory} cannot be written: ${reason}`);
  }

  figuresFor(provider: string, model: string): ModelFigures {
    const calls = this.entriesInTheWindow().filter(
      (entry) => entry.provider === provider && entry.model === model,
    );
    return calls.length === 0 ? { ...NO_CALLS } : figuresOf(calls);
  }

  private entriesInTheWindow(): TallyEntry[] {
    const earliest = new Date(Date.now() - this.windowDays * MS_PER_DAY).toISOString();
    return this.daysInTheWindow()
      .flatMap((day) => entriesIn(this.fileOfDay(day)))
      .filter((entry) => entry.time >= earliest);
  }

  /** Each day the window touches, as the start of its ISO time. One more than windowDays: the window starts part-way through its first day. */
  private daysInTheWindow(): string[] {
    const days = Array.from(
      { length: this.windowDays + 1 },
      (_, daysAgo) => Date.now() - daysAgo * MS_PER_DAY,
    );
    return days.map((time) => new Date(time).toISOString());
  }

  // One file per UTC day, like the request log, and like it never rotated or deleted.
  private fileOfDay(isoTime: string): string {
    return join(this.directory, `model-calls-${isoTime.slice(0, DAY_LENGTH)}.log`);
  }
}

function entriesIn(file: string): TallyEntry[] {
  if (!existsSync(file)) return [];
  const lines = readFileSync(file, "utf8").split("\n");
  return lines.flatMap(entriesOfLine);
}

// A line cut short by a stopped process, or not an entry at all, is passed over: one bad line
// must not hide every good one.
function entriesOfLine(line: string): TallyEntry[] {
  try {
    const parsed: unknown = JSON.parse(line);
    return isTallyEntry(parsed) ? [parsed] : [];
  } catch {
    return [];
  }
}

function isTallyEntry(value: unknown): value is TallyEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.time === "string" &&
    typeof entry.provider === "string" &&
    typeof entry.model === "string" &&
    typeof entry.durationMs === "number" &&
    typeof entry.outcome === "string"
  );
}

function figuresOf(calls: TallyEntry[]): ModelFigures {
  const durations = calls
    .map((call) => call.durationMs)
    .sort((shorter, longer) => shorter - longer);
  const failures = calls.filter((call) => call.outcome !== AttemptOutcomeKind.Answered).length;
  return {
    calls: calls.length,
    failures,
    failureShare: failures / calls.length,
    medianMs: medianOf(durations),
    slowestMs: durations.at(-1) ?? 0,
  };
}

function medianOf(sorted: number[]): number {
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  if (sorted.length % 2 === 1) return upper;
  return ((sorted[middle - 1] ?? 0) + upper) / 2;
}
