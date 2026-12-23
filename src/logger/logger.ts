import { randomUUID } from "node:crypto";
import { join, resolve } from "node:path";
import { type Logger as Pino, pino } from "pino";
import { LogLevel, type LogSettings } from "../config/config.ts";
import { EventName } from "../events/events.ts";
import { withSecretsHidden, withSecretValuesRemoved } from "./secrets.ts";

/** The log's event names are the shared ones, so one event has one name everywhere. */
export { EventName as LogEvent };

export type LogFields = Record<string, unknown>;

type WriteAtLevel = (event: EventName, fields: LogFields) => void;

/** One function per level, and where the lines go. */
export type Logger = Record<LogLevel, WriteAtLevel> & {
  /** The full path of the file this logger appends to. */
  filePath: string;
  /** Carried on every line, so one run of the program can be picked out of a day's file. */
  runId: string;
};

const LOG_FILE_ENDING = ".log";
const EVENT_KEY = "event";

/** The file a logger with these settings appends to today. */
export function todaysLogFile(settings: LogSettings): string {
  return resolve(join(settings.directory, `${todayInUtc()}${LOG_FILE_ENDING}`));
}

export function createLogger(settings: LogSettings): Logger {
  const filePath = todaysLogFile(settings);
  const runId = randomUUID();
  const write = writerTo(filePath, settings, runId);
  const levels = Object.values(LogLevel).map((level) => [level, writeAt(level, write)] as const);
  return { ...(Object.fromEntries(levels) as Record<LogLevel, WriteAtLevel>), filePath, runId };
}

// The day is UTC, as the time on every line is, so a line is always in the file its time names.
function todayInUtc(): string {
  return new Date().toISOString().slice(0, "YYYY-MM-DD".length);
}

type Write = (level: LogLevel, event: EventName, fields: LogFields) => void;

function writeAt(level: LogLevel, write: Write): WriteAtLevel {
  return (event, fields) => write(level, event, fields);
}

/**
 * A log that cannot be written must not stop the work it records, and must not fail in silence:
 * the first failure is reported on standard error, and later ones are dropped.
 */
function writerTo(filePath: string, settings: LogSettings, runId: string): Write {
  let destination: Pino | undefined;
  let hasComplained = false;
  return (level, event, fields) => {
    try {
      destination ??= openLogFile(filePath, settings, runId);
      destination[level](withSecretsHidden(fields) as LogFields, event);
    } catch (error) {
      if (!hasComplained) console.error(`Could not write the log to ${filePath}: ${String(error)}`);
      hasComplained = true;
    }
  };
}

function openLogFile(filePath: string, settings: LogSettings, runId: string): Pino {
  // sync: each line is on disk before the call returns, so a run that crashes or is
  // interrupted still leaves every event up to that point.
  const file = pino.destination({ dest: filePath, mkdir: true, append: true, sync: true });
  return pino(
    {
      level: settings.leastLevel,
      base: { runId },
      messageKey: EVENT_KEY,
      timestamp: pino.stdTimeFunctions.isoTime,
      formatters: { level: (label) => ({ level: label }) },
    },
    // Every finished line passes through here, so no secret of ours reaches the file
    // whatever carried it.
    {
      write: (line: string) =>
        file.write(withSecretValuesRemoved(line, settings.secretValues ?? [])),
    },
  );
}
