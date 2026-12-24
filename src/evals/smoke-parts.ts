import { checkpointerFor } from "../agent/checkpointer.ts";
import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import {
  type Environment,
  readOpenAiBaseUrl,
  readOpenAiPromptCaching,
  readProviderLimits,
  type Settings,
} from "../config/config.ts";
import type { Database } from "../database/database.ts";
import { RunRecorder } from "../database/recorder.ts";
import { GoToMarketHelper } from "../helper/helper-client.ts";
import { startHelperStub } from "../helper-stub/helper-stub.ts";
import { createLogger, type Logger } from "../logger/logger.ts";
import { FirstCandidateChooser } from "../model/chooser.ts";
import { ModelRequestHandler } from "../model/handler.ts";
import { OPENAI_LIMIT_SETTINGS, OpenAiProvider } from "../model/providers/openai.ts";
import { ModelCallTally } from "../model/tally.ts";
import { createRequester } from "../requester/requester.ts";
import type { SmokeCase } from "./cases.ts";
import type { CaseHelper, SuiteParts } from "./suite.ts";
import { VectorBook } from "./vector-book.ts";

/**
 * The parts of a real run, put together as a person's run puts them together: the one provider
 * behind the request handler, the configured helper through the requester (or, for a case that
 * names a scenario, the helper's stand-in on this machine playing it), the recorder and the
 * checkpointer on the tool's own database.
 */

export interface ModelSettings {
  apiKey: string;
  embeddingModel: string;
}

export function providerFrom(environment: Environment, models: ModelSettings): OpenAiProvider {
  return new OpenAiProvider({
    apiKey: models.apiKey,
    limits: readProviderLimits(environment, OPENAI_LIMIT_SETTINGS),
    baseUrl: readOpenAiBaseUrl(environment),
    promptCaching: readOpenAiPromptCaching(environment),
    embeddingModel: models.embeddingModel,
  });
}

export interface RunPartsInputs {
  provider: OpenAiProvider;
  settings: Settings;
  database: Database;
}

export async function passPartsFrom({
  provider,
  settings,
  database,
}: RunPartsInputs): Promise<Omit<SuiteParts, "spending">> {
  const logger = createLogger(settings.log);
  const alerter = new Alerter([new TerminalChannel()], logger);
  const handler = handlerFrom(provider, settings, { logger, alerter });
  return {
    handler,
    helperFor: helpersFrom(settings, { logger, alerter }),
    recorder: new RunRecorder(database, settings.log.secretValues ?? []),
    checkpointer: await checkpointerFor(database),
    settings: {
      maxDrafts: settings.maxDrafts,
      helperConfidenceLines: settings.helperConfidenceLines,
    },
    book: new VectorBook(handler),
  };
}

interface Reporting {
  logger: Logger;
  alerter: Alerter;
}

function handlerFrom(
  provider: OpenAiProvider,
  settings: Settings,
  { logger, alerter }: Reporting,
): ModelRequestHandler {
  return new ModelRequestHandler({
    providers: [provider],
    chooser: new FirstCandidateChooser(),
    tally: new ModelCallTally({ directory: settings.log.directory }),
    alerter,
    requester: createRequester({ logger, policy: settings.requestPolicy }),
  });
}

const NOTHING_TO_RELEASE = async () => {};

function helpersFrom(
  settings: Settings,
  reporting: Reporting,
): (smokeCase: SmokeCase) => Promise<CaseHelper> {
  const configured = helperAt(settings.helperUrl, settings, reporting);
  return async (smokeCase) => {
    if (smokeCase.helperStub === undefined) {
      return { helper: configured, release: NOTHING_TO_RELEASE };
    }
    const stub = await startHelperStub(smokeCase.helperStub);
    return { helper: helperAt(stub.url, settings, reporting), release: () => stub.close() };
  };
}

function helperAt(
  url: string,
  settings: Settings,
  { logger, alerter }: Reporting,
): GoToMarketHelper {
  return new GoToMarketHelper({
    requester: createRequester({ logger, policy: settings.requestPolicy }),
    alerter,
    url,
    slowAlertMs: settings.helperSlowAlertMs,
  });
}
