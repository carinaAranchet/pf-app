-- RLS en todas las tablas nuevas: sin políticas, solo la API (rol de servidor) accede a los datos.
ALTER TABLE "public"."user_equipment" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."user_restrictions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."exercises" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."exercise_contraindications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."exercise_alternatives" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."user_favorite_exercises" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Mantiene updated_at al día (la función se creó en 0001_auth_rls.sql).
CREATE TRIGGER "user_restrictions_set_updated_at"
  BEFORE UPDATE ON "public"."user_restrictions"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "exercises_set_updated_at"
  BEFORE UPDATE ON "public"."exercises"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
--> statement-breakpoint

-- Un ejercicio no puede ser alternativa de sí mismo.
ALTER TABLE "public"."exercise_alternatives"
  ADD CONSTRAINT "exercise_alternatives_not_self" CHECK ("exercise_id" <> "alternative_id");
