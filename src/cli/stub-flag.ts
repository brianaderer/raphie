import { StubScenario } from "../helper-stub/helper-stub.ts";
import { UsageError } from "./command.ts";

/** The flag that has a stand-in on this machine answer for the helper (plans/06-helper-stub.md). */
export const STUB_FLAG = "--helper-stub";
/** The scenario in which the helper mock answers, asking a model (plans/14-helper-mock.md). */
export const MODELLED_SCENARIO = "modelled";
/** Every scenario the flag can name: the stub's own, and the mock's. */
export type StandInScenario = StubScenario | typeof MODELLED_SCENARIO;
export const SCENARIOS: readonly string[] = [...Object.values(StubScenario), MODELLED_SCENARIO];

export interface ProgramArguments {
  /** The scenario asked for with the flag, when the flag was given. */
  stubScenario: string | undefined;
  commandLine: string[];
}

/** Takes `--helper-stub`, `--helper-stub <scenario>` or `--helper-stub=<scenario>` off the front. */
export function withoutStubFlag(
  programArguments: string[],
  commandNames: readonly string[],
): ProgramArguments {
  const [first = ""] = programArguments;
  if (first.startsWith(`${STUB_FLAG}=`)) return scenarioAfterEquals(programArguments);
  if (first === STUB_FLAG) return scenarioInNextWord(programArguments, commandNames);
  return { stubScenario: undefined, commandLine: programArguments };
}

function scenarioAfterEquals([flag = "", ...commandLine]: string[]): ProgramArguments {
  return { stubScenario: flag.slice(STUB_FLAG.length + 1), commandLine };
}

// A word after the flag is its scenario unless it is a command's name.
function scenarioInNextWord(
  [, next, ...rest]: string[],
  commandNames: readonly string[],
): ProgramArguments {
  if (next === undefined) return { stubScenario: StubScenario.AsSpecified, commandLine: [] };
  if (commandNames.includes(next))
    return { stubScenario: StubScenario.AsSpecified, commandLine: [next, ...rest] };
  return { stubScenario: next, commandLine: rest };
}

export function checkedScenario(scenario: string): StandInScenario {
  if (!SCENARIOS.includes(scenario)) {
    throw new UsageError(
      `${STUB_FLAG}: "${scenario}" is not a scenario. The scenarios: ${SCENARIOS.join(", ")}.`,
    );
  }
  return scenario as StandInScenario;
}
