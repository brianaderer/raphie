import type { Alerter } from "../alerts/alerter.ts";
import {
  type Environment,
  readOpenAiBaseUrl,
  readOpenAiKey,
  readOpenAiPromptCaching,
  readProviderLimits,
  type Settings,
} from "../config/config.ts";
import type { Logger } from "../logger/logger.ts";
import { FirstCandidateChooser } from "../model/chooser.ts";
import { ModelRequestHandler } from "../model/handler.ts";
import { OPENAI_LIMIT_SETTINGS, OpenAiProvider } from "../model/providers/openai.ts";
import { ModelCallTally } from "../model/tally.ts";
import { createRequester } from "../requester/requester.ts";

/**
 * What the handler is put together from: the settings, and the environment that holds the key.
 * A command's context carries both; the helper mock, which starts before any command, is given
 * them alone.
 */
export interface ModelHandlerSettings {
  settings: Settings;
  environment: Environment;
}

/** Where a handler writes its record and reports its calls. */
export interface HandlerRecords {
  logger: Logger;
  alerter: Alerter;
}

/**
 * The model request handler as everything that calls a model puts it together: the one
 * provider, its limits, the tally and the alerts. Reads the OpenAI key first, so a key that is
 * missing or malformed (MissingSettingError, naming the variable) stops the program before it
 * calls anything.
 */
export function modelHandlerFor(
  { settings, environment }: ModelHandlerSettings,
  { logger, alerter }: HandlerRecords,
): ModelRequestHandler {
  const provider = new OpenAiProvider({
    apiKey: readOpenAiKey(environment),
    limits: readProviderLimits(environment, OPENAI_LIMIT_SETTINGS),
    baseUrl: readOpenAiBaseUrl(environment),
    promptCaching: readOpenAiPromptCaching(environment),
  });
  return new ModelRequestHandler({
    providers: [provider],
    chooser: new FirstCandidateChooser(),
    tally: new ModelCallTally({ directory: settings.log.directory }),
    alerter,
    requester: createRequester({ logger, policy: settings.requestPolicy }),
  });
}
