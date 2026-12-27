import type { Db } from '@pf/db'
import { sql } from 'drizzle-orm'

/**
 * Todos los datos de la persona, armados por Postgres: el Worker solo reenvía el texto. No incluye
 * las claves de los dispositivos para avisos push, que son técnicas. Al agregar una tabla con datos
 * de usuario hay que sumarla acá (lo controla test/account.test.ts).
 */
export const exportQuery = (userId: string) => sql`
  select jsonb_build_object(
    'perfil', (select to_jsonb(p) from profiles p where p.id = ${userId}),
    'equipamiento', (
      select jsonb_agg(q.equipment) from user_equipment q where q.user_id = ${userId}
    ),
    'restricciones', (
      select jsonb_agg(to_jsonb(r) - 'user_id' order by r.created_at)
      from user_restrictions r where r.user_id = ${userId}
    ),
    'ejercicios_favoritos', (
      select jsonb_agg(e.name order by e.name)
      from user_favorite_exercises f join exercises e on e.id = f.exercise_id
      where f.user_id = ${userId}
    ),
    'medidas', (
      select jsonb_agg(to_jsonb(m) - 'user_id' order by m.date)
      from body_measurements m where m.user_id = ${userId}
    ),
    'rutinas', (
      select jsonb_agg(to_jsonb(r) - 'user_id' || jsonb_build_object('versiones', (
        select jsonb_agg(to_jsonb(v) || jsonb_build_object('dias', (
          select jsonb_agg(to_jsonb(d) || jsonb_build_object('ejercicios', (
            select jsonb_agg(to_jsonb(i) || jsonb_build_object('ejercicio', e.name) order by i.position)
            from routine_items i join exercises e on e.id = i.exercise_id where i.day_id = d.id
          )) order by d.position)
          from routine_days d where d.version_id = v.id
        )) order by v.number)
        from routine_versions v where v.routine_id = r.id
      )) order by r.created_at)
      from routines r where r.user_id = ${userId}
    ),
    'entrenamientos', (
      select jsonb_agg(to_jsonb(s) - 'user_id' || jsonb_build_object('ejercicios', (
        select jsonb_agg(to_jsonb(x) || jsonb_build_object('ejercicio', e.name, 'series', (
          select jsonb_agg(to_jsonb(t) order by t.position)
          from session_sets t where t.session_exercise_id = x.id
        )) order by x.position)
        from session_exercises x join exercises e on e.id = x.exercise_id where x.session_id = s.id
      )) order by s.started_at)
      from workout_sessions s where s.user_id = ${userId}
    ),
    'objetivos', (
      select jsonb_agg(to_jsonb(g) - 'user_id' || jsonb_build_object('avances', (
        select jsonb_agg(to_jsonb(n) - 'goal_id' order by n.date)
        from goal_entries n where n.goal_id = g.id
      )) order by g.created_at)
      from goals g where g.user_id = ${userId}
    ),
    'comidas', (
      select jsonb_agg(to_jsonb(c) - 'user_id' order by c.date)
      from meals c where c.user_id = ${userId}
    ),
    'agua', (
      select jsonb_agg(to_jsonb(w) - 'user_id' order by w.date)
      from water_logs w where w.user_id = ${userId}
    ),
    'recordatorios', (
      select jsonb_agg(to_jsonb(r) - 'user_id') from reminders r where r.user_id = ${userId}
    ),
    'configuracion_de_avisos', (
      select to_jsonb(c) - 'user_id' from reminder_settings c where c.user_id = ${userId}
    ),
    'notificaciones', (
      select jsonb_agg(to_jsonb(n) - 'user_id' order by n.created_at)
      from notifications n where n.user_id = ${userId}
    ),
    'conversaciones', (
      select jsonb_agg(to_jsonb(c) - 'user_id' || jsonb_build_object('mensajes', (
        select jsonb_agg(to_jsonb(m) || jsonb_build_object('propuestas', (
          select jsonb_agg(to_jsonb(a) - 'user_id') from ai_pending_actions a where a.message_id = m.id
        )) order by m.position)
        from ai_messages m where m.conversation_id = c.id
      )) order by c.created_at)
      from ai_conversations c where c.user_id = ${userId}
    ),
    'uso_del_asistente', (
      select jsonb_agg(to_jsonb(u) - 'user_id') from ai_usage_daily u where u.user_id = ${userId}
    )
  )::text as data`

export async function exportData(db: Db, userId: string): Promise<string> {
  const rows = await db.execute<{ data: string }>(exportQuery(userId))
  return rows[0]!.data
}

/** Borra el usuario de Supabase Auth; el perfil y todo lo demás se borran en cascada. */
export async function deleteUser(db: Db, userId: string) {
  await db.execute(sql`delete from auth.users where id = ${userId}`)
}
