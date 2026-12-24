import { runQuery } from "../../support/database.ts";
import type { CliResult } from "../../support/run-cli.ts";

/** The run's key, as the program prints it on standard error (plans/02-command-line.md). */
export function runKeyPrinted(result: CliResult): string {
  const runKey = /^Run: (\S+)$/m.exec(result.stderr)?.[1];
  if (runKey === undefined) throw new Error(`No run key was printed:\n${result.stderr}`);
  return runKey;
}

/**
 * What the database holds of one run, read straight from Postgres, without the columns that
 * differ on every run (keys, row ids, times and durations), so two runs on the same recording
 * can be compared: the run, its email, and each attempt on an outside service.
 */
export async function storedRunOf(databaseUrl: string, runKey: string): Promise<unknown> {
  const [run] = await runQuery(
    databaseUrl,
    "select status, input, failure from pipeline_runs where run_key = $1",
    [runKey],
  );
  const emails = await runQuery(
    databaseUrl,
    `select sender_name, recipient_name, company_name, company_description, hints, hints_used,
       hints_confidence, body, word_count, provider, model
     from emails where run_key = $1 order by id`,
    [runKey],
  );
  const attempts = await runQuery(
    databaseUrl,
    "select step, service, attempt, status, outcome from api_responses where run_key = $1 order by id",
    [runKey],
  );
  return { run, emails, attempts };
}
