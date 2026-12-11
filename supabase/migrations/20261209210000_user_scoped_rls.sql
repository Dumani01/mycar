-- Per-user RLS for the private application schema. The API sets these values
-- transaction-locally only after authentication; public marketplace reads get
-- a separate, narrow context. Never use these helpers from the Data API.
CREATE SCHEMA IF NOT EXISTS mycar_security;
REVOKE ALL ON SCHEMA mycar_security FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA mycar_security TO mycar_backend;

CREATE OR REPLACE FUNCTION mycar_security.user_id() RETURNS text
LANGUAGE sql STABLE PARALLEL SAFE SET search_path=pg_catalog
AS $$ SELECT NULLIF(current_setting('mycar.user_id',true),'') $$;
CREATE OR REPLACE FUNCTION mycar_security.has_role(role_name text) RETURNS boolean
LANGUAGE sql STABLE PARALLEL SAFE SET search_path=pg_catalog
AS $$ SELECT role_name=ANY(string_to_array(COALESCE(current_setting('mycar.roles',true),''),',')) $$;
CREATE OR REPLACE FUNCTION mycar_security.has_scope(scope_name text) RETURNS boolean
LANGUAGE sql STABLE PARALLEL SAFE SET search_path=pg_catalog
AS $$ SELECT COALESCE(current_setting('mycar.scope',true),'')=scope_name $$;
CREATE OR REPLACE FUNCTION mycar_security.is_staff() RETURNS boolean
LANGUAGE sql STABLE PARALLEL SAFE SET search_path=pg_catalog
AS $$ SELECT mycar_security.has_role('administrador') OR mycar_security.has_role('mecanico') $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA mycar_security FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA mycar_security TO mycar_backend;

-- Remove the scaffold policy that allowed every row to the API role.
DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT tablename FROM pg_policies WHERE schemaname='mycar' AND policyname='backend_access'
  LOOP EXECUTE format('DROP POLICY backend_access ON mycar.%I',t); END LOOP;
END $$;

-- Shared role-wide tables: public read, workshop-only writes.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['currencies','policy_versions','roles','service_catalog','service_prices'] LOOP
    EXECUTE format('CREATE POLICY scoped_read ON mycar.%I FOR SELECT TO mycar_backend USING (true)',t);
    EXECUTE format('CREATE POLICY scoped_write ON mycar.%I FOR ALL TO mycar_backend USING (mycar_security.is_staff()) WITH CHECK (mycar_security.is_staff())',t);
  END LOOP;
END $$;

CREATE POLICY scoped_rows ON mycar.users FOR ALL TO mycar_backend
USING (id=mycar_security.user_id() OR mycar_security.is_staff()
  OR (mycar_security.has_scope('login') OR mycar_security.has_scope('recovery_email') OR mycar_security.has_scope('bootstrap_admin')) AND email=current_setting('mycar.lookup_email',true)
  OR mycar_security.has_scope('marketplace_public') AND EXISTS (SELECT 1 FROM mycar.marketplace_listings l WHERE l.seller_id=users.id AND l.status='published'))
WITH CHECK (id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.user_roles FOR ALL TO mycar_backend
USING (user_id=mycar_security.user_id() OR mycar_security.is_staff()
  OR (mycar_security.has_scope('login') OR mycar_security.has_scope('recovery_email') OR mycar_security.has_scope('bootstrap_admin')) AND EXISTS (SELECT 1 FROM mycar.users u WHERE u.id=user_roles.user_id AND u.email=current_setting('mycar.lookup_email',true)))
WITH CHECK (mycar_security.is_staff() OR user_id=mycar_security.user_id() AND (mycar_security.has_scope('register') AND role_code='propietario' OR mycar_security.has_scope('bootstrap_admin') AND role_code='administrador'));
CREATE POLICY scoped_rows ON mycar.auth_sessions FOR ALL TO mycar_backend
USING (user_id=mycar_security.user_id() OR mycar_security.is_staff())
WITH CHECK (user_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.password_reset_tokens FOR ALL TO mycar_backend
USING (user_id=mycar_security.user_id() OR mycar_security.is_staff()
  OR mycar_security.has_scope('recovery_email') AND EXISTS (SELECT 1 FROM mycar.users u WHERE u.id=password_reset_tokens.user_id AND u.email=current_setting('mycar.lookup_email',true))
  OR mycar_security.has_scope('recovery_token') AND token_hash=current_setting('mycar.lookup_hash',true))
WITH CHECK (user_id=mycar_security.user_id() OR mycar_security.is_staff());

CREATE POLICY scoped_rows ON mycar.vehicles FOR ALL TO mycar_backend
USING (owner_id=mycar_security.user_id() OR mycar_security.is_staff())
WITH CHECK (owner_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.service_requests FOR ALL TO mycar_backend
USING (requester_id=mycar_security.user_id() OR mycar_security.is_staff())
WITH CHECK (requester_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY appointment_booking_read ON mycar.appointments FOR SELECT TO mycar_backend
USING (mycar_security.has_scope('booking') OR mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.service_requests r WHERE r.id=appointments.request_id AND r.requester_id=mycar_security.user_id()));
CREATE POLICY appointment_owned_write ON mycar.appointments FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.service_requests r WHERE r.id=appointments.request_id AND r.requester_id=mycar_security.user_id()))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.service_requests r WHERE r.id=appointments.request_id AND r.requester_id=mycar_security.user_id()));
CREATE POLICY scoped_rows ON mycar.appointment_changes FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.service_requests r WHERE r.id=appointment_changes.request_id AND r.requester_id=mycar_security.user_id()))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.service_requests r WHERE r.id=appointment_changes.request_id AND r.requester_id=mycar_security.user_id()));
CREATE POLICY scoped_rows ON mycar.estimates FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.service_requests r WHERE r.id=estimates.request_id AND r.requester_id=mycar_security.user_id()))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.service_requests r WHERE r.id=estimates.request_id AND r.requester_id=mycar_security.user_id()));
CREATE POLICY scoped_rows ON mycar.estimate_lines FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.estimates e JOIN mycar.service_requests r ON r.id=e.request_id WHERE e.id=estimate_lines.estimate_id AND r.requester_id=mycar_security.user_id()))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.estimates e JOIN mycar.service_requests r ON r.id=e.request_id WHERE e.id=estimate_lines.estimate_id AND r.requester_id=mycar_security.user_id()));
CREATE POLICY scoped_rows ON mycar.work_orders FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.estimates e JOIN mycar.service_requests r ON r.id=e.request_id WHERE e.id=work_orders.approved_estimate_id AND r.requester_id=mycar_security.user_id()))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.estimates e JOIN mycar.service_requests r ON r.id=e.request_id WHERE e.id=work_orders.approved_estimate_id AND r.requester_id=mycar_security.user_id()));
CREATE POLICY scoped_rows ON mycar.work_order_checks FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.work_orders w WHERE w.id=work_order_checks.work_order_id))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.work_orders w WHERE w.id=work_order_checks.work_order_id));
CREATE POLICY scoped_rows ON mycar.work_order_supplements FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.work_orders w WHERE w.id=work_order_supplements.work_order_id))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.work_orders w WHERE w.id=work_order_supplements.work_order_id));
CREATE POLICY scoped_rows ON mycar.maintenance_records FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.work_orders w WHERE w.id=maintenance_records.work_order_id))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.work_orders w WHERE w.id=maintenance_records.work_order_id));
CREATE POLICY scoped_rows ON mycar.supplement_lines FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.work_order_supplements s WHERE s.id=supplement_lines.supplement_id))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.work_order_supplements s WHERE s.id=supplement_lines.supplement_id));

-- Children inherit their owner through the work order or listing, with parent
-- policies still applied to the correlated lookup.
CREATE POLICY scoped_rows ON mycar.mileage_readings FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.vehicles v WHERE v.id=mileage_readings.vehicle_id AND v.owner_id=mycar_security.user_id()))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.vehicles v WHERE v.id=mileage_readings.vehicle_id AND v.owner_id=mycar_security.user_id()));
CREATE POLICY scoped_rows ON mycar.marketplace_listings FOR ALL TO mycar_backend
USING (seller_id=mycar_security.user_id() OR mycar_security.is_staff() OR mycar_security.has_scope('marketplace_public') AND status='published')
WITH CHECK (seller_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.marketplace_photos FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.marketplace_listings l WHERE l.id=marketplace_photos.listing_id AND (l.seller_id=mycar_security.user_id() OR mycar_security.has_scope('marketplace_public') AND l.status='published')))
WITH CHECK (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.marketplace_listings l WHERE l.id=marketplace_photos.listing_id AND l.seller_id=mycar_security.user_id()));
CREATE POLICY scoped_rows ON mycar.ai_executions FOR ALL TO mycar_backend
USING (user_id=mycar_security.user_id() OR mycar_security.is_staff()) WITH CHECK (user_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.rag_retrievals FOR ALL TO mycar_backend
USING (user_id=mycar_security.user_id() OR mycar_security.is_staff()) WITH CHECK (user_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.notifications FOR ALL TO mycar_backend
USING (recipient_id=mycar_security.user_id() OR mycar_security.is_staff()) WITH CHECK (recipient_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.bug_reports FOR ALL TO mycar_backend
USING (reporter_id=mycar_security.user_id() OR mycar_security.is_staff()) WITH CHECK (reporter_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.consents FOR ALL TO mycar_backend
USING (user_id=mycar_security.user_id() OR mycar_security.is_staff()) WITH CHECK (user_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.privacy_requests FOR ALL TO mycar_backend
USING (user_id=mycar_security.user_id() OR mycar_security.is_staff()) WITH CHECK (user_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.integration_logs FOR ALL TO mycar_backend
USING (user_id=mycar_security.user_id() OR mycar_security.is_staff()) WITH CHECK (user_id=mycar_security.user_id() OR mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.audit_events FOR ALL TO mycar_backend
USING (actor_id=mycar_security.user_id() OR mycar_security.is_staff()) WITH CHECK (actor_id=mycar_security.user_id() OR mycar_security.is_staff());

-- CRM and automation belong to the workshop. RAG content is shared only after
-- administrator review; drafts and execution tasks remain staff-only.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['crm_activities','crm_contacts','workflow_executions'] LOOP
    EXECUTE format('CREATE POLICY scoped_rows ON mycar.%I FOR ALL TO mycar_backend USING (mycar_security.is_staff()) WITH CHECK (mycar_security.is_staff())',t);
  END LOOP;
END $$;
CREATE POLICY scoped_rows ON mycar.rag_documents FOR ALL TO mycar_backend
USING (status='approved' OR mycar_security.is_staff()) WITH CHECK (mycar_security.is_staff());
CREATE POLICY scoped_rows ON mycar.rag_chunks FOR ALL TO mycar_backend
USING (mycar_security.is_staff() OR EXISTS (SELECT 1 FROM mycar.rag_documents d WHERE d.id=rag_chunks.document_id AND d.status='approved'))
WITH CHECK (mycar_security.is_staff());

DO $$ DECLARE t text; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='mycar' LOOP
    EXECUTE format('ALTER TABLE mycar.%I FORCE ROW LEVEL SECURITY',t);
  END LOOP;
END $$;
