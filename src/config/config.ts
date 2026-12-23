import { config as loadDotEnv } from "dotenv";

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
  /** The values of the program's own secrets. None of them is ever written to the log. */
  secretValues?: readonly string[];
}

export interface Settings {
  requestPolicy: RequestPolicy;
  log: LogSettings;
  /** The go-to-market helper endpoint the tool calls. */
  helperUrl: string;
}

export type Environment = Record<string, string | undefined>;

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

const DEFAULT_LOG_SETTINGS: LogSettings = { directory: "logs", leastLevel: LogLevel.Debug };
const LOG_DIRECTORY_VARIABLE = "LOG_DIRECTORY";
const LOG_LEVEL_VARIABLE = "LOG_LEVEL";
const OPENAI_KEY_VARIABLE = "OPENAI_API_KEY";
const OPENAI_BASE_URL_VARIABLE = "OPENAI_BASE_URL";
const HELPER_URL_VARIABLE = "HELPER_URL";
const REAL_HELPER_URL =
  "https://code-challenge-basic-463015353641.us-central1.run.app/company-analysis";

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
    helperUrl: readUrl(environment, HELPER_URL_VARIABLE) ?? REAL_HELPER_URL,
  };
}

/** Kept apart from readSettings so that a command which needs no key runs without one. */
export function readOpenAiKey(environment: Environment): string {
  const key = environment[OPENAI_KEY_VARIABLE]?.trim();
  if (!key) throw new MissingSettingError(OPENAI_KEY_VARIABLE);
  if (!PRINTABLE_WITHOUT_SPACES.test(key)) throw new MalformedSecretError(OPENAI_KEY_VARIABLE);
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
      ...readLimitsThatAreSet(environment, requestPolicyVariables),
    },
    slowAlertMs: readWholeNumber(environment, slowAlertVariable, defaults.slowAlertMs),
  };
}

/** Where OpenAI's API is, when it is not the package's own address: a proxy, or a test's server. */
export function readOpenAiBaseUrl(environment: Environment): string | undefined {
  return readUrl(environment, OPENAI_BASE_URL_VARIABLE);
}

function readUrl(environment: Environment, variable: string): string | undefined {
  const value = environment[variable];
  if (value === undefined || value === "") return undefined;
  if (!URL.canParse(value)) throw new InvalidSettingError(variable, value, "a URL");
  if (hasCredentials(value)) throw new MalformedSecretError(variable);
  return value;
}

function readRequestPolicy(environment: Environment): RequestPolicy {
  return {
    ...DEFAULT_REQUEST_POLICY,
    ...readLimitsThatAreSet(environment, REQUEST_POLICY_VARIABLES),
  };
}

/** The limits whose variables are set, and no others. */
function readLimitsThatAreSet(
  environment: Environment,
  variables: Record<keyof RequestPolicy, string>,
): Partial<RequestPolicy> {
  const limits = Object.keys(variables) as (keyof RequestPolicy)[];
  const set = limits.filter((limit) => environment[variables[limit]] !== undefined);
  return Object.fromEntries(
    set.map((limit) => [limit, readWholeNumber(environment, variables[limit], 0)]),
  );
}

function readWholeNumber(environment: Environment, variable: string, fallback: number): number {
  const value = environment[variable];
  if (value === undefined) return fallback;
  if (!WHOLE_NUMBER_ABOVE_ZERO.test(value)) {
    throw new InvalidSettingError(variable, value, "a whole number above zero");
  }
  return Number(value);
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
  return values.filter((value) => value !== "");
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
