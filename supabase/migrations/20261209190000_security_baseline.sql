-- Restrict advisory function invocation while retaining its automatic DDL trigger.
-- The trigger is managed by Supabase and fires as part of CREATE TABLE events.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

-- Audit records are append-only for the runtime application role.
REVOKE UPDATE, DELETE ON TABLE mycar.audit_events FROM mycar_backend;

