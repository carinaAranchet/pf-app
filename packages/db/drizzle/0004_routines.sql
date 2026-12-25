CREATE TYPE "public"."routine_block" AS ENUM('calentamiento', 'movilidad', 'principal', 'elongacion');--> statement-breakpoint
CREATE TABLE "routine_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "routine_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"block" "routine_block" DEFAULT 'principal' NOT NULL,
	"exercise_id" uuid NOT NULL,
	"sets" smallint NOT NULL,
	"reps_min" smallint,
	"reps_max" smallint,
	"duration_seconds" integer,
	"weight_kg" numeric(5, 2),
	"rest_seconds" smallint NOT NULL,
	"notes" text,
	CONSTRAINT "routine_items_reps_or_time" CHECK (("routine_items"."reps_min" is null) = ("routine_items"."reps_max" is null) and ("routine_items"."reps_min" is null) <> ("routine_items"."duration_seconds" is null))
);
--> statement-breakpoint
CREATE TABLE "routine_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"routine_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "routines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"current_version" integer DEFAULT 1 NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "routine_days" ADD CONSTRAINT "routine_days_version_id_routine_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."routine_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_items" ADD CONSTRAINT "routine_items_day_id_routine_days_id_fk" FOREIGN KEY ("day_id") REFERENCES "public"."routine_days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_items" ADD CONSTRAINT "routine_items_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_versions" ADD CONSTRAINT "routine_versions_routine_id_routines_id_fk" FOREIGN KEY ("routine_id") REFERENCES "public"."routines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routines" ADD CONSTRAINT "routines_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "routine_days_position_idx" ON "routine_days" USING btree ("version_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "routine_items_position_idx" ON "routine_items" USING btree ("day_id","position");--> statement-breakpoint
CREATE INDEX "routine_items_exercise_idx" ON "routine_items" USING btree ("exercise_id");--> statement-breakpoint
CREATE UNIQUE INDEX "routine_versions_number_idx" ON "routine_versions" USING btree ("routine_id","number");--> statement-breakpoint
CREATE INDEX "routines_user_idx" ON "routines" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "routines_one_active_idx" ON "routines" USING btree ("user_id") WHERE "routines"."is_active";