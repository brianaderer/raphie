/**
 * The model answered, and its answer was not the six facts. The message says what did not fit.
 * It is the one failure of a company analysis that the helper mock tells apart from a failed
 * model call (plans/14-helper-mock.md), so it sits with the mock and imports nothing: whatever
 * does the analysis raises it, and the mock names it without taking in the analysis.
 */
export class CompanyAnswerMisfitError extends Error {
  constructor(whatDidNotFit: string) {
    super(`The model's answer was not valid hints: ${whatDidNotFit}`);
    this.name = "CompanyAnswerMisfitError";
  }
}
