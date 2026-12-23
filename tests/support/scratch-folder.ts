import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Creates an empty folder under the system's temporary folder, named for what it is used for. */
export function createScratchFolder(purpose: string): string {
  return mkdtempSync(join(tmpdir(), `raphie-${purpose}-`));
}

export function removeScratchFolder(folder: string): void {
  rmSync(folder, { recursive: true });
}
