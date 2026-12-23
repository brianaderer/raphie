CREATE TYPE "public"."email_tone" AS ENUM('direct', 'warm');--> statement-breakpoint
CREATE TYPE "public"."run_status" AS ENUM('started', 'succeeded', 'failed');--> statement-breakpoint
CREATE TABLE "api_responses" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "api_responses_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"run_key" text NOT NULL,
	"step" text NOT NULL,
	"service" text NOT NULL,
	"request_key" text NOT NULL,
	"attempt" integer NOT NULL,
	"request" jsonb NOT NULL,
	"status" integer,
	"response" jsonb,
	"outcome" text NOT NULL,
	"duration_ms" integer NOT NULL,
	"sent_at" timestamp (3) with time zone NOT NULL,
	"answered_at" timestamp (3) with time zone NOT NULL,
	CONSTRAINT "api_responses_request_key_attempt" UNIQUE("request_key","attempt")
);
--> statement-breakpoint
CREATE TABLE "emails" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "emails_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"run_key" text NOT NULL,
	"sender_name" text NOT NULL,
	"recipient_name" text NOT NULL,
	"company_name" text NOT NULL,
	"tone" "email_tone" NOT NULL,
	"company_description" text NOT NULL,
	"hints" jsonb,
	"hints_used" boolean NOT NULL,
	"hints_confidence" double precision,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"word_count" integer NOT NULL,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pipeline_runs" (
	"run_key" text PRIMARY KEY NOT NULL,
	"status" "run_status" NOT NULL,
	"input" jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"failure" text
);
--> statement-breakpoint
ALTER TABLE "api_responses" ADD CONSTRAINT "api_responses_run_key_pipeline_runs_run_key_fk" FOREIGN KEY ("run_key") REFERENCES "public"."pipeline_runs"("run_key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emails" ADD CONSTRAINT "emails_run_key_pipeline_runs_run_key_fk" FOREIGN KEY ("run_key") REFERENCES "public"."pipeline_runs"("run_key") ON DELETE no action ON UPDATE no action;