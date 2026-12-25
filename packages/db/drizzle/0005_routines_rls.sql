-- RLS en todas las tablas nuevas: sin políticas, solo la API (rol de servidor) accede a los datos.
ALTER TABLE "public"."routines" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."routine_versions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."routine_days" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."routine_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Mantiene updated_at al día (la función se creó en 0001_auth_rls.sql).
CREATE TRIGGER "routines_set_updated_at"
  BEFORE UPDATE ON "public"."routines"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
