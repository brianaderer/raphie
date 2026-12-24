import { defineConfig } from "vitest/config";

// The end-to-end runs only (plans/16-end-to-end-tests.md). Each starts the program as a process
// against the tests' Postgres, so they get its set-up and a longer time limit than unit tests:
// on the hot and record paths a real model answers.
export default defineConfig({
  test: {
    include: ["tests/e2e/**/*.e2e.test.ts"],
    exclude: [],
    globalSetup: ["tests/support/database-cluster.ts"],
    testTimeout: 120_000,
  },
});
