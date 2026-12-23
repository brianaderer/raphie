import { describe, expect, test } from "vitest";
import {
  type AgentTool,
  AVAILABLE_TOOLS,
  ToolArgumentType,
  toolsSegment,
} from "../../src/agent/tools/tools.ts";

const LOOKUP: AgentTool = {
  name: "look_up_ticket",
  description: "Finds one support ticket by its number.",
  arguments: [
    {
      name: "ticket_number",
      description: "The ticket's number as the support desk shows it.",
      type: ToolArgumentType.Text,
      required: true,
    },
    {
      name: "with_history",
      description: "Whether to include the replies so far.",
      type: ToolArgumentType.TrueOrFalse,
      required: false,
    },
  ],
  run: async () => "unused",
};

describe("the tools segment", () => {
  test("is empty with no tools", () => {
    expect(toolsSegment([])).toBe("");
  });

  test("is empty for the tools available today, since there are none", () => {
    expect(AVAILABLE_TOOLS).toHaveLength(0);
    expect(toolsSegment(AVAILABLE_TOOLS)).toBe("");
  });

  test("names a tool added to the list, with its description", () => {
    const text = toolsSegment([LOOKUP]);
    expect(text).toContain(LOOKUP.name);
    expect(text).toContain(LOOKUP.description);
  });

  test("gives each of a tool's arguments with its description, its kind and whether it is needed", () => {
    const lines = toolsSegment([LOOKUP]).split("\n");
    const [needed, optional] = LOOKUP.arguments.map((argument) =>
      lines.find((line) => line.includes(argument.name)),
    );
    expect(needed).toContain(LOOKUP.arguments[0]?.description);
    expect(needed).toContain(ToolArgumentType.Text);
    expect(optional).toContain(LOOKUP.arguments[1]?.description);
    expect(optional).toContain(ToolArgumentType.TrueOrFalse);
  });

  test("marks a needed argument apart from an optional one", () => {
    const [ticketNumber] = LOOKUP.arguments;
    const withTheArgument = (required: boolean) =>
      toolsSegment([{ ...LOOKUP, arguments: ticketNumber ? [{ ...ticketNumber, required }] : [] }]);
    expect(withTheArgument(true)).not.toBe(withTheArgument(false));
  });

  test("gives every tool on the list, in the list's order", () => {
    const second = { ...LOOKUP, name: "second_tool", description: "Another tool." };
    const text = toolsSegment([LOOKUP, second]);
    expect(text.indexOf(second.name)).toBeGreaterThan(text.indexOf(LOOKUP.name));
  });
});
