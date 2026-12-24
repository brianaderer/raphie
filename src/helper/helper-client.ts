import { type Alerter, alertDetailOf } from "../alerts/alerter.ts";
import {
  AttemptOutcomeKind,
  EventName,
  type RequestEvent,
  type RequestEventListener,
} from "../events/events.ts";
import { httpExchange } from "../requester/attempt.ts";
import {
  type AttemptRecord,
  RequestBudgetSpentError,
  type Requester,
  RequestRejectedError,
  RequestStreamBrokenError,
  type RunResult,
} from "../requester/requester.ts";

/**
 * The client of the go-to-market helper (docs/challenge-brief.md, section 4): one POST of the
 * company's name, through the requester, so its limits, retries and log apply; each attempt is
 * reported to the alerter; and the finished call is handed to the caller whole, answered or not,
 * so it can be stored (plans/09-database.md). The answer is read into the brief's shape.
 */

/** The helper's answer, in its own codes. A field it did not return, or returned in another type, is left out. */
export interface CompanyHints {
  vertical?: string;
  companyType?: string;
  operatingRegions?: string[];
  supportMotion?: string;
  isCryptoRelated?: boolean;
  kycAmlIntensity?: string;
  confidence?: number;
}

export interface GoToMarketHelperParts {
  requester: Requester;
  alerter: Alerter;
  url: string;
  /** An attempt that takes longer than this raises an alert. */
  slowAlertMs: number;
}

/** One request to the helper once it has ended: exactly what was sent, and every attempt whole. */
export interface FinishedHelperCall {
  sent: Record<string, unknown>;
  attempts: AttemptRecord[];
}

export interface HelperListeners {
  onEvent?: RequestEventListener;
  /** Told once the request has ended, before the hints are answered or the failure raised. */
  onCallFinished?: (call: FinishedHelperCall) => Promise<void>;
}

/** The helper gave no usable answer: it failed after the requester's retries, or answered with something that is not hints. */
export class HelperUnavailableError extends Error {
  constructor(
    reason: string,
    readonly attempts: AttemptRecord[],
    options?: ErrorOptions,
  ) {
    super(reason, options);
    this.name = "HelperUnavailableError";
  }
}

/**
 * The helper answered, and its answer is not hints. Nothing was retried: it did answer. It is a
 * kind of the helper giving no usable answer, so whatever handles that handles this.
 */
export class HelperAnswerUnreadableError extends HelperUnavailableError {
  constructor(attempts: AttemptRecord[]) {
    super("The helper's answer is not an object of hints.", attempts);
    this.name = "HelperAnswerUnreadableError";
  }
}

/** How the alerter and the stored record name the helper. */
export const HELPER_SERVICE = "helper";

type HintField = keyof CompanyHints;
const TEXT_FIELDS: readonly HintField[] = [
  "vertical",
  "companyType",
  "supportMotion",
  "kycAmlIntensity",
];

export class GoToMarketHelper {
  constructor(private readonly parts: GoToMarketHelperParts) {}

  async hintsFor(companyName: string, listeners: HelperListeners = {}): Promise<CompanyHints> {
    const exchange = httpExchange({
      method: "POST",
      url: this.parts.url,
      body: { name: companyName },
    });
    const handOn = async (attempts: AttemptRecord[]) => {
      const [first] = attempts;
      if (first === undefined) return;
      await listeners.onCallFinished?.({ sent: exchange.describe(first), attempts });
    };
    const result = await this.run(exchange, listeners).catch(async (failure: unknown) => {
      await handOn(attemptsOf(failure));
      throw asHelperFailure(failure);
    });
    await handOn(result.attempts);
    return hintsIn(result);
  }

  private run(exchange: ReturnType<typeof httpExchange>, listeners: HelperListeners) {
    return this.parts.requester.run(exchange, {
      onEvent: (event) => {
        try {
          listeners.onEvent?.(event);
        } finally {
          this.reportToTheAlerter(event);
        }
      },
    });
  }

  private reportToTheAlerter(event: RequestEvent): void {
    if (event.name !== EventName.AttemptAnswered && event.name !== EventName.AttemptFailed) return;
    const call = {
      source: HELPER_SERVICE,
      subject: this.parts.url,
      durationMs: event.durationMs,
      failed: event.outcome !== AttemptOutcomeKind.Answered,
      detail: alertDetailOf(event),
    };
    this.parts.alerter.reportCall(call, this.parts.slowAlertMs);
  }
}

function asHelperFailure(failure: unknown): unknown {
  const isRequestFailure =
    failure instanceof RequestRejectedError ||
    failure instanceof RequestBudgetSpentError ||
    failure instanceof RequestStreamBrokenError;
  if (!isRequestFailure) return failure;
  return new HelperUnavailableError(failure.message, failure.attempts, { cause: failure });
}

function hintsIn(result: RunResult): CompanyHints {
  const body = result.answer.body;
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HelperAnswerUnreadableError(result.attempts);
  }
  return hintsOf(body as Record<string, unknown>);
}

function hintsOf(body: Record<string, unknown>): CompanyHints {
  const hints: Record<string, unknown> = {};
  for (const field of TEXT_FIELDS) if (typeof body[field] === "string") hints[field] = body[field];
  if (isListOfText(body.operatingRegions)) hints.operatingRegions = body.operatingRegions;
  if (typeof body.isCryptoRelated === "boolean") hints.isCryptoRelated = body.isCryptoRelated;
  if (typeof body.confidence === "number") hints.confidence = body.confidence;
  return hints as CompanyHints;
}

function isListOfText(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** The attempts a failed request carries; none when it failed before its first attempt. */
function attemptsOf(failure: unknown): AttemptRecord[] {
  const attempts = (failure as { attempts?: unknown } | undefined)?.attempts;
  return Array.isArray(attempts) ? attempts : [];
}
