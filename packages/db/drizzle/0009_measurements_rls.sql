-- RLS: sin políticas, solo la API (rol de servidor) accede a los datos.
ALTER TABLE "public"."body_measurements" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Mantiene updated_at al día (la función se creó en 0001_auth_rls.sql).
CREATE TRIGGER "body_measurements_set_updated_at"
  BEFORE UPDATE ON "public"."body_measurements"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
