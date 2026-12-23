import { type Alert, type AlertChannel, Alerter } from "../../src/alerts/alerter.ts";
import { LogLevel } from "../../src/config/config.ts";
import { createLogger, type Logger } from "../../src/logger/logger.ts";
import { FirstCandidateChooser } from "../../src/model/chooser.ts";
import { ModelRequestHandler } from "../../src/model/handler.ts";
import { OpenAiProvider } from "../../src/model/providers/openai.ts";
import { ModelCallTally } from "../../src/model/tally.ts";
import { createRequester } from "../../src/requester/requester.ts";
import type { LocalServer } from "./local-server.ts";

export const TEST_KEY = "test-key-that-must-not-be-stored";
const QUICK_POLICY = {
  attemptTimeoutMs: 2_000,
  maxAttempts: 3,
  totalBudgetMs: 5_000,
  firstBackoffMs: 5,
};
// Quick enough that no test's answer is slow, so an alert in a test means a failed attempt.
const SLOW_ALERT_MS = 2_000;

export class RememberingChannel implements AlertChannel {
  readonly delivered: Alert[] = [];
  deliver(alert: Alert): void {
    this.delivered.push(alert);
  }
}

export interface HandlerAndItsRecords {
  handler: ModelRequestHandler;
  logger: Logger;
  tally: ModelCallTally;
  alerts: RememberingChannel;
}

/** The real handler, with the OpenAI provider pointed at a local server, writing into a folder. */
export function handlerAgainst(server: LocalServer, logFolder: string): HandlerAndItsRecords {
  const logger = createLogger({ directory: logFolder, leastLevel: LogLevel.Trace });
  const tally = new ModelCallTally({ directory: logFolder });
  const alerts = new RememberingChannel();
  const provider = new OpenAiProvider({
    apiKey: TEST_KEY,
    limits: { requestPolicy: {}, slowAlertMs: SLOW_ALERT_MS },
    baseUrl: server.url,
    promptCaching: true,
  });
  const handler = new ModelRequestHandler({
    providers: [provider],
    chooser: new FirstCandidateChooser(),
    tally,
    alerter: new Alerter([alerts], logger),
    requester: createRequester({ logger, policy: QUICK_POLICY }),
  });
  return { handler, logger, tally, alerts };
}
