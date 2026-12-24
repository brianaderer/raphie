ALTER TABLE "pipeline_runs" ADD COLUMN "graph" text DEFAULT 'hello' NOT NULL;--> statement-breakpoint
-- Written by hand after drizzle-kit: the released write-email recorded email runs before this column, with the email's four inputs as their input.
UPDATE "pipeline_runs" SET "graph" = 'email' WHERE "input" ? 'companyName';