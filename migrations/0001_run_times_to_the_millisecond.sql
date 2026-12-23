ALTER TABLE "pipeline_runs" ALTER COLUMN "started_at" SET DATA TYPE timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "pipeline_runs" ALTER COLUMN "started_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "pipeline_runs" ALTER COLUMN "finished_at" SET DATA TYPE timestamp (3) with time zone;