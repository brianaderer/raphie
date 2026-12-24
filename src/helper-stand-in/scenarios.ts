import { StubScenario } from "../helper-stub/helper-stub.ts";

/** The scenario in which the helper mock answers, asking a model (plans/14-helper-mock.md). */
export const MODELLED_SCENARIO = "modelled";
/** Every scenario the stand-in can play: the stub's own, and the mock's. */
export type StandInScenario = StubScenario | typeof MODELLED_SCENARIO;
export const SCENARIOS: readonly string[] = [...Object.values(StubScenario), MODELLED_SCENARIO];
