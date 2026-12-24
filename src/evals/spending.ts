import type { ModelPrice } from "../config/config.ts";

/**
 * The spending limit of a suite run (plans/15-smoke-and-evals.md, A spending limit per suite
 * run). Spending is counted from the token counts each answer reported, at the prices set for
 * each model. Before each pass, the pass's worst case is added to what has been spent: every
 * draft allowed at the largest writing call seen so far, and one embedding request at the
 * largest seen. No pass starts that would cross the limit.
 */

export enum CallKind {
  Writing = "writing",
  Embedding = "embedding",
}

/** One model call's tokens, as its answer reported them. */
export interface TokensUsed {
  kind: CallKind;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

const TOKENS_PER_PRICE = 1_000_000;
const DOLLAR_DECIMALS = 4;
const NO_PRICE: ModelPrice = { inputPerMillion: 0, outputPerMillion: 0 };

/** The models among those used that have no price set, in the order given. */
export function modelsWithoutAPrice(
  prices: Readonly<Record<string, ModelPrice>>,
  models: readonly string[],
): string[] {
  return models.filter((model) => prices[model] === undefined);
}

export class SpendingLimit {
  private spent = 0;
  private readonly largestCall: Record<CallKind, number> = {
    [CallKind.Writing]: 0,
    [CallKind.Embedding]: 0,
  };

  constructor(
    readonly limitUsd: number,
    private readonly prices: Readonly<Record<string, ModelPrice>>,
  ) {}

  get spentUsd(): number {
    return this.spent;
  }

  /** Adds the calls' cost to what is spent, and keeps the largest call of each kind. */
  record(calls: readonly TokensUsed[]): void {
    for (const call of calls) {
      const cost = this.costOf(call);
      this.spent += cost;
      this.largestCall[call.kind] = Math.max(this.largestCall[call.kind], cost);
    }
  }

  /** A model with no price costs nothing here; the command refuses to start without every price. */
  costOf(call: TokensUsed): number {
    const price = this.prices[call.model] ?? NO_PRICE;
    const input = (call.inputTokens / TOKENS_PER_PRICE) * price.inputPerMillion;
    return input + (call.outputTokens / TOKENS_PER_PRICE) * price.outputPerMillion;
  }

  allowsAnotherPass(maxDrafts: number): boolean {
    return this.spent + this.worstCaseOfAPass(maxDrafts) <= this.limitUsd;
  }

  stopReason(maxDrafts: number): string {
    const worstCase = dollars(this.worstCaseOfAPass(maxDrafts));
    return `The spending limit of ${dollars(this.limitUsd)} stopped the suite: ${dollars(this.spent)} spent, and the next pass could cost up to ${worstCase} more.`;
  }

  private worstCaseOfAPass(maxDrafts: number): number {
    return maxDrafts * this.largestCall[CallKind.Writing] + this.largestCall[CallKind.Embedding];
  }
}

/** An amount as a person reads it: a dollar sign, and no more than four decimals. */
export function dollars(amount: number): string {
  return `$${Number(amount.toFixed(DOLLAR_DECIMALS))}`;
}
