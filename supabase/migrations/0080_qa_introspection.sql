-- 0080: read-only helpers for the break-it QA script (playwright/qa-attack.script.js).
-- Service role only: they list table columns and the functions signed-in users can call.

create or replace function public.qa_table_columns()
returns table (table_name text, column_name text)
language sql stable security definer set search_path = public as $$
  select c.table_name::text, c.column_name::text
  from information_schema.columns c
  join information_schema.tables t on t.table_name = c.table_name and t.table_schema = c.table_schema
  where c.table_schema = 'public' and t.table_type = 'BASE TABLE';
$$;

create or replace function public.qa_authenticated_functions()
returns table (name text, args jsonb)
language sql stable security definer set search_path = public, pg_catalog as $$
  select p.proname::text,
         coalesce((select jsonb_agg(jsonb_build_object('name', a.n, 'type', format_type(a.t, null)) order by a.i)
                   from unnest(p.proargnames[1:p.pronargs], p.proargtypes::oid[]) with ordinality as a(n, t, i)), '[]'::jsonb)
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f'
    and has_function_privilege('authenticated', p.oid, 'execute')
    and p.prorettype <> 'trigger'::regtype
    and p.proname not like 'qa\_%';
$$;

revoke execute on function public.qa_table_columns() from public, anon, authenticated;
revoke execute on function public.qa_authenticated_functions() from public, anon, authenticated;
grant execute on function public.qa_table_columns() to service_role;
grant execute on function public.qa_authenticated_functions() to service_role;
