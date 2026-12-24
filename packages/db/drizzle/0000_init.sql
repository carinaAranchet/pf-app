CREATE TYPE "public"."activity_level" AS ENUM('sedentario', 'ligero', 'moderado', 'alto');--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"display_name" text,
	"birth_year" integer,
	"height_cm" numeric(5, 1),
	"weight_kg" numeric(5, 1),
	"activity_level" "activity_level",
	"health_data_consent_at" timestamp with time zone,
	"onboarding_completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
