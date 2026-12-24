import { analyseCompany } from "../agent/company-analysis.ts";
import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import { readHelperMockHoldRange, readOpenAiKey } from "../config/config.ts";
import { createHelperMock, HOLD_RANGE } from "../helper-mock/helper-mock.ts";
import { type HelperStub, startHelperServer, startHelperStub } from "../helper-stub/helper-stub.ts";
import { createLogger } from "../logger/logger.ts";
import { type ModelHandlerSettings, modelHandlerFor } from "./model-handler.ts";
import { checkedScenario, MODELLED_SCENARIO } from "./stub-flag.ts";

/**
 * Starts what answers for the helper on this machine, for the scenario the flag named: the
 * stub (plans/06-helper-stub.md), or the helper mock, which asks a model
 * (plans/14-helper-mock.md). The mock's parts are put together before its server starts, so a
 * missing key stops the program before anything is listening.
 */
export function startHelperStandIn(
  scenario: string,
  settings: ModelHandlerSettings,
): Promise<HelperStub> {
  const checked = checkedScenario(scenario);
  if (checked === MODELLED_SCENARIO) return startHelperMock(settings);
  return startHelperStub(checked);
}

/** The handler, the company analysis on it, the mock on the analysis, the server on the mock. */
function startHelperMock(settings: ModelHandlerSettings): Promise<HelperStub> {
  const logger = createLogger(settings.settings.log);
  const alerter = new Alerter([new TerminalChannel()], logger);
  const handler = modelHandlerFor(settings, { logger, alerter });
  const mock = createHelperMock({
    analyse: (company) => analyseCompany(company, { handler }),
    holdRange: { ...HOLD_RANGE, ...readHelperMockHoldRange(settings.environment) },
    secretsToHide: [readOpenAiKey(settings.environment)],
  });
  return startHelperServer(mock);
}
