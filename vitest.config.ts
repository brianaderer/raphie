import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // The end-to-end runs have their own configuration, vitest.e2e.config.ts
    // (plans/16-end-to-end-tests.md); the end-to-end module's own tests stay here.
    exclude: [...configDefaults.exclude, "tests/**/*.e2e.test.ts"],
    globalSetup: ["tests/support/database-cluster.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      reporter: ["text-summary", "html"],
    },
  },
});
