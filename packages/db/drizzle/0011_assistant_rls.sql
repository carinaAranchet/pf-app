-- RLS: sin políticas, solo la API (rol de servidor) accede a los datos.
ALTER TABLE "public"."ai_conversations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."ai_messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."ai_pending_actions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."ai_usage_daily" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Mantiene updated_at al día (la función se creó en 0001_auth_rls.sql).
CREATE TRIGGER "ai_conversations_set_updated_at"
  BEFORE UPDATE ON "public"."ai_conversations"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "ai_pending_actions_set_updated_at"
  BEFORE UPDATE ON "public"."ai_pending_actions"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
