-- Vincula profiles con Supabase Auth y bloquea el acceso directo desde el cliente.

-- 1. Al borrar un usuario de Supabase Auth se borra su perfil (RN-010: eliminar datos personales).
ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_auth_users_fk"
  FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
--> statement-breakpoint

-- 2. RLS activado y sin políticas: los roles anon/authenticated (clave pública de Supabase)
--    no pueden leer ni escribir. Solo la API, que se conecta como rol de servidor, accede a los datos.
--    REGLA: toda tabla nueva en "public" debe activar RLS en su migración.
ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

-- 3. Crea el perfil automáticamente cuando alguien se registra.
CREATE OR REPLACE FUNCTION "public"."handle_new_user"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id) VALUES (NEW.id) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
--> statement-breakpoint

REVOKE EXECUTE ON FUNCTION "public"."handle_new_user"() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint

CREATE TRIGGER "on_auth_user_created"
  AFTER INSERT ON "auth"."users"
  FOR EACH ROW EXECUTE FUNCTION "public"."handle_new_user"();
--> statement-breakpoint

-- 4. Mantiene updated_at al día.
CREATE OR REPLACE FUNCTION "public"."set_updated_at"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint

CREATE TRIGGER "profiles_set_updated_at"
  BEFORE UPDATE ON "public"."profiles"
  FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();
