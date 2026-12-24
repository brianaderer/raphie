import { CompanyAnswerMisfitError } from "../agent/company-hints.ts";
import { checkedHoldRange, type HoldRange } from "../config/config.ts";
import {
  type CompanyInRequest,
  HELPER_FAILURE_ERROR,
  type HelperAnswer,
  type HelperResponder,
  UNAVAILABLE_BODY,
} from "../helper-stub/helper-stub.ts";
import { withSecretsHidden, withSecretValuesRemoved } from "../logger/secrets.ts";

/**
 * A mock of the go-to-market helper endpoint that behaves as the real one was built to behave
 * (plans/14-helper-mock.md): some requests are refused at once, some answers are held back, and
 * the rest are worked out by asking a model about the company. It decides; the analysis asks.
 * The model makes up six facts; the mock draws the confidence, since the mock is only for testing
 * and both sides of the confidence line must be reachable with any company's name.
 *
 * Draws from the random source, in this order: whether to refuse; whether to hold; how long, when
 * it holds; the confidence, when the answer is 200.
 */

/** 2 of 33 valid requests to the real endpoint were refused before any work was done. */
export const REFUSAL_SHARE = 0.06;
/** 8 of 33 answers from the real endpoint took far longer than its model could have. */
export const HOLD_SHARE = 0.24;
/** The shortest and longest of those 8 answers. */
export const HOLD_RANGE: HoldRange = { shortestMs: 5_700, longestMs: 14_900 };

/** The confidence is drawn evenly between 0 and 1 and given to this many decimal places. */
export const CONFIDENCE_DECIMAL_PLACES = 2;

const MODEL_FAILED_PREFIX = "LLM API request failed: ";
const UNAVAILABLE_STATUS = 503;
const OK_STATUS = 200;

/** Asks for the facts about one company; fails as the model fails, or as its answer misfits. */
export type CompanyAnalysis = (company: CompanyInRequest) => Promise<object>;

export interface HelperMockParts {
  analyse: CompanyAnalysis;
  /** Numbers from 0 up to 1. A test hands in its own, so a run can be repeated exactly. */
  random?: () => number;
  holdRange?: HoldRange;
  /** Values that must never reach an answer's body, such as the model's key. */
  secretsToHide: readonly string[];
}

/** The mock, as what answers the helper's server. It accepts a description with no name. */
export function createHelperMock(parts: HelperMockParts): HelperResponder {
  checkedHoldRange(parts.holdRange ?? HOLD_RANGE);
  return {
    canAnswer: (company) => company.name !== "" || company.description !== "",
    answer: (company) => new HelperMock(parts).answer(company),
  };
}

class HelperMock {
  private readonly random: () => number;
  private readonly arrivedAt = Date.now();

  constructor(private readonly parts: HelperMockParts) {
    this.random = parts.random ?? Math.random;
  }

  async answer(company: CompanyInRequest): Promise<HelperAnswer> {
    if (this.random() < REFUSAL_SHARE)
      return { status: UNAVAILABLE_STATUS, body: UNAVAILABLE_BODY };
    const holdMs = this.drawnHoldMs();
    const worked = await this.analysed(company);
    // The hold is a floor from the request's arrival, not a wait added to the model's time.
    return { ...worked, delayMs: Math.max(0, holdMs - (Date.now() - this.arrivedAt)) };
  }

  private drawnHoldMs(): number {
    if (this.random() >= HOLD_SHARE) return 0;
    const { shortestMs, longestMs } = this.parts.holdRange ?? HOLD_RANGE;
    return shortestMs + this.random() * (longestMs - shortestMs);
  }

  private async analysed(company: CompanyInRequest): Promise<HelperAnswer> {
    try {
      const facts = await this.parts.analyse(company);
      return { status: OK_STATUS, body: { ...facts, confidence: this.drawnConfidence() } };
    } catch (error) {
      return { status: UNAVAILABLE_STATUS, body: this.failureBody(error) };
    }
  }

  private drawnConfidence(): number {
    const scale = 10 ** CONFIDENCE_DECIMAL_PLACES;
    return Math.round(this.random() * scale) / scale;
  }

  private failureBody(error: unknown): { error: string; message: string } {
    const message =
      error instanceof CompanyAnswerMisfitError
        ? error.message
        : `${MODEL_FAILED_PREFIX}${describeModelFailure(error)}`;
    return {
      error: HELPER_FAILURE_ERROR,
      message: withSecretValuesRemoved(message, this.parts.secretsToHide),
    };
  }
}

/** The failure's text, with what the provider last answered, as the request log keeps it. */
function describeModelFailure(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const attempts: unknown = Object(error).attempts;
  const last = Array.isArray(attempts) ? attempts.at(-1) : undefined;
  const answered = last?.body ?? last?.error;
  if (answered === undefined) return error.message;
  return `${error.message} ${JSON.stringify(withSecretsHidden(answered))}`;
}
