import { analyseCompany } from "../agent/company-analysis.ts";
import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import { readHelperMockHoldRange, readOpenAiKey } from "../config/config.ts";
import { createHelperMock, HOLD_RANGE } from "../helper-mock/helper-mock.ts";
import { type HelperStub, startHelperServer, startHelperStub } from "../helper-stub/helper-stub.ts";
import { createLogger } from "../logger/logger.ts";
import { type ModelHandlerSettings, modelHandlerFor } from "../model/handler-from-settings.ts";
import { MODELLED_SCENARIO, type StandInScenario } from "./scenarios.ts";

/**
 * Starts what answers for the helper on this machine, in the scenario given: the
 * stub (plans/06-helper-stub.md), or the helper mock, which asks a model
 * (plans/14-helper-mock.md). The mock's parts are put together before its server starts, so a
 * missing key stops the program before anything is listening.
 */
export function startHelperStandIn(
  scenario: StandInScenario,
  settings: ModelHandlerSettings,
): Promise<HelperStub> {
  if (scenario === MODELLED_SCENARIO) return startHelperMock(settings);
  return startHelperStub(scenario);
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
