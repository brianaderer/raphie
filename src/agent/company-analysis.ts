import { readFileSync } from "node:fs";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { RequestEventListener } from "../events/events.ts";
import type { ModelRequestHandler } from "../model/handler.ts";
import { type CompanyFacts, factsInAnswer } from "./company-hints.ts";
import { HandlerChatModel } from "./handler-chat-model.ts";

/**
 * The helper mock's one model step (plans/14-helper-mock.md): a one-step graph that asks the
 * model, through the request handler, for six facts about one company, and checks the answer
 * against their schema before returning it.
 */

/** What a request said of the company. A part the request did not carry is empty. */
export interface CompanyDetails {
  name: string;
  description: string;
}

export interface CompanyAnalysisParts {
  handler: ModelRequestHandler;
  onEvent?: RequestEventListener;
}

/** The name the step goes by in the graph. */
export const COMPANY_ANALYSIS_STEP = "analyse";

// Read from the file beside the code, so the prompt sent is the reviewed text, byte for byte.
const INSTRUCTIONS = readFileSync(
  new URL("./prompts/company-analysis.md", import.meta.url),
  "utf8",
);

const CompanyAnalysisState = Annotation.Root({
  company: Annotation<CompanyDetails>(),
  facts: Annotation<CompanyFacts>(),
});

/** The facts about one company. Fails as the model call fails, or with CompanyAnswerMisfitError. */
export async function analyseCompany(
  company: CompanyDetails,
  parts: CompanyAnalysisParts,
): Promise<CompanyFacts> {
  const { facts } = await companyAnalysisGraph(parts).invoke({ company });
  return facts;
}

function companyAnalysisGraph(parts: CompanyAnalysisParts) {
  const chatModel = new HandlerChatModel({
    handler: parts.handler,
    requestKind: COMPANY_ANALYSIS_STEP,
    listeners: { onEvent: parts.onEvent },
  });
  const analyse = async ({ company }: typeof CompanyAnalysisState.State) => {
    const message = await chatModel.invoke([
      new SystemMessage(INSTRUCTIONS),
      new HumanMessage(inputFor(company)),
    ]);
    return { facts: factsInAnswer(message.text) };
  };
  return new StateGraph(CompanyAnalysisState)
    .addNode(COMPANY_ANALYSIS_STEP, analyse)
    .addEdge(START, COMPANY_ANALYSIS_STEP)
    .addEdge(COMPANY_ANALYSIS_STEP, END)
    .compile();
}

/** One line for each part of the company the request carried. */
function inputFor(company: CompanyDetails): string {
  const lines = [
    company.name && `Company name: ${company.name}`,
    company.description && `Company description: ${company.description}`,
  ];
  return lines.filter(Boolean).join("\n");
}
