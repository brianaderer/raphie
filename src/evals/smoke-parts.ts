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
import { startHelperStandIn } from "../helper-stand-in/helper-stand-in.ts";
import type { StandInScenario } from "../helper-stand-in/scenarios.ts";
import { createLogger, type Logger } from "../logger/logger.ts";
import { FirstCandidateChooser } from "../model/chooser.ts";
import { ModelRequestHandler } from "../model/handler.ts";
import { OPENAI_LIMIT_SETTINGS, OpenAiProvider } from "../model/providers/openai.ts";
import { ModelCallTally } from "../model/tally.ts";
import { createRequester } from "../requester/requester.ts";
import type { HelperInPlay, PassParts } from "./pass.ts";
import { VectorBook } from "./vector-book.ts";

/**
 * The parts of a real run, put together as a person's run puts them together: the one provider
 * behind the request handler, the helper's client through the requester, the recorder and the
 * checkpointer on the tool's own database. The one difference: the helper asked is always the
 * tool's own stand-in, started for the pass and playing the scenario the case names
 * (plans/15-smoke-and-evals.md), whatever address the environment holds.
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
  /** Holds the key the modelled stand-in asks its model with. */
  environment: Environment;
  database: Database;
}

export async function passPartsFrom(inputs: RunPartsInputs): Promise<PassParts> {
  const { provider, settings, database } = inputs;
  const logger = createLogger(settings.log);
  const alerter = new Alerter([new TerminalChannel()], logger);
  const handler = handlerFrom(provider, settings, { logger, alerter });
  return {
    handler,
    helperPlaying: (scenario) => standInPlaying(scenario, inputs, { logger, alerter }),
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

/** Starts the stand-in on the scenario, and the helper's client pointed at it and nowhere else. */
async function standInPlaying(
  scenario: StandInScenario,
  { settings, environment }: RunPartsInputs,
  { logger, alerter }: Reporting,
): Promise<HelperInPlay> {
  const standIn = await startHelperStandIn(scenario, { settings, environment });
  const helper = new GoToMarketHelper({
    requester: createRequester({ logger, policy: settings.requestPolicy }),
    alerter,
    url: standIn.url,
    slowAlertMs: settings.helperSlowAlertMs,
  });
  return { helper, close: () => standIn.close() };
}
