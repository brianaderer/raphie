import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { createTestDatabase, runQuery } from "../support/database.ts";
import {
  EMBEDDINGS_ANSWERING,
  HELPER_ANSWERING,
  INPUTS,
  modelWriting,
  PASSING_BODY,
} from "../support/email-graph.ts";
import { LocalServer } from "../support/local-server.ts";
import { OpenAiStandIn } from "../support/openai-stand-in.ts";
import { type CliResult, runCli } from "../support/run-cli.ts";
import { createScratchFolder, removeScratchFolder } from "../support/scratch-folder.ts";

// The brief's four questions, in its order and words (docs/challenge-brief.md, section 3).
const RECIPIENT = "Recipient's name: ";
const COMPANY = "Company name: ";
const DESCRIPTION = "A short description of the company: ";
const TONE = "Tone (direct or warm): ";
const ALL_FOUR_ANSWERS = [
  INPUTS.recipientName,
  INPUTS.companyName,
  INPUTS.companyDescription,
  INPUTS.tone,
];

let databaseUrl: string;
let logFolder: string;
let openAi: OpenAiStandIn;
let helper: LocalServer;

beforeAll(async () => {
  databaseUrl = await createTestDatabase();
});

beforeEach(async () => {
  logFolder = createScratchFolder("write-email-questions");
  openAi = await OpenAiStandIn.start({
    responses: [modelWriting(PASSING_BODY)],
    embeddings: [EMBEDDINGS_ANSWERING],
  });
  helper = await LocalServer.answering(HELPER_ANSWERING);
});

afterEach(async () => {
  await openAi.close();
  await helper.close();
  removeScratchFolder(logFolder);
});

function writeEmail(commandArguments: string[], typedLines: string[]): Promise<CliResult> {
  const environment = {
    LOG_DIRECTORY: logFolder,
    OPENAI_API_KEY: "test-key",
    OPENAI_BASE_URL: openAi.url,
    HELPER_URL: helper.url,
    DATABASE_URL: databaseUrl,
  };
  const typedInput = typedLines.map((line) => `${line}\n`).join("");
  return runCli(["write-email", ...commandArguments], { environment, typedInput });
}

async function inputsStoredFor(result: CliResult): Promise<unknown> {
  const runKey = /^Run: (\S+)$/m.exec(result.stderr)?.[1];
  const [run] = await runQuery(databaseUrl, "select input from pipeline_runs where run_key = $1", [
    runKey,
  ]);
  return run?.input;
}

function questionsAsked(stderr: string): string[] {
  return [RECIPIENT, COMPANY, DESCRIPTION, TONE].filter((question) => stderr.includes(question));
}

describe("write-email's questions", () => {
  test("with no options, asks the four questions in the brief's order and words, on standard error, and uses the answers", async () => {
    const result = await writeEmail([], ALL_FOUR_ANSWERS);
    expect(result.exitCode).toBe(0);
    const positions = [RECIPIENT, COMPANY, DESCRIPTION, TONE].map((q) => result.stderr.indexOf(q));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(result.stdout).not.toContain("name:");
    expect(await inputsStoredFor(result)).toEqual(INPUTS);
  });

  test("with some options, asks only the questions they did not answer", async () => {
    const options = ["--recipient", INPUTS.recipientName, "--tone", "direct"];
    const result = await writeEmail(options, [INPUTS.companyName, INPUTS.companyDescription]);
    expect(result.exitCode).toBe(0);
    expect(questionsAsked(result.stderr)).toEqual([COMPANY, DESCRIPTION]);
    expect(await inputsStoredFor(result)).toEqual(INPUTS);
  });

  test("an empty line and a line of only spaces are refused, and the question is asked again", async () => {
    const result = await writeEmail([], ["", "   ", ...ALL_FOUR_ANSWERS]);
    expect(result.exitCode).toBe(0);
    expect(result.stderr.split(RECIPIENT)).toHaveLength(4);
    expect(result.stderr.match(/^An answer is needed\.$/gm)).toHaveLength(2);
    expect(await inputsStoredFor(result)).toEqual(INPUTS);
  });

  test('a tone of "formal" is refused, naming direct and warm, and the next line is taken; "Warm" is warm', async () => {
    const answers = [INPUTS.recipientName, INPUTS.companyName, INPUTS.companyDescription];
    const result = await writeEmail([], [...answers, "formal", "Warm"]);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toMatch(/^The tone is "direct" or "warm"\.$/m);
    expect(result.stderr.split(TONE)).toHaveLength(3);
    expect(await inputsStoredFor(result)).toEqual({ ...INPUTS, tone: "warm" });
  });

  test("an answer is used trimmed of the spaces round it", async () => {
    const result = await writeEmail(
      [],
      ALL_FOUR_ANSWERS.map((answer) => `  ${answer}  `),
    );
    expect(await inputsStoredFor(result)).toEqual(INPUTS);
  });

  test("input ending after two answers names the third question, calls nothing, and exits 2", async () => {
    const result = await writeEmail([], ALL_FOUR_ANSWERS.slice(0, 2));
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toMatch(
      /^Input ended before "A short description of the company" was answered\.$/m,
    );
    expect(result.stderr).not.toMatch(/^Run: /m);
    expect(helper.received).toHaveLength(0);
    expect(openAi.responsesReceived()).toHaveLength(0);
  });

  test.each([
    [["--tone", "formal"], "--tone"],
    [["--recipient", ""], "--recipient"],
    [["--company", "   "], "--company"],
  ])(
    "%j is refused with exit 2, naming the option, before anything is asked",
    async (options, option) => {
      const result = await writeEmail(options, ALL_FOUR_ANSWERS);
      expect(result.exitCode).toBe(2);
      expect(result.stderr).toContain(option);
      expect(questionsAsked(result.stderr)).toEqual([]);
      expect(helper.received).toHaveLength(0);
    },
  );
});
