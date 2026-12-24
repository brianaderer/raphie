import { config as loadDotEnv } from "dotenv";
import { SHORTEST_SECRET } from "../logger/secrets.ts";

/** The one place the program reads its environment (plans/04-groundwork.md). */

export const ENVIRONMENT_FILE = ".env";

export enum LogLevel {
  Trace = "trace",
  Debug = "debug",
  Info = "info",
  Warn = "warn",
  Error = "error",
  Fatal = "fatal",
}

export interface RequestPolicy {
  attemptTimeoutMs: number;
  maxAttempts: number;
  totalBudgetMs: number;
  firstBackoffMs: number;
}

/** The limits one model provider's requests run under, and when one of them is slow. */
export interface ProviderLimits {
  /** Only the limits the provider sets. Each one left out is the requester's own, from the environment. */
  requestPolicy: Partial<RequestPolicy>;
  /** A request that takes longer than this raises an alert. */
  slowAlertMs: number;
}

/** A provider module states its defaults and the variable that replaces each. */
export interface ProviderLimitSettings {
  defaults: ProviderLimits;
  requestPolicyVariables: Record<keyof RequestPolicy, string>;
  slowAlertVariable: string;
}

export interface LogSettings {
  directory: string;
  leastLevel: LogLevel;
  /**
   * The values of the program's own secrets. None of them is ever written to the log. Required,
   * so that no logger is made without saying what its secrets are; empty when none is set.
   */
  secretValues: readonly string[];
}

/** Where the tool's own Postgres keeps its data, and the port it listens on (plans/09-database.md). */
export interface EmbeddedDatabaseSettings {
  directory: string;
  port: number;
}

export interface DatabaseSettings {
  /** A Postgres run elsewhere. When it is set, the tool starts no database of its own. */
  url?: string;
  embedded: EmbeddedDatabaseSettings;
}

/**
 * Where the helper's confidence moves from one treatment of its hints to the next
 * (plans/10-agent.md, and README.md, "How the tool handles confidence"). A confidence exactly on
 * a line gets the treatment above it.
 */
export interface ConfidenceLines {
  high: number;
  low: number;
}

export interface Settings {
  requestPolicy: RequestPolicy;
  log: LogSettings;
  database: DatabaseSettings;
  /**
   * An address a person set for the helper. Unset, the tool asks its own stand-in helper
   * (plans/06-helper-stub.md); the program holds no address of its own.
   */
  helperUrl?: string;
  helperConfidenceLines: ConfidenceLines;
  /** A helper attempt that takes longer than this raises an alert (plans/08-alerts.md). */
  helperSlowAlertMs: number;
  /** The most drafts of one email the model is asked for, the first and its rewrites (plans/12-guards.md). */
  maxDrafts: number;
}

export type Environment = Record<string, string | undefined>;

/** How long the helper mock may hold an answer back (plans/14-helper-mock.md). */
export interface HoldRange {
  shortestMs: number;
  longestMs: number;
}

// 20 seconds per attempt: the helper was measured answering as late as 14.8 seconds.
// 60 seconds in all leaves room for three such attempts (plans/01-requester.md).
const DEFAULT_REQUEST_POLICY: RequestPolicy = {
  attemptTimeoutMs: 20_000,
  maxAttempts: 3,
  totalBudgetMs: 60_000,
  firstBackoffMs: 500,
};

const REQUEST_POLICY_VARIABLES: Record<keyof RequestPolicy, string> = {
  attemptTimeoutMs: "HELPER_ATTEMPT_TIMEOUT_MS",
  maxAttempts: "HELPER_MAX_ATTEMPTS",
  totalBudgetMs: "HELPER_TOTAL_BUDGET_MS",
  firstBackoffMs: "HELPER_FIRST_BACKOFF_MS",
};

const DEFAULT_LOG_SETTINGS = { directory: "logs", leastLevel: LogLevel.Debug } as const;
const LOG_DIRECTORY_VARIABLE = "LOG_DIRECTORY";
const LOG_LEVEL_VARIABLE = "LOG_LEVEL";
const OPENAI_KEY_VARIABLE = "OPENAI_API_KEY";
const OPENAI_BASE_URL_VARIABLE = "OPENAI_BASE_URL";
const OPENAI_PROMPT_CACHING_VARIABLE = "OPENAI_PROMPT_CACHING";
const SWITCHED_ON = "on";
const SWITCHED_OFF = "off";
const HELPER_URL_VARIABLE = "HELPER_URL";
const HELPER_STUB_VARIABLE = "HELPER_STUB";
const DATABASE_URL_VARIABLE = "DATABASE_URL";
const HOLD_RANGE_VARIABLES: Record<keyof HoldRange, string> = {
  shortestMs: "HELPER_MOCK_SHORTEST_HOLD_MS",
  longestMs: "HELPER_MOCK_LONGEST_HOLD_MS",
};
const DATABASE_DIRECTORY_VARIABLE = "DATABASE_DIRECTORY";
const DATABASE_PORT_VARIABLE = "DATABASE_PORT";
// A port of its own, so the tool's Postgres does not meet one already installed on 5432.
const DEFAULT_EMBEDDED_DATABASE: EmbeddedDatabaseSettings = {
  directory: "data/postgres",
  port: 54329,
};
// A judgement, not a measurement: the brief gives only 0.85 and 0.15 as anchors, and the real
// helper answered nothing but errors while this was built (README.md, "Where the lines sit").
const DEFAULT_CONFIDENCE_LINES: ConfidenceLines = { high: 0.7, low: 0.4 };
const CONFIDENCE_HIGH_VARIABLE = "HELPER_CONFIDENCE_HIGH";
const CONFIDENCE_LOW_VARIABLE = "HELPER_CONFIDENCE_LOW";
// Proposed: the same limit as a model request's; the brief says only that the helper can take
// "several seconds", and it was measured answering in 5 to 15 (plans/01-requester.md).
const DEFAULT_HELPER_SLOW_ALERT_MS = 5_000;
const HELPER_SLOW_ALERT_VARIABLE = "HELPER_SLOW_ALERT_MS";
// The first draft and two rewrites (plans/12-guards.md, OPEN-30).
const DEFAULT_MAX_DRAFTS = 3;
const MAX_DRAFTS_VARIABLE = "GUARDS_MAX_DRAFTS";
const DECIMAL_NUMBER = /^\d+(\.\d+)?$/;
const WHOLE_NUMBER_ABOVE_ZERO = /^[1-9]\d*$/;

/** Every variable whose value is a secret. A new service's key is added here and nowhere else. */
const SECRET_VARIABLES = [OPENAI_KEY_VARIABLE] as const;
const PRINTABLE_WITHOUT_SPACES = /^[\x21-\x7e]+$/;

export class InvalidSettingError extends Error {
  constructor(variable: string, value: string, expected: string) {
    super(`${variable} is set to "${value}", but it must be ${expected}.`);
    this.name = "InvalidSettingError";
  }
}

/** A setting that holds, or is, a secret and is not in a usable form. The value is never repeated. */
export class MalformedSecretError extends Error {
  constructor(variable: string) {
    super(
      `${variable} is not in a form that can be used. It must be one line with no spaces, and a URL must not carry a name and password. Its value is not shown here.`,
    );
    this.name = "MalformedSecretError";
  }
}

/** Whether a URL carries a user name or password, which would be written wherever the URL is. */
export function hasCredentials(url: string): boolean {
  const { username, password } = new URL(url);
  return username !== "" || password !== "";
}

/**
 * A key too short to be searched for by its value, so that nothing could keep it out of the log
 * and the screen. The value is never repeated.
 */
export class SecretTooShortError extends MalformedSecretError {
  constructor(variable: string) {
    super(variable);
    this.message = `${variable} is shorter than ${SHORTEST_SECRET} characters, too short to be kept out of the log and the screen by its value, so it is refused. Its value is not shown here.`;
    this.name = "SecretTooShortError";
  }
}

export class MissingSettingError extends Error {
  constructor(variable: string) {
    super(`${variable} is not set. Put it in ${ENVIRONMENT_FILE} (see .env.example).`);
    this.name = "MissingSettingError";
  }
}

/** Copies the file's variables into the environment. A variable already set wins. */
export function loadEnvironmentFile(path: string = ENVIRONMENT_FILE): void {
  loadDotEnv({ path, quiet: true });
}

export function readSettings(environment: Environment): Settings {
  return {
    requestPolicy: readRequestPolicy(environment),
    log: readLogSettings(environment),
    database: readDatabaseSettings(environment),
    helperUrl: readUrl(environment, HELPER_URL_VARIABLE),
    helperConfidenceLines: readConfidenceLines(environment),
    helperSlowAlertMs: readWholeNumber(
      environment,
      HELPER_SLOW_ALERT_VARIABLE,
      DEFAULT_HELPER_SLOW_ALERT_MS,
    ),
    maxDrafts: readWholeNumber(environment, MAX_DRAFTS_VARIABLE, DEFAULT_MAX_DRAFTS),
  };
}

/**
 * The scenario the helper's stand-in is to play (plans/06-helper-stub.md), or none when the
 * variable is unset. The caller says which scenarios there are, so this module knows nothing of
 * the stand-in.
 */
export function readHelperStubScenario(
  environment: Environment,
  scenarios: readonly string[],
): string | undefined {
  const value = environment[HELPER_STUB_VARIABLE];
  if (value === undefined || value === "") return undefined;
  if (scenarios.includes(value)) return value;
  throw new InvalidSettingError(HELPER_STUB_VARIABLE, value, `one of: ${scenarios.join(", ")}`);
}

/** Kept apart from readSettings so that a command which needs no key runs without one. */
export function readOpenAiKey(environment: Environment): string {
  const key = environment[OPENAI_KEY_VARIABLE]?.trim();
  if (!key) throw new MissingSettingError(OPENAI_KEY_VARIABLE);
  if (!PRINTABLE_WITHOUT_SPACES.test(key)) throw new MalformedSecretError(OPENAI_KEY_VARIABLE);
  if (key.length < SHORTEST_SECRET) throw new SecretTooShortError(OPENAI_KEY_VARIABLE);
  return key;
}

/** A provider's limits: its own defaults, each replaced by its variable when that is set. */
export function readProviderLimits(
  environment: Environment,
  settings: ProviderLimitSettings,
): ProviderLimits {
  const { defaults, requestPolicyVariables, slowAlertVariable } = settings;
  return {
    requestPolicy: {
      ...defaults.requestPolicy,
      ...readWholeNumbersThatAreSet(environment, requestPolicyVariables),
    },
    slowAlertMs: readWholeNumber(environment, slowAlertVariable, defaults.slowAlertMs),
  };
}

/** The helper mock's hold, each end only when its variable is set; the mock has its own defaults. */
export function readHelperMockHoldRange(environment: Environment): Partial<HoldRange> {
  return readWholeNumbersThatAreSet(environment, HOLD_RANGE_VARIABLES);
}

/**
 * The range as given, once the mock's defaults have filled the ends that were not set. Refused
 * when the shortest hold is above the longest, which would draw holds from outside the range.
 */
export function checkedHoldRange(range: HoldRange): HoldRange {
  if (range.shortestMs > range.longestMs) {
    const expected = `no higher than ${HOLD_RANGE_VARIABLES.longestMs}, which is ${range.longestMs}`;
    throw new InvalidSettingError(
      HOLD_RANGE_VARIABLES.shortestMs,
      String(range.shortestMs),
      expected,
    );
  }
  return range;
}

/** Where OpenAI's API is, when it is not the package's own address: a proxy, or a test's server. */
export function readOpenAiBaseUrl(environment: Environment): string | undefined {
  return readUrl(environment, OPENAI_BASE_URL_VARIABLE);
}

/**
 * Whether the OpenAI provider asks for prompt caching and measures it
 * (plans/07-agentic-request-handler.md). On unless the variable is set to off.
 */
export function readOpenAiPromptCaching(environment: Environment): boolean {
  const value = environment[OPENAI_PROMPT_CACHING_VARIABLE];
  if (value === undefined || value === "" || value === SWITCHED_ON) return true;
  if (value === SWITCHED_OFF) return false;
  const expected = `"${SWITCHED_ON}" or "${SWITCHED_OFF}"`;
  throw new InvalidSettingError(OPENAI_PROMPT_CACHING_VARIABLE, value, expected);
}

/** An address that must not carry a name and password, which would be written wherever it is. */
function readUrl(environment: Environment, variable: string): string | undefined {
  const value = readAddress(environment, variable, (address) => address);
  if (value !== undefined && hasCredentials(value)) throw new MalformedSecretError(variable);
  return value;
}

function readAddress(
  environment: Environment,
  variable: string,
  shownAs: (value: string) => string,
): string | undefined {
  const value = environment[variable];
  if (value === undefined || value === "") return undefined;
  if (!URL.canParse(value)) throw new InvalidSettingError(variable, shownAs(value), "a URL");
  return value;
}

/** A database's address can hold its password, so a refused one is shown only by its length. */
function byItsLength(value: string): string {
  return `[hidden, ${value.length} characters]`;
}

function readRequestPolicy(environment: Environment): RequestPolicy {
  return {
    ...DEFAULT_REQUEST_POLICY,
    ...readWholeNumbersThatAreSet(environment, REQUEST_POLICY_VARIABLES),
  };
}

/** The whole numbers whose variables are set, each under its name, and no others. */
function readWholeNumbersThatAreSet<Name extends string>(
  environment: Environment,
  variables: Record<Name, string>,
): Partial<Record<Name, number>> {
  const names = Object.keys(variables) as Name[];
  const set = names.filter((name) => environment[variables[name]] !== undefined);
  return Object.fromEntries(
    set.map((name) => [name, readWholeNumber(environment, variables[name], 0)]),
  ) as Partial<Record<Name, number>>;
}

function readWholeNumber(environment: Environment, variable: string, fallback: number): number {
  const value = environment[variable];
  if (value === undefined) return fallback;
  if (!WHOLE_NUMBER_ABOVE_ZERO.test(value)) {
    throw new InvalidSettingError(variable, value, "a whole number above zero");
  }
  return Number(value);
}

function readConfidenceLines(environment: Environment): ConfidenceLines {
  const high = readShare(environment, CONFIDENCE_HIGH_VARIABLE, DEFAULT_CONFIDENCE_LINES.high);
  const low = readShare(environment, CONFIDENCE_LOW_VARIABLE, DEFAULT_CONFIDENCE_LINES.low);
  if (low > high) {
    const expected = `no higher than ${CONFIDENCE_HIGH_VARIABLE}, which is ${high}`;
    throw new InvalidSettingError(CONFIDENCE_LOW_VARIABLE, String(low), expected);
  }
  return { high, low };
}

/** A number from 0 to 1. */
function readShare(environment: Environment, variable: string, fallback: number): number {
  const value = environment[variable];
  if (value === undefined) return fallback;
  const share = Number(value);
  if (!DECIMAL_NUMBER.test(value) || share > 1) {
    throw new InvalidSettingError(variable, value, "a number from 0 to 1");
  }
  return share;
}

function readDatabaseSettings(environment: Environment): DatabaseSettings {
  const embedded = {
    directory: environment[DATABASE_DIRECTORY_VARIABLE] ?? DEFAULT_EMBEDDED_DATABASE.directory,
    port: readWholeNumber(environment, DATABASE_PORT_VARIABLE, DEFAULT_EMBEDDED_DATABASE.port),
  };
  // A database is reached by its name and password, so its address may carry them.
  const url = readAddress(environment, DATABASE_URL_VARIABLE, byItsLength);
  return url === undefined ? { embedded } : { url, embedded };
}

function readLogSettings(environment: Environment): LogSettings {
  return {
    directory: environment[LOG_DIRECTORY_VARIABLE] ?? DEFAULT_LOG_SETTINGS.directory,
    leastLevel: readLogLevel(environment),
    secretValues: readSecretValues(environment),
  };
}

function readSecretValues(environment: Environment): string[] {
  const values = SECRET_VARIABLES.map((variable) => environment[variable]?.trim() ?? "");
  const all = [...values, ...secretsInDatabaseUrl(environment[DATABASE_URL_VARIABLE])];
  return [...new Set(all)].filter((value) => value !== "");
}

/**
 * A database's address carries its password, so the whole address and the password are secret
 * values too: the password as the address writes it, and as it reads once decoded. A password
 * too short to be searched for is not refused, unlike a key: a local Postgres is often reached
 * with one, such as the tool's own `raphie`, which is also the name of its role and database
 * and would be cut from every line that names them. The whole address is still searched for.
 */
function secretsInDatabaseUrl(url: string | undefined): string[] {
  if (url === undefined || !URL.canParse(url)) return [];
  const { password } = new URL(url);
  const passwordForms = [password, decodedOrAsWritten(password)];
  return [url, ...passwordForms.filter((form) => form.length >= SHORTEST_SECRET)];
}

function decodedOrAsWritten(component: string): string {
  try {
    return decodeURIComponent(component);
  } catch {
    // A stray % that begins no escape: the password reads as it is written.
    return component;
  }
}

function readLogLevel(environment: Environment): LogLevel {
  const value = environment[LOG_LEVEL_VARIABLE];
  if (value === undefined) return DEFAULT_LOG_SETTINGS.leastLevel;
  const levels = Object.values(LogLevel) as string[];
  if (!levels.includes(value)) {
    throw new InvalidSettingError(LOG_LEVEL_VARIABLE, value, `one of ${levels.join(", ")}`);
  }
  return value as LogLevel;
}

/** A provider module names the variable that chooses one of its models, and the model when unset. */
export interface ModelNameSetting {
  variable: string;
  defaultModel: string;
}

/** The model a setting names: its variable's value, or the provider's default when unset or empty. */
export function readModelName(environment: Environment, setting: ModelNameSetting): string {
  const value = environment[setting.variable]?.trim();
  return value ? value : setting.defaultModel;
}

/** What one model costs, in US dollars per million tokens (plans/15-smoke-and-evals.md, spending limit). */
export interface ModelPrice {
  inputPerMillion: number;
  /** Zero for a model that only embeds, which writes no output tokens. */
  outputPerMillion: number;
}

/** The smoke suite's own settings (plans/15-smoke-and-evals.md). */
export interface SmokeSettings {
  passesPerCase: number;
  /** Absent when unset: the suite does not start without a limit, from here or its command line. */
  limitUsd?: number;
  /** By model name. */
  prices: Record<string, ModelPrice>;
  /** Where each suite run's results folder is made. */
  resultsDirectory: string;
  /** A folder of case files to run in place of the suite's own; absent when unset. */
  casesDirectory?: string;
}

const SMOKE_PASSES_VARIABLE = "SMOKE_PASSES_PER_CASE";
// Five is the least that gives a median and a spread worth reading (plans/15-smoke-and-evals.md).
const DEFAULT_SMOKE_PASSES = 5;
const SMOKE_LIMIT_VARIABLE = "SMOKE_LIMIT_USD";
const SMOKE_PRICES_VARIABLE = "SMOKE_PRICES";
const SMOKE_RESULTS_VARIABLE = "SMOKE_RESULTS_DIRECTORY";
const DEFAULT_SMOKE_RESULTS = "evals/results";
const SMOKE_CASES_VARIABLE = "SMOKE_CASES_DIRECTORY";
const PRICE_ENTRY = /^([^=\s]+)=(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/;
const PRICES_EXPECTED =
  "a list such as gpt-5.5=1.25/10,text-embedding-3-small=0.02: each model, =, its dollars per million input tokens, and / its dollars per million output tokens when it writes";

export function readSmokeSettings(environment: Environment): SmokeSettings {
  const limitUsd = readSpendingLimit(environment[SMOKE_LIMIT_VARIABLE]);
  return {
    passesPerCase: readWholeNumber(environment, SMOKE_PASSES_VARIABLE, DEFAULT_SMOKE_PASSES),
    ...(limitUsd === undefined ? {} : { limitUsd }),
    prices: readPrices(environment[SMOKE_PRICES_VARIABLE]),
    resultsDirectory: environment[SMOKE_RESULTS_VARIABLE] || DEFAULT_SMOKE_RESULTS,
    ...(environment[SMOKE_CASES_VARIABLE]
      ? { casesDirectory: environment[SMOKE_CASES_VARIABLE] }
      : {}),
  };
}

/** A spending limit in dollars, above zero; undefined when not given. Shared with the command line. */
export function readSpendingLimit(
  value: string | undefined,
  name: string = SMOKE_LIMIT_VARIABLE,
): number | undefined {
  if (value === undefined) return undefined;
  const dollars = Number(value);
  if (!DECIMAL_NUMBER.test(value) || dollars === 0) {
    throw new InvalidSettingError(name, value, "an amount of dollars above zero, such as 0.50");
  }
  return dollars;
}

function readPrices(value: string | undefined): Record<string, ModelPrice> {
  if (value === undefined || value.trim() === "") return {};
  const entries = value.split(",").map((entry) => priceEntryOf(entry.trim(), value));
  return Object.fromEntries(entries);
}

function priceEntryOf(entry: string, whole: string): [string, ModelPrice] {
  const [, model, input, output] = PRICE_ENTRY.exec(entry) ?? [];
  if (model === undefined || input === undefined) {
    throw new InvalidSettingError(SMOKE_PRICES_VARIABLE, whole, PRICES_EXPECTED);
  }
  return [model, { inputPerMillion: Number(input), outputPerMillion: Number(output ?? 0) }];
}
