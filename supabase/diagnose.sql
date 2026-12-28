-- Consultas de diagnóstico (solo lectura) para ejecutar en Supabase SQL Editor.
-- No devuelve datos personales ni credenciales.

-- 1. ¿RLS activado en cada tabla?
select c.relname as tabla, c.relrowsecurity as rls_activo
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
  and c.relname in ('profiles','vehicles','maintenance_items','maintenance_records','notification_settings')
order by c.relname;

-- 2. ¿Permisos del rol authenticated?
select table_name,
       bool_or(privilege_type = 'SELECT') as select_ok,
       bool_or(privilege_type = 'INSERT') as insert_ok,
       bool_or(privilege_type = 'UPDATE') as update_ok,
       bool_or(privilege_type = 'DELETE') as delete_ok
from information_schema.role_table_grants
where grantee = 'authenticated'
  and table_schema = 'public'
  and table_name in ('profiles','vehicles','maintenance_items','maintenance_records','notification_settings')
group by table_name
order by table_name;

-- 3. ¿Políticas RLS creadas?
select tablename, policyname, cmd
from pg_policies
where schemaname = 'public'
  and tablename in ('profiles','vehicles','maintenance_items','maintenance_records','notification_settings')
order by tablename, policyname;

-- 4. ¿Trigger de creación de perfil instalado?
select tgname, tgrelid::regclass as tabla
from pg_trigger
where tgname = 'on_auth_user_created';

-- Resultado esperado: rls_activo = true en las 5 tablas, insert_ok = true en
-- vehicles/maintenance_items/maintenance_records, 18 políticas y el trigger activo.
