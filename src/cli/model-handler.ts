import { Alerter } from "../alerts/alerter.ts";
import { TerminalChannel } from "../alerts/terminal-channel.ts";
import {
  type Environment,
  readOpenAiBaseUrl,
  readOpenAiKey,
  readProviderLimits,
  type Settings,
} from "../config/config.ts";
import type { Logger } from "../logger/logger.ts";
import { FirstCandidateChooser } from "../model/chooser.ts";
import { ModelRequestHandler } from "../model/handler.ts";
import { OPENAI_LIMIT_SETTINGS, OpenAiProvider } from "../model/providers/openai.ts";
import { ModelCallTally } from "../model/tally.ts";
import { createRequester } from "../requester/requester.ts";

/** What the handler is put together from: the settings, and the environment that holds the key. */
export interface ModelHandlerSettings {
  settings: Settings;
  environment: Environment;
}

/**
 * Puts the handler together from its parts: the one provider, its limits, the tally, the alerts.
 * Without OPENAI_API_KEY it raises MissingSettingError, naming the variable.
 */
export function modelHandlerFrom(
  { settings, environment }: ModelHandlerSettings,
  logger: Logger,
): ModelRequestHandler {
  const provider = new OpenAiProvider({
    apiKey: readOpenAiKey(environment),
    limits: readProviderLimits(environment, OPENAI_LIMIT_SETTINGS),
    baseUrl: readOpenAiBaseUrl(environment),
  });
  return new ModelRequestHandler({
    providers: [provider],
    chooser: new FirstCandidateChooser(),
    tally: new ModelCallTally({ directory: settings.log.directory }),
    alerter: new Alerter([new TerminalChannel()], logger),
    requester: createRequester({ logger, policy: settings.requestPolicy }),
  });
}
