-- RLS: sin políticas, solo la API (rol de servidor) accede a los datos.
ALTER TABLE "public"."goals" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."goal_entries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."meals" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."water_logs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."reminders" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."reminder_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "public"."push_subscriptions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- Mantiene updated_at al día (la función se creó en 0001_auth_rls.sql).
CREATE TRIGGER "goals_set_updated_at"
  BEFORE UPDATE ON "public"."goals"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "meals_set_updated_at"
  BEFORE UPDATE ON "public"."meals"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "reminders_set_updated_at"
  BEFORE UPDATE ON "public"."reminders"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
--> statement-breakpoint
CREATE TRIGGER "reminder_settings_set_updated_at"
  BEFORE UPDATE ON "public"."reminder_settings"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
