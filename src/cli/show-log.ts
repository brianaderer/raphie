import { existsSync, readFileSync } from "node:fs";
import { todaysLogFile } from "../logger/logger.ts";
import { renderLogLine } from "../logger/render.ts";
import { type Command, EXIT_FAILED, EXIT_OK, parsedArguments } from "./command.ts";

export const showLog: Command = {
  name: "show-log",
  usage: "show-log [file]",
  summary: "Print a log file in readable form. Today's, unless a file is named.",
  async run(commandArguments, context) {
    const [namedFile] = parsedArguments(commandArguments, {}).positionals;
    const file = namedFile ?? todaysLogFile(context.settings.log);
    if (!existsSync(file)) {
      console.error(`There is no log at ${file}`);
      return EXIT_FAILED;
    }
    for (const line of linesOf(file)) console.log(renderLogLine(line));
    return EXIT_OK;
  },
};

function linesOf(file: string): string[] {
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line !== "");
}
