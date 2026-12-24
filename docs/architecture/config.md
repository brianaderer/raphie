# Configuration

[← Architecture index](README.md)

## Purpose

`src/config/config.ts` is the only code that decides what a setting means: its variable, its
default and which values are refused. Every other module is handed its settings and reads no
environment variable itself. `src/cli.ts` passes the process's environment in.

## Public interface

| Name | What it does |
|---|---|
| `loadEnvironmentFile(path?)` | Copies the variables in `.env` into the process's environment. A variable that is already set wins over the file. A missing file is not an error. |
| `readSettings(environment)` | Answers with `Settings`: the requester's four limits (`requestPolicy`), the log's folder, least level and the secret values it must hide (`log`), the database's settings (`database`: `url` when `DATABASE_URL` is set, and the tool's own Postgres's `embedded` folder and port) the helper's address (`helperUrl`, present only when a person set `HELPER_URL`; the program holds no address of its own), and the two lines between the helper's three confidence treatments (`helperConfidenceLines`: `high` and `low`, read by [the agent](agent.md)), the slow limit of an attempt on the helper (`helperSlowAlertMs`, for [the helper client](helper.md)), and the most drafts of one email (`maxDrafts`, for the email graph). |
| `readOpenAiKey(environment)` | Answers with the key, or raises `MissingSettingError` or `MalformedSecretError`. |
| `readOpenAiBaseUrl(environment)` | Answers with the address in `OPENAI_BASE_URL`, or `undefined` when it is not set. |
| `readOpenAiPromptCaching(environment)` | Answers whether the OpenAI provider's prompt caching is on: true when `OPENAI_PROMPT_CACHING` is unset, empty or `on`, false when it is `off`; anything else raises `InvalidSettingError`. |
| `readHelperStubScenario(environment, scenarios)` | Answers with the scenario `HELPER_STUB` names, or `undefined` when it is unset or empty; one not among `scenarios` raises `InvalidSettingError`. |
| `readHelperMockHoldRange(environment)` | Answers with the helper mock's `HoldRange` ends whose variables are set, `HELPER_MOCK_SHORTEST_HOLD_MS` and `HELPER_MOCK_LONGEST_HOLD_MS`, and no others; the mock has its own defaults. |
| `checkedHoldRange(range)` | Answers with the `HoldRange` it is given, or raises `InvalidSettingError` naming both hold variables when the shortest is above the longest. It is given the whole range, after the mock's defaults have filled the ends not set. |
| `readProviderLimits(environment, settings)` | Answers with a model provider's `ProviderLimits`: the provider's own defaults, each replaced by its variable when that is set. |
| `readModelName(environment, setting)` | Answers with the model a `ModelNameSetting` names: its variable's value, trimmed, or the provider's default when the variable is unset or empty. |
| `readSmokeSettings(environment)` | Answers with the smoke suite's `SmokeSettings`: passes per case, the spending limit when set, each model's `ModelPrice`, the results folder, and the folder of case files when `SMOKE_CASES_DIRECTORY` is set. |
| `readSpendingLimit(value, name?)` | A limit in dollars above zero, or `undefined` when none is given; `name` is the setting or option an error names. |
| `hasCredentials(url)` | Whether a URL carries a user name or a password. |
| `InvalidSettingError`, `MissingSettingError`, `MalformedSecretError`, `SecretTooShortError` | A setting a person must correct. Each message names the variable; the last two never repeat the value. `SecretTooShortError` is a `MalformedSecretError`. |
| `RequestPolicy`, `ProviderLimits`, `ProviderLimitSettings`, `ModelNameSetting`, `ConfidenceLines`, `HoldRange`, `SmokeSettings`, `ModelPrice`, `LogSettings`, `DatabaseSettings`, `EmbeddedDatabaseSettings`, `Settings`, `Environment`, `LogLevel` | The types and the enum of levels that other modules share. |

## How it works

**The key is checked apart from the rest.** Only `readOpenAiKey` requires `OPENAI_API_KEY` and checks its
form, so a command that makes no model request runs without a key, or with a malformed one.

**The log and the database are told what to hide.** `readSettings` puts the value of every variable in
`SECRET_VARIABLES` that is set into `log.secretValues`, and [the request log](logger.md) removes those
values from what it writes. The list is required on `LogSettings`, so no logger can be made
without saying what its secrets are; it is empty when none is set. A new service's key is added to
`SECRET_VARIABLES`. `DATABASE_URL` is not a secret
as a whole but carries one, so the whole address and its password go in too: the password as the
address writes it and, when it is percent-encoded, as it reads decoded. A password shorter than
`SHORTEST_SECRET` is not refused, unlike a key: a local Postgres is often reached with one, such as
the tool's own `raphie`, which is also its role's and database's name and would be cut from every
line naming them. Such a password is left out of the list, and only the whole address is searched. `test-model` and `write-email` hand the same values to [the database's
recorder](database.md), which removes them from what it stores.

**A provider's limits are optional.** `ProviderLimits.requestPolicy` holds only the limits that
the provider states or whose variable is set. A limit that is missing there is filled in later by
the requester, with its own value ([requester.md](requester.md)).

**What is refused.** A limit must be a whole number above zero. A limit that is present but empty
is refused too, so a commented-out limit in `.env.example` must be given a value when it is
uncommented. `LOG_LEVEL` must be one of the six levels. `HELPER_URL` and `OPENAI_BASE_URL` must be
URLs, and an empty one counts as not set; so must `DATABASE_URL`. `DATABASE_PORT`, `HELPER_SLOW_ALERT_MS` and `GUARDS_MAX_DRAFTS` must be whole
numbers above zero. `HELPER_CONFIDENCE_HIGH` and `HELPER_CONFIDENCE_LOW` must be numbers from 0 to 1
written in plain decimals, and the lower line may not be above the upper one. The message shows the refused value, except for `DATABASE_URL`, which can hold
a password and is shown only by its length.

**What is refused without being shown.** The key must be one line of printable characters with no
spaces; spaces around it are dropped first. It must also be at least as long as the shortest value
the log searches for (`SHORTEST_SECRET`, 8 characters, in `src/logger/secrets.ts`): a shorter key
raises `SecretTooShortError`, a kind of `MalformedSecretError`, so no key the program uses is ever
silently left unsearched. `HELPER_URL` and `OPENAI_BASE_URL` must not carry a name and password
(`https://name:password@...`), which would be logged with the address. These raise
`MalformedSecretError`. The message for a missing key shows no value either. `DATABASE_URL` may carry
a name and password, since that is how a database is reached.

**Only the key is hidden by value.** `SECRET_VARIABLES` holds `OPENAI_API_KEY` and not `DATABASE_URL`.

## Uses

- `dotenv`, to read the file. No other module imports it.
- [The request log](logger.md): `SHORTEST_SECRET`, the shortest value its search by value looks for.

## Used by

- `src/cli.ts` loads the file, reads the settings, and turns the three errors into exit code 2.
- `src/cli/test-endpoint.ts` checks a URL it is given with `hasCredentials`.
- `src/model/handler-from-settings.ts`, for `test-model`, `write-email`, `resume` and the helper mock, reads
  the key, the OpenAI address and the provider's limits.
- `src/helper-stand-in/helper-stand-in.ts` reads the helper mock's hold range and the key it must hide.
- [The helper mock](helper-mock.md) imports the `HoldRange` type, and `checkedHoldRange` to
  refuse a range whose shortest is above its longest.
- `src/database/open-database.ts` takes `DatabaseSettings`.
- [The agent](agent.md) imports the `ConfidenceLines` type, which `buildEmailPrompt` and
  `treatmentOf` are given.
- [The smoke suite](evals.md) reads the settings, its own among them, and the embedding model's
  name.
- `src/cli/command.ts`, `src/cli/email-status.ts`, [the request log](logger.md), [the requester](requester.md) and
  [model requests](model.md) import its types; the log also uses the `LogLevel` enum.

## Configuration and data

`.env`, in the folder the program is started from. Git ignores it. `.env.example` lists every
variable, and `README.md` explains each.

| Variable | Default |
|---|---|
| `OPENAI_API_KEY` | none; needed by `write-email`, `test-model`, `resume`, the smoke suite, and the stand-in helper's `modelled` scenario |
| `HELPER_STUB` | none, which leaves the stand-in helper on `modelled`; read by `readHelperStubScenario` |
| `HELPER_URL` | none: `Settings` then has no `helperUrl`, and the tool asks its own stand-in helper |
| `HELPER_ATTEMPT_TIMEOUT_MS` | `20000` |
| `HELPER_MAX_ATTEMPTS` | `3` |
| `HELPER_TOTAL_BUDGET_MS` | `60000` |
| `HELPER_FIRST_BACKOFF_MS` | `500` |
| `HELPER_CONFIDENCE_HIGH` | `0.7` |
| `HELPER_CONFIDENCE_LOW` | `0.4` |
| `HELPER_SLOW_ALERT_MS` | `5000` |
| `GUARDS_MAX_DRAFTS` | `3` |
| `LOG_DIRECTORY` | `logs` |
| `LOG_LEVEL` | `debug` |
| `OPENAI_BASE_URL` | the `openai` package's own address |
| `OPENAI_PROMPT_CACHING` | `on` |
| `OPENAI_ATTEMPT_TIMEOUT_MS`, `OPENAI_MAX_ATTEMPTS`, `OPENAI_TOTAL_BUDGET_MS`, `OPENAI_FIRST_BACKOFF_MS` | the matching `HELPER_` limit |
| `OPENAI_SLOW_ALERT_MS` | `5000`, stated in `src/model/providers/openai.ts` |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small`, stated in `src/model/providers/openai.ts`; read by the smoke suite; `write-email` uses the default |
| `SMOKE_LIMIT_USD`, `SMOKE_PRICES` | none; the smoke suite does not start without them (`--limit-usd` can stand in for the first) |
| `SMOKE_PASSES_PER_CASE` | `5` |
| `SMOKE_RESULTS_DIRECTORY` | `evals/results` |
| `SMOKE_CASES_DIRECTORY` | unset: the suite's own cases, in `evals/cases` |
| `HELPER_MOCK_SHORTEST_HOLD_MS`, `HELPER_MOCK_LONGEST_HOLD_MS` | `5700`, `14900`, stated in `src/helper-mock/helper-mock.ts` |
| `DATABASE_URL` | unset: the tool runs its own Postgres ([database.md](database.md)) |
| `DATABASE_DIRECTORY` | `data/postgres` |
| `DATABASE_PORT` | `54329` |

The tests are in `tests/config/config.test.ts`.
