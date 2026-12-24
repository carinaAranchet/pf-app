CREATE TYPE "public"."body_zone" AS ENUM('cervical', 'dorsal', 'lumbar', 'hombro', 'codo', 'muneca', 'cadera', 'rodilla', 'tobillo', 'pie');--> statement-breakpoint
CREATE TYPE "public"."difficulty" AS ENUM('principiante', 'intermedio', 'avanzado');--> statement-breakpoint
CREATE TYPE "public"."equipment" AS ENUM('mancuernas', 'barra', 'kettlebell', 'banda', 'maquina', 'polea', 'barra_dominadas', 'banco', 'colchoneta', 'bicicleta_fija', 'soga');--> statement-breakpoint
CREATE TYPE "public"."modality" AS ENUM('fuerza', 'cardio', 'movilidad', 'estabilidad');--> statement-breakpoint
CREATE TYPE "public"."muscle_group" AS ENUM('pecho', 'espalda', 'hombros', 'biceps', 'triceps', 'core', 'gluteos', 'cuadriceps', 'isquiotibiales', 'pantorrillas', 'cuerpo_completo');--> statement-breakpoint
CREATE TYPE "public"."restriction_severity" AS ENUM('leve', 'moderada', 'estricta');--> statement-breakpoint
CREATE TYPE "public"."restriction_source" AS ENUM('profesional', 'autodeclarada');--> statement-breakpoint
CREATE TYPE "public"."restriction_type" AS ENUM('evitar_carga_axial', 'evitar_impacto', 'evitar_flexion', 'evitar_extension', 'evitar_rotacion', 'evitar_por_encima_cabeza', 'rango_limitado', 'evitar_carga');--> statement-breakpoint
CREATE TYPE "public"."training_goal" AS ENUM('salud_general', 'ganar_fuerza', 'ganar_musculo', 'perder_grasa', 'mejorar_resistencia', 'mejorar_movilidad', 'rendimiento_deportivo');--> statement-breakpoint
CREATE TABLE "exercise_alternatives" (
	"exercise_id" uuid NOT NULL,
	"alternative_id" uuid NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "exercise_alternatives_exercise_id_alternative_id_pk" PRIMARY KEY("exercise_id","alternative_id")
);
--> statement-breakpoint
CREATE TABLE "exercise_contraindications" (
	"exercise_id" uuid NOT NULL,
	"body_zone" "body_zone" NOT NULL,
	"type" "restriction_type" NOT NULL,
	CONSTRAINT "exercise_contraindications_exercise_id_body_zone_type_pk" PRIMARY KEY("exercise_id","body_zone","type")
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"primary_muscle" "muscle_group" NOT NULL,
	"secondary_muscles" "muscle_group"[] DEFAULT '{}' NOT NULL,
	"equipment" "equipment"[] DEFAULT '{}' NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"modality" "modality" NOT NULL,
	"instructions" text[] DEFAULT '{}' NOT NULL,
	"common_mistakes" text[] DEFAULT '{}' NOT NULL,
	"precautions" text[] DEFAULT '{}' NOT NULL,
	"media_key" text,
	"media_credit" text,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_equipment" (
	"user_id" uuid NOT NULL,
	"equipment" "equipment" NOT NULL,
	CONSTRAINT "user_equipment_user_id_equipment_pk" PRIMARY KEY("user_id","equipment")
);
--> statement-breakpoint
CREATE TABLE "user_favorite_exercises" (
	"user_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_favorite_exercises_user_id_exercise_id_pk" PRIMARY KEY("user_id","exercise_id")
);
--> statement-breakpoint
CREATE TABLE "user_restrictions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"body_zone" "body_zone" NOT NULL,
	"type" "restriction_type" NOT NULL,
	"severity" "restriction_severity" DEFAULT 'moderada' NOT NULL,
	"source" "restriction_source" DEFAULT 'autodeclarada' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "training_goal" "training_goal";--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "days_per_week" smallint;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "session_minutes" smallint;--> statement-breakpoint
ALTER TABLE "exercise_alternatives" ADD CONSTRAINT "exercise_alternatives_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_alternatives" ADD CONSTRAINT "exercise_alternatives_alternative_id_exercises_id_fk" FOREIGN KEY ("alternative_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_contraindications" ADD CONSTRAINT "exercise_contraindications_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_equipment" ADD CONSTRAINT "user_equipment_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_favorite_exercises" ADD CONSTRAINT "user_favorite_exercises_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_favorite_exercises" ADD CONSTRAINT "user_favorite_exercises_exercise_id_exercises_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercises"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_restrictions" ADD CONSTRAINT "user_restrictions_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exercises_slug_idx" ON "exercises" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "user_restrictions_user_idx" ON "user_restrictions" USING btree ("user_id");