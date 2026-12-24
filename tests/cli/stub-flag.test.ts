import { describe, expect, test } from "vitest";
import { UsageError } from "../../src/cli/command.ts";
import { checkedScenario, withoutStubFlag } from "../../src/cli/stub-flag.ts";
import { StubScenario } from "../../src/helper-stub/helper-stub.ts";

const COMMAND_NAMES = ["test-endpoint", "show-log"];

describe("taking the --helper-stub flag off the front of the command line", () => {
  test("with no flag, there is no scenario and the command line is untouched", () => {
    const parsed = withoutStubFlag(["test-endpoint", "--body", "{}"], COMMAND_NAMES);
    expect(parsed).toEqual({
      stubScenario: undefined,
      commandLine: ["test-endpoint", "--body", "{}"],
    });
  });

  test("a bare flag before a command means as-specified", () => {
    const parsed = withoutStubFlag(["--helper-stub", "test-endpoint"], COMMAND_NAMES);
    expect(parsed).toEqual({
      stubScenario: StubScenario.AsSpecified,
      commandLine: ["test-endpoint"],
    });
  });

  test("a bare flag with nothing after it means as-specified", () => {
    expect(withoutStubFlag(["--helper-stub"], COMMAND_NAMES).stubScenario).toBe(
      StubScenario.AsSpecified,
    );
  });

  test("the word after the flag is its scenario when it is not a command", () => {
    const parsed = withoutStubFlag(["--helper-stub", "low-confidence", "show-log"], COMMAND_NAMES);
    expect(parsed).toEqual({ stubScenario: "low-confidence", commandLine: ["show-log"] });
  });

  test("a scenario can be joined to the flag with an equals sign", () => {
    const parsed = withoutStubFlag(["--helper-stub=low-confidence", "show-log"], COMMAND_NAMES);
    expect(parsed).toEqual({ stubScenario: "low-confidence", commandLine: ["show-log"] });
  });
});

describe("checking a scenario's name", () => {
  test("a known name is returned as the scenario", () => {
    expect(checkedScenario("always-unavailable")).toBe(StubScenario.AlwaysUnavailable);
  });

  test("modelled, the helper mock, is a known name", () => {
    expect(checkedScenario("modelled")).toBe("modelled");
  });

  test("an unknown name is the person's to fix, and the message lists the scenarios", () => {
    expect(() => checkedScenario("sideways")).toThrow(UsageError);
    expect(() => checkedScenario("sideways")).toThrow(/--helper-stub.*always-unavailable/);
  });
});
