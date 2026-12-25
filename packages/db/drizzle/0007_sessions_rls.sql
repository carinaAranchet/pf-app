-- RLS en todas las tablas nuevas: sin políticas, solo la API (rol de servidor) accede a los datos.
ALTER TABLE "public"."workout_sessions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."session_exercises" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."session_sets" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Mantiene updated_at al día (la función se creó en 0001_auth_rls.sql).
CREATE TRIGGER "workout_sessions_set_updated_at"
  BEFORE UPDATE ON "public"."workout_sessions"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
