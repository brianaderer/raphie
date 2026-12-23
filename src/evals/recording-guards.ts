import type { GuardsEventListener } from "../events/events.ts";
import { type DraftToCheck, Guards, type GuardsReport } from "../guards/guards.ts";

/**
 * The guards, keeping every report they give, so the suite can show each draft's verdicts,
 * condition by condition, whatever way the run ended. They check exactly as the guards do.
 */
export class RecordingGuards extends Guards {
  private readonly kept: GuardsReport[] = [];

  /** The reports of the drafts checked so far, oldest first. */
  get reports(): readonly GuardsReport[] {
    return this.kept;
  }

  override async check(draft: DraftToCheck, onEvent: GuardsEventListener): Promise<GuardsReport> {
    const report = await super.check(draft, onEvent);
    this.kept.push(report);
    return report;
  }
}
