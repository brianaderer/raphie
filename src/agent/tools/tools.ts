import { fillLayout } from "../prompt/layout.ts";
import { readPromptText } from "../prompt/prompt-texts.ts";

/**
 * The tool module, a stub (plans/10-agent.md). A tool is a name, a description for the model,
 * the definition of its arguments, and the code that runs it. The definitions are our own, not
 * one provider's wire format. The module holds the list of tools and builds the prompt's `tools`
 * segment from it: which tools are available and each one's definition.
 *
 * The list is empty, because nothing in the pipeline is the model's to decide: the helper is
 * called once on every run with an input the program already has, and the guards are code. So
 * the segment is empty and is left out of the prompt. Running a tool the model asks for is not
 * built; when it is, a tool's result answers its call (AGENTS.md, rule 9).
 */

export enum ToolArgumentType {
  Text = "text",
  Number = "number",
  TrueOrFalse = "true or false",
}

export interface ToolArgument {
  name: string;
  description: string;
  type: ToolArgumentType;
  required: boolean;
}

export interface AgentTool {
  name: string;
  description: string;
  arguments: readonly ToolArgument[];
  run(argumentValues: Record<string, unknown>): Promise<string>;
}

export const AVAILABLE_TOOLS: readonly AgentTool[] = [];

const LAYOUT = readPromptText("tools.layout.md");
const NEEDED = "must be given";
const OPTIONAL = "may be left out";

export function toolsSegment(tools: readonly AgentTool[]): string {
  if (tools.length === 0) return "";
  return fillLayout(LAYOUT, { tools: tools.map(toolValues) });
}

function toolValues(tool: AgentTool) {
  return {
    tool_name: tool.name,
    tool_description: tool.description,
    arguments: tool.arguments.map(argumentValues),
  };
}

function argumentValues(argument: ToolArgument) {
  return {
    argument_name: argument.name,
    argument_description: argument.description,
    argument_type: argument.type,
    argument_need: argument.required ? NEEDED : OPTIONAL,
  };
}
