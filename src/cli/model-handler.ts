import type { Alerter } from "../alerts/alerter.ts";
import {
  readOpenAiBaseUrl,
  readOpenAiKey,
  readOpenAiPromptCaching,
  readProviderLimits,
} from "../config/config.ts";
import type { Logger } from "../logger/logger.ts";
import { FirstCandidateChooser } from "../model/chooser.ts";
import { ModelRequestHandler } from "../model/handler.ts";
import { OPENAI_LIMIT_SETTINGS, OpenAiProvider } from "../model/providers/openai.ts";
import { ModelCallTally } from "../model/tally.ts";
import { createRequester } from "../requester/requester.ts";
import type { CommandContext } from "./command.ts";

/** Where a command's handler writes its record and reports its calls. */
export interface HandlerRecords {
  logger: Logger;
  alerter: Alerter;
}

/**
 * The model request handler as every command that calls a model puts it together: the one
 * provider, its limits, the tally and the alerts. Reads the OpenAI key first, so a key that is
 * missing or malformed stops the command before it calls anything.
 */
export function modelHandlerFor(
  context: CommandContext,
  { logger, alerter }: HandlerRecords,
): ModelRequestHandler {
  const { settings, environment } = context;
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
