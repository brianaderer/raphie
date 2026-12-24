import { Database } from "../../src/database/database.ts";

/**
 * Connects to the database at the address it is given, says so, and never closes it: the mistake
 * a command would make. Run by tests/database/database.test.ts as its own process.
 */

const [url = ""] = process.argv.slice(2);

await Database.connect(url, (error) => {
  throw error;
});
console.log("connected");
