-- MyCar: PostgreSQL baseline generated from MySQL 001–012.
-- Private schema: Express remains responsible for authorization. No Data API grants.
-- Historical DATETIME values retain their literal representation; no six-hour shift.
-- Case/accent-insensitive MySQL comparisons require separate application validation.
CREATE SCHEMA mycar;
REVOKE ALL ON SCHEMA mycar FROM PUBLIC;
SET search_path TO mycar, pg_catalog;
CREATE FUNCTION mycar.touch_updated_at() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog AS $$ BEGIN NEW.updated_at = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION mycar.touch_updated_at() FROM PUBLIC;

CREATE TABLE mycar."ai_executions" (
  "id" varchar(36) NOT NULL,
  "agent_code" varchar(5) NOT NULL,
  "user_id" varchar(36) NOT NULL,
  "provider" varchar(40),
  "model_name" varchar(100),
  "status" varchar(20) NOT NULL,
  "error_code" varchar(80),
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "finished_at" timestamp(3) without time zone,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_ai_status" CHECK (("status" in ('started','completed','failed')))
);

ALTER TABLE mycar."ai_executions" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."appointment_changes" (
  "id" varchar(36) NOT NULL,
  "request_id" varchar(36) NOT NULL,
  "base_appointment_id" varchar(36) NOT NULL,
  "requested_by" varchar(36) NOT NULL,
  "kind" varchar(12) NOT NULL,
  "scheduled_at" timestamp(3) without time zone,
  "reason" varchar(1500) NOT NULL,
  "status" varchar(12) DEFAULT 'pending' NOT NULL,
  "decision_note" varchar(2000),
  "decided_by" varchar(36),
  "decided_at" timestamp(3) without time zone,
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "pending_request_id" varchar(36) GENERATED ALWAYS AS ((case when ("status" = 'pending') then "request_id" else NULL end)) STORED,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_appointment_change_decision" CHECK (((("status" = 'pending') and ("decided_by" is null) and ("decided_at" is null) and ("decision_note" is null)) or (("status" in ('approved','rejected')) and ("decided_by" is not null) and ("decided_at" is not null)))),
  CONSTRAINT "chk_appointment_change_kind" CHECK (((("kind" = 'cancel') and ("scheduled_at" is null)) or (("kind" = 'reschedule') and ("scheduled_at" is not null)))),
  CONSTRAINT "chk_appointment_change_reason" CHECK ((char_length(trim("reason")) between 5 and 1500))
);

ALTER TABLE mycar."appointment_changes" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."appointments" (
  "id" varchar(36) NOT NULL,
  "request_id" varchar(36) NOT NULL,
  "version_no" integer NOT NULL,
  "scheduled_at" timestamp(3) without time zone NOT NULL,
  "estimated_minutes" integer,
  "expires_at" timestamp(3) without time zone,
  "status" varchar(20) NOT NULL,
  "decided_by" varchar(36),
  "decided_at" timestamp(3) without time zone,
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_appointment_duration" CHECK ((("estimated_minutes" is null) or ("estimated_minutes" > 0))),
  CONSTRAINT "chk_appointment_status" CHECK (("status" in ('proposed','confirmed','cancelled','superseded'))),
  CHECK ("version_no" BETWEEN 0 AND 65535),
  CHECK ("estimated_minutes" BETWEEN 0 AND 65535)
);

ALTER TABLE mycar."appointments" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."audit_events" (
  "id" varchar(36) NOT NULL,
  "actor_id" varchar(36),
  "action" varchar(100) NOT NULL,
  "entity_type" varchar(60) NOT NULL,
  "entity_id" varchar(36) NOT NULL,
  "occurred_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id")
);

ALTER TABLE mycar."audit_events" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."auth_sessions" (
  "id" varchar(36) NOT NULL,
  "user_id" varchar(36) NOT NULL,
  "expires_at" timestamp(3) without time zone NOT NULL,
  "revoked_at" timestamp(3) without time zone,
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_auth_session_expiry" CHECK (("expires_at" > "created_at")),
  CONSTRAINT "chk_auth_session_revocation" CHECK ((("revoked_at" is null) or ("revoked_at" >= "created_at")))
);

ALTER TABLE mycar."auth_sessions" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."bug_reports" (
  "id" varchar(36) NOT NULL,
  "reporter_id" varchar(36) NOT NULL,
  "client_key" varchar(36) NOT NULL,
  "title" varchar(120) NOT NULL,
  "description" text NOT NULL,
  "category" varchar(20) NOT NULL,
  "status" varchar(20) DEFAULT 'recibido' NOT NULL,
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "updated_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_report_category" CHECK (("category" in ('visual','funcional','seguridad','otro'))),
  CONSTRAINT "chk_report_length" CHECK (((char_length("title") between 5 and 120) and (char_length("description") between 20 and 4000))),
  CONSTRAINT "chk_report_status" CHECK (("status" in ('recibido','en_revision','resuelto')))
);

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON mycar."bug_reports" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION mycar.touch_updated_at();

ALTER TABLE mycar."bug_reports" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."consents" (
  "id" varchar(36) NOT NULL,
  "user_id" varchar(36) NOT NULL,
  "policy_version_id" varchar(36) NOT NULL,
  "accepted_at" timestamp(3) without time zone NOT NULL,
  "revoked_at" timestamp(3) without time zone,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_consent_dates" CHECK ((("revoked_at" is null) or ("revoked_at" >= "accepted_at")))
);

ALTER TABLE mycar."consents" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."crm_activities" (
  "id" varchar(36) NOT NULL,
  "contact_id" varchar(36) NOT NULL,
  "kind" varchar(10) NOT NULL,
  "title" varchar(160) NOT NULL,
  "body" text,
  "due_at" timestamp(3) without time zone,
  "completed_at" timestamp(3) without time zone,
  "completed_by" varchar(36),
  "created_by" varchar(36) NOT NULL,
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_crm_completion" CHECK ((("completed_at" is null) = ("completed_by" is null))),
  CONSTRAINT "chk_crm_due" CHECK (((("kind" = 'nota') and ("due_at" is null) and ("completed_at" is null) and ("completed_by" is null)) or (("kind" = 'tarea') and ("due_at" is not null)))),
  CONSTRAINT "chk_crm_kind" CHECK (("kind" in ('nota','tarea')))
);

ALTER TABLE mycar."crm_activities" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."crm_contacts" (
  "id" varchar(36) NOT NULL,
  "user_id" varchar(36),
  "full_name" varchar(160),
  "email" varchar(254),
  "phone" varchar(32),
  "stage" varchar(20) DEFAULT 'nuevo' NOT NULL,
  "created_by" varchar(36),
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "updated_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_crm_identity" CHECK (((("user_id" is not null) and ("full_name" is null) and ("email" is null) and ("phone" is null)) or (("user_id" is null) and ("full_name" is not null) and (char_length(trim("full_name")) > 0)))),
  CONSTRAINT "chk_crm_stage" CHECK (("stage" in ('nuevo','seguimiento','habitual','inactivo')))
);

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON mycar."crm_contacts" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION mycar.touch_updated_at();

ALTER TABLE mycar."crm_contacts" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."currencies" (
  "code" varchar(3) NOT NULL,
  "name" varchar(40) NOT NULL,
  PRIMARY KEY ("code")
);

ALTER TABLE mycar."currencies" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."estimate_lines" (
  "id" varchar(36) NOT NULL,
  "estimate_id" varchar(36) NOT NULL,
  "service_id" varchar(36),
  "position_no" integer NOT NULL,
  "description" varchar(255) NOT NULL,
  "category" varchar(20) DEFAULT 'servicio' NOT NULL,
  "quantity" numeric(10,2) NOT NULL,
  "unit_price" numeric(14,2) NOT NULL,
  "vat_rate" numeric(5,4) DEFAULT 0.1300 NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_estimate_line_category" CHECK (("category" in ('servicio','repuesto','mano_obra'))),
  CONSTRAINT "chk_estimate_quantity" CHECK (("quantity" > 0)),
  CONSTRAINT "chk_estimate_unit_price" CHECK (("unit_price" >= 0)),
  CONSTRAINT "chk_estimate_vat" CHECK (("vat_rate" between 0 and 1)),
  CHECK ("position_no" BETWEEN 0 AND 65535)
);

ALTER TABLE mycar."estimate_lines" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."estimates" (
  "id" varchar(36) NOT NULL,
  "request_id" varchar(36) NOT NULL,
  "version_no" integer NOT NULL,
  "currency_code" varchar(3) NOT NULL,
  "status" varchar(20) DEFAULT 'draft' NOT NULL,
  "created_by" varchar(36) NOT NULL,
  "sent_at" timestamp(3) without time zone,
  "decided_by" varchar(36),
  "decided_at" timestamp(3) without time zone,
  "owner_note" text,
  "valid_until" timestamp(3) without time zone,
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_estimate_status" CHECK (("status" in ('draft','sent','approved','rejected','superseded'))),
  CHECK ("version_no" BETWEEN 0 AND 65535)
);

ALTER TABLE mycar."estimates" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."integration_logs" (
  "id" varchar(36) NOT NULL,
  "provider" varchar(50) NOT NULL,
  "operation" varchar(80) NOT NULL,
  "user_id" varchar(36),
  "status" varchar(20) NOT NULL,
  "error_code" varchar(80),
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_integration_status" CHECK (("status" in ('completed','failed')))
);

ALTER TABLE mycar."integration_logs" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."maintenance_records" (
  "id" varchar(36) NOT NULL,
  "work_order_id" varchar(36) NOT NULL,
  "summary" text NOT NULL,
  "recorded_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id")
);

ALTER TABLE mycar."maintenance_records" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."marketplace_listings" (
  "id" varchar(36) NOT NULL,
  "seller_id" varchar(36) NOT NULL,
  "vehicle_id" varchar(36) NOT NULL,
  "client_key" varchar(36) NOT NULL,
  "input_sha256" varchar(64) NOT NULL,
  "revision_no" bigint DEFAULT 1 NOT NULL,
  "status" varchar(12) DEFAULT 'draft' NOT NULL,
  "title" varchar(120) NOT NULL,
  "description" text NOT NULL,
  "price" numeric(14,2) NOT NULL,
  "currency_code" varchar(3) NOT NULL,
  "location_label" varchar(120) NOT NULL,
  "contact_kind" varchar(10) NOT NULL,
  "contact_value" varchar(254) NOT NULL,
  "make" varchar(80) NOT NULL,
  "model" varchar(80) NOT NULL,
  "model_year" integer NOT NULL,
  "mileage_km" bigint,
  "created_at" timestamp(3) without time zone NOT NULL,
  "updated_at" timestamp(3) without time zone NOT NULL,
  "published_at" timestamp(3) without time zone,
  "privacy_ack_at" timestamp(3) without time zone,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_market_contact" CHECK (("contact_kind" in ('phone','email'))),
  CONSTRAINT "chk_market_price" CHECK ((("price" > 0) and ("price" <= 999999999999.99))),
  CONSTRAINT "chk_market_public" CHECK ((("status" <> 'published') or (("published_at" is not null) and ("privacy_ack_at" is not null)))),
  CONSTRAINT "chk_market_revision" CHECK (("revision_no" > 0)),
  CONSTRAINT "chk_market_status" CHECK (("status" in ('draft','published','paused','sold','withdrawn'))),
  CONSTRAINT "chk_market_year" CHECK (("model_year" between 1886 and 2100)),
  CHECK ("revision_no" BETWEEN 0 AND 4294967295),
  CHECK ("model_year" BETWEEN 0 AND 65535),
  CHECK ("mileage_km" BETWEEN 0 AND 4294967295)
);

ALTER TABLE mycar."marketplace_listings" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."marketplace_photos" (
  "id" varchar(36) NOT NULL,
  "listing_id" varchar(36) NOT NULL,
  "position_no" smallint NOT NULL,
  "image_data" bytea NOT NULL,
  "content_sha256" varchar(64) NOT NULL,
  "width_px" integer NOT NULL,
  "height_px" integer NOT NULL,
  "created_at" timestamp(3) without time zone NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_market_photo_position" CHECK (("position_no" between 1 and 6)),
  CONSTRAINT "chk_market_photo_size" CHECK (((length("image_data") between 1 and 3000000) and ("width_px" between 1 and 1600) and ("height_px" between 1 and 1200))),
  CHECK ("position_no" BETWEEN 0 AND 255),
  CHECK ("width_px" BETWEEN 0 AND 65535),
  CHECK ("height_px" BETWEEN 0 AND 65535)
);

ALTER TABLE mycar."marketplace_photos" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."mileage_readings" (
  "id" varchar(36) NOT NULL,
  "vehicle_id" varchar(36) NOT NULL,
  "value_km" bigint NOT NULL,
  "source" varchar(20) DEFAULT 'declared' NOT NULL,
  "recorded_by" varchar(36) NOT NULL,
  "recorded_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_mileage_source" CHECK (("source" in ('declared','obd_verified'))),
  CHECK ("value_km" BETWEEN 0 AND 4294967295)
);

ALTER TABLE mycar."mileage_readings" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."notifications" (
  "id" varchar(36) NOT NULL,
  "recipient_id" varchar(36) NOT NULL,
  "event_key" varchar(120) NOT NULL,
  "message" varchar(500) NOT NULL,
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "read_at" timestamp(3) without time zone,
  PRIMARY KEY ("id")
);

ALTER TABLE mycar."notifications" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."password_reset_tokens" (
  "id" varchar(36) NOT NULL,
  "user_id" varchar(36) NOT NULL,
  "token_hash" varchar(64) NOT NULL,
  "expires_at" timestamp(3) without time zone NOT NULL,
  "used_at" timestamp(3) without time zone,
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id")
);

ALTER TABLE mycar."password_reset_tokens" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."policy_versions" (
  "id" varchar(36) NOT NULL,
  "kind" varchar(20) NOT NULL,
  "version_label" varchar(30) NOT NULL,
  "content_sha256" varchar(64) NOT NULL,
  "effective_at" timestamp(3) without time zone NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_policy_kind" CHECK (("kind" in ('privacy','terms')))
);

ALTER TABLE mycar."policy_versions" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."privacy_requests" (
  "id" varchar(36) NOT NULL,
  "user_id" varchar(36) NOT NULL,
  "kind" varchar(20) NOT NULL,
  "status" varchar(20) DEFAULT 'received' NOT NULL,
  "requested_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "processed_at" timestamp(3) without time zone,
  "processed_by" varchar(36),
  "resolution_note" text,
  "client_key" varchar(36),
  "request_note" text,
  "updated_at" timestamp(3) without time zone,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_privacy_kind" CHECK (("kind" in ('access','rectification','deletion'))),
  CONSTRAINT "chk_privacy_request_note" CHECK ((("request_note" is null) or (char_length("request_note") between 10 and 2000))),
  CONSTRAINT "chk_privacy_status" CHECK (("status" in ('received','verifying','resolved','rejected')))
);

ALTER TABLE mycar."privacy_requests" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."rag_chunks" (
  "id" varchar(36) NOT NULL,
  "document_id" varchar(36) NOT NULL,
  "ordinal" bigint NOT NULL,
  "section_title" varchar(160) NOT NULL,
  "page_start" integer NOT NULL,
  "page_end" integer NOT NULL,
  "content" text NOT NULL,
  "content_sha256" varchar(64) NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_rag_chunk_text" CHECK ((char_length("content") between 1 and 1600)),
  CONSTRAINT "chk_rag_pages" CHECK ((("page_start" > 0) and ("page_end" >= "page_start"))),
  CHECK ("ordinal" BETWEEN 0 AND 4294967295),
  CHECK ("page_start" BETWEEN 0 AND 65535),
  CHECK ("page_end" BETWEEN 0 AND 65535)
);

ALTER TABLE mycar."rag_chunks" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."rag_documents" (
  "id" varchar(36) NOT NULL,
  "title" varchar(200) NOT NULL,
  "manufacturer" varchar(120) NOT NULL,
  "source_url" varchar(1000),
  "origin_label" varchar(200) NOT NULL,
  "edition" varchar(120) NOT NULL,
  "market" varchar(80) NOT NULL,
  "make" varchar(80) NOT NULL,
  "model" varchar(120) NOT NULL,
  "model_year" integer NOT NULL,
  "trim_name" varchar(120) NOT NULL,
  "language_code" varchar(20) NOT NULL,
  "source_date" date NOT NULL,
  "content_sha256" varchar(64) NOT NULL,
  "fingerprint" varchar(64) NOT NULL,
  "status" varchar(12) DEFAULT 'draft' NOT NULL,
  "created_by" varchar(36) NOT NULL,
  "created_at" timestamp(3) without time zone NOT NULL,
  "reviewed_by" varchar(36),
  "reviewed_at" timestamp(3) without time zone,
  "review_note" varchar(1000),
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_rag_review" CHECK (((("status" = 'draft') and ("reviewed_by" is null) and ("reviewed_at" is null) and ("review_note" is null)) or (("status" <> 'draft') and ("reviewed_by" is not null) and ("reviewed_at" is not null) and (char_length("review_note") between 10 and 1000)))),
  CONSTRAINT "chk_rag_status" CHECK (("status" in ('draft','approved','withdrawn'))),
  CONSTRAINT "chk_rag_year" CHECK (("model_year" between 1900 and 2100)),
  CHECK ("model_year" BETWEEN 0 AND 65535)
);

ALTER TABLE mycar."rag_documents" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."rag_retrievals" (
  "id" varchar(36) NOT NULL,
  "user_id" varchar(36) NOT NULL,
  "vehicle_id" varchar(36) NOT NULL,
  "query_sha256" varchar(64) NOT NULL,
  "retriever_version" varchar(40) NOT NULL,
  "outcome" varchar(30) NOT NULL,
  "chunk_ids" jsonb NOT NULL,
  "occurred_at" timestamp(3) without time zone NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_rag_chunk_ids" CHECK ((jsonb_typeof("chunk_ids") = 'array')),
  CONSTRAINT "chk_rag_outcome" CHECK (("outcome" in ('evidence','missing_vehicle_details','no_applicable_source','no_matching_excerpt')))
);

ALTER TABLE mycar."rag_retrievals" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."roles" (
  "code" varchar(20) NOT NULL,
  "name" varchar(50) NOT NULL,
  PRIMARY KEY ("code")
);

ALTER TABLE mycar."roles" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."service_catalog" (
  "id" varchar(36) NOT NULL,
  "code" varchar(40) NOT NULL,
  "name" varchar(160) NOT NULL,
  "category" varchar(20) DEFAULT 'servicio' NOT NULL,
  "description" text,
  "estimated_minutes" integer,
  "is_active" smallint DEFAULT 1 NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_service_category" CHECK (("category" in ('servicio','repuesto','mano_obra'))),
  CONSTRAINT "chk_service_duration" CHECK ((("estimated_minutes" is null) or ("estimated_minutes" > 0))),
  CHECK ("estimated_minutes" BETWEEN 0 AND 65535),
  CHECK ("is_active" IN (0,1))
);

ALTER TABLE mycar."service_catalog" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."service_prices" (
  "service_id" varchar(36) NOT NULL,
  "currency_code" varchar(3) NOT NULL,
  "unit_price" numeric(14,2) NOT NULL,
  "updated_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("service_id","currency_code"),
  CONSTRAINT "chk_service_price" CHECK (("unit_price" >= 0))
);

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON mycar."service_prices" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION mycar.touch_updated_at();

ALTER TABLE mycar."service_prices" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."service_requests" (
  "id" varchar(36) NOT NULL,
  "requester_id" varchar(36) NOT NULL,
  "vehicle_id" varchar(36) NOT NULL,
  "requested_service_id" varchar(36),
  "subject" varchar(160) NOT NULL,
  "description" text NOT NULL,
  "preferred_at" timestamp(3) without time zone,
  "status" varchar(20) DEFAULT 'requested' NOT NULL,
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "updated_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_request_status" CHECK (("status" in ('requested','confirmed','cancelled')))
);

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON mycar."service_requests" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION mycar.touch_updated_at();

ALTER TABLE mycar."service_requests" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."supplement_lines" (
  "id" varchar(36) NOT NULL,
  "supplement_id" varchar(36) NOT NULL,
  "service_id" varchar(36) NOT NULL,
  "position_no" integer NOT NULL,
  "description" varchar(255) NOT NULL,
  "category" varchar(20) NOT NULL,
  "quantity" integer NOT NULL,
  "unit_price" numeric(14,2) NOT NULL,
  "vat_rate" numeric(5,4) NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_supplement_category" CHECK (("category" in ('servicio','repuesto','mano_obra'))),
  CONSTRAINT "chk_supplement_price" CHECK (("unit_price" >= 0)),
  CONSTRAINT "chk_supplement_quantity" CHECK (("quantity" between 1 and 99)),
  CONSTRAINT "chk_supplement_vat" CHECK (("vat_rate" = 0.1300)),
  CHECK ("position_no" BETWEEN 0 AND 65535),
  CHECK ("quantity" BETWEEN 0 AND 65535)
);

ALTER TABLE mycar."supplement_lines" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."user_roles" (
  "user_id" varchar(36) NOT NULL,
  "role_code" varchar(20) NOT NULL,
  "assigned_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "assigned_by" varchar(36),
  PRIMARY KEY ("user_id","role_code")
);

ALTER TABLE mycar."user_roles" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."users" (
  "id" varchar(36) NOT NULL,
  "email" varchar(254) NOT NULL,
  "password_hash" varchar(255) NOT NULL,
  "full_name" varchar(160) NOT NULL,
  "phone" varchar(32),
  "is_active" smallint DEFAULT 1 NOT NULL,
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "updated_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CHECK ("is_active" IN (0,1))
);

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON mycar."users" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION mycar.touch_updated_at();

ALTER TABLE mycar."users" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."vehicles" (
  "id" varchar(36) NOT NULL,
  "owner_id" varchar(36) NOT NULL,
  "make" varchar(80) NOT NULL,
  "model" varchar(80) NOT NULL,
  "model_year" integer NOT NULL,
  "plate" varchar(24) NOT NULL,
  "vin" varchar(17),
  "market" varchar(80),
  "trim_name" varchar(120),
  "photo_url" varchar(1024),
  "photo_author" varchar(160),
  "photo_source_url" varchar(1024),
  "photo_license" varchar(100),
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "updated_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_vehicle_year" CHECK (("model_year" between 1886 and 2100)),
  CHECK ("model_year" BETWEEN 0 AND 65535)
);

CREATE TRIGGER touch_updated_at BEFORE UPDATE ON mycar."vehicles" FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION mycar.touch_updated_at();

ALTER TABLE mycar."vehicles" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."work_order_checks" (
  "id" varchar(36) NOT NULL,
  "work_order_id" varchar(36) NOT NULL,
  "position_no" integer NOT NULL,
  "label" varchar(255) NOT NULL,
  "completed_by" varchar(36),
  "completed_at" timestamp(3) without time zone,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_check_completion" CHECK ((("completed_by" is null) = ("completed_at" is null))),
  CHECK ("position_no" BETWEEN 0 AND 65535)
);

ALTER TABLE mycar."work_order_checks" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."work_order_supplements" (
  "id" varchar(36) NOT NULL,
  "work_order_id" varchar(36) NOT NULL,
  "version_no" bigint NOT NULL,
  "currency_code" varchar(3) NOT NULL,
  "reason" varchar(1500) NOT NULL,
  "status" varchar(12) NOT NULL,
  "client_key" varchar(36) NOT NULL,
  "created_by" varchar(36) NOT NULL,
  "sent_at" timestamp(3) without time zone NOT NULL,
  "valid_until" timestamp(3) without time zone NOT NULL,
  "owner_note" varchar(2000),
  "decided_by" varchar(36),
  "decided_at" timestamp(3) without time zone,
  "execution_notes" varchar(2500),
  "completed_by" varchar(36),
  "completed_at" timestamp(3) without time zone,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_supplement_completion" CHECK (((("status" = 'completed') and ("completed_by" is not null) and ("completed_at" is not null) and (char_length(trim("execution_notes")) >= 5)) or (("status" <> 'completed') and ("completed_by" is null) and ("completed_at" is null) and ("execution_notes" is null)))),
  CONSTRAINT "chk_supplement_decision" CHECK (((("status" in ('sent','superseded')) and ("decided_by" is null) and ("decided_at" is null)) or (("status" in ('approved','rejected','completed')) and ("decided_by" is not null) and ("decided_at" is not null)))),
  CONSTRAINT "chk_supplement_expiry" CHECK (("valid_until" > "sent_at")),
  CONSTRAINT "chk_supplement_status" CHECK (("status" in ('sent','approved','rejected','completed','superseded'))),
  CONSTRAINT "chk_supplement_version" CHECK (("version_no" > 0)),
  CHECK ("version_no" BETWEEN 0 AND 4294967295)
);

ALTER TABLE mycar."work_order_supplements" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."work_orders" (
  "id" varchar(36) NOT NULL,
  "approved_estimate_id" varchar(36) NOT NULL,
  "mechanic_id" varchar(36) NOT NULL,
  "status" varchar(20) DEFAULT 'assigned' NOT NULL,
  "notes" text,
  "assigned_by" varchar(36) NOT NULL,
  "assigned_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "started_at" timestamp(3) without time zone,
  "ready_at" timestamp(3) without time zone,
  "closed_at" timestamp(3) without time zone,
  "closed_by" varchar(36),
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_work_status" CHECK (("status" in ('assigned','in_progress','ready','closed')))
);

ALTER TABLE mycar."work_orders" ENABLE ROW LEVEL SECURITY;

CREATE TABLE mycar."workflow_executions" (
  "id" varchar(36) NOT NULL,
  "workflow_code" varchar(5) NOT NULL,
  "event_key" varchar(120) NOT NULL,
  "status" varchar(20) NOT NULL,
  "error_code" varchar(80),
  "created_at" timestamp(3) without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC') NOT NULL,
  "finished_at" timestamp(3) without time zone,
  PRIMARY KEY ("id"),
  CONSTRAINT "chk_workflow_status" CHECK (("status" in ('started','completed','failed')))
);

ALTER TABLE mycar."workflow_executions" ENABLE ROW LEVEL SECURITY;

ALTER TABLE mycar."ai_executions" ADD CONSTRAINT "ai_executions_ibfk_1" FOREIGN KEY ("user_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "ai_executions_idx_ai_agent_time" ON mycar."ai_executions" ("agent_code","created_at");

CREATE INDEX "ai_executions_user_id" ON mycar."ai_executions" ("user_id");

ALTER TABLE mycar."appointment_changes" ADD CONSTRAINT "appointment_changes_ibfk_1" FOREIGN KEY ("request_id") REFERENCES mycar."service_requests" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."appointment_changes" ADD CONSTRAINT "appointment_changes_ibfk_2" FOREIGN KEY ("base_appointment_id") REFERENCES mycar."appointments" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."appointment_changes" ADD CONSTRAINT "appointment_changes_ibfk_3" FOREIGN KEY ("requested_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."appointment_changes" ADD CONSTRAINT "appointment_changes_ibfk_4" FOREIGN KEY ("decided_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "appointment_changes_base_appointment_id" ON mycar."appointment_changes" ("base_appointment_id");

CREATE INDEX "appointment_changes_decided_by" ON mycar."appointment_changes" ("decided_by");

CREATE INDEX "appointment_changes_idx_appointment_change_history" ON mycar."appointment_changes" ("request_id","created_at");

CREATE INDEX "appointment_changes_requested_by" ON mycar."appointment_changes" ("requested_by");

CREATE UNIQUE INDEX "appointment_changes_uq_appointment_change_pending" ON mycar."appointment_changes" ("pending_request_id");

ALTER TABLE mycar."appointments" ADD CONSTRAINT "appointments_ibfk_1" FOREIGN KEY ("request_id") REFERENCES mycar."service_requests" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."appointments" ADD CONSTRAINT "appointments_ibfk_2" FOREIGN KEY ("decided_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "appointments_decided_by" ON mycar."appointments" ("decided_by");

CREATE INDEX "appointments_idx_appointments_active_window" ON mycar."appointments" ("status","scheduled_at","expires_at");

CREATE INDEX "appointments_idx_appointments_schedule" ON mycar."appointments" ("scheduled_at","status");

CREATE UNIQUE INDEX "appointments_uq_appointment_version" ON mycar."appointments" ("request_id","version_no");

ALTER TABLE mycar."audit_events" ADD CONSTRAINT "audit_events_ibfk_1" FOREIGN KEY ("actor_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "audit_events_idx_audit_actor" ON mycar."audit_events" ("actor_id","occurred_at");

CREATE INDEX "audit_events_idx_audit_entity" ON mycar."audit_events" ("entity_type","entity_id","occurred_at");

ALTER TABLE mycar."auth_sessions" ADD CONSTRAINT "auth_sessions_ibfk_1" FOREIGN KEY ("user_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "auth_sessions_idx_auth_session_expiry" ON mycar."auth_sessions" ("expires_at");

CREATE INDEX "auth_sessions_idx_auth_session_user" ON mycar."auth_sessions" ("user_id","revoked_at","expires_at");

ALTER TABLE mycar."bug_reports" ADD CONSTRAINT "bug_reports_ibfk_1" FOREIGN KEY ("reporter_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "bug_reports_idx_report_status_date" ON mycar."bug_reports" ("status","created_at");

CREATE INDEX "bug_reports_idx_report_user_date" ON mycar."bug_reports" ("reporter_id","created_at");

CREATE UNIQUE INDEX "bug_reports_uq_report_retry" ON mycar."bug_reports" ("reporter_id","client_key");

ALTER TABLE mycar."consents" ADD CONSTRAINT "consents_ibfk_1" FOREIGN KEY ("user_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."consents" ADD CONSTRAINT "consents_ibfk_2" FOREIGN KEY ("policy_version_id") REFERENCES mycar."policy_versions" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "consents_policy_version_id" ON mycar."consents" ("policy_version_id");

CREATE UNIQUE INDEX "consents_uq_consent" ON mycar."consents" ("user_id","policy_version_id");

ALTER TABLE mycar."crm_activities" ADD CONSTRAINT "crm_activities_ibfk_1" FOREIGN KEY ("contact_id") REFERENCES mycar."crm_contacts" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."crm_activities" ADD CONSTRAINT "crm_activities_ibfk_2" FOREIGN KEY ("completed_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."crm_activities" ADD CONSTRAINT "crm_activities_ibfk_3" FOREIGN KEY ("created_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "crm_activities_completed_by" ON mycar."crm_activities" ("completed_by");

CREATE INDEX "crm_activities_created_by" ON mycar."crm_activities" ("created_by");

CREATE INDEX "crm_activities_idx_crm_contact_activity" ON mycar."crm_activities" ("contact_id","created_at");

CREATE INDEX "crm_activities_idx_crm_pending" ON mycar."crm_activities" ("kind","completed_at","due_at");

ALTER TABLE mycar."crm_contacts" ADD CONSTRAINT "crm_contacts_ibfk_1" FOREIGN KEY ("user_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."crm_contacts" ADD CONSTRAINT "crm_contacts_ibfk_2" FOREIGN KEY ("created_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "crm_contacts_created_by" ON mycar."crm_contacts" ("created_by");

CREATE UNIQUE INDEX "crm_contacts_email" ON mycar."crm_contacts" ("email");

CREATE INDEX "crm_contacts_idx_crm_stage" ON mycar."crm_contacts" ("stage","updated_at");

CREATE UNIQUE INDEX "crm_contacts_user_id" ON mycar."crm_contacts" ("user_id");

ALTER TABLE mycar."estimate_lines" ADD CONSTRAINT "estimate_lines_ibfk_1" FOREIGN KEY ("estimate_id") REFERENCES mycar."estimates" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."estimate_lines" ADD CONSTRAINT "estimate_lines_ibfk_2" FOREIGN KEY ("service_id") REFERENCES mycar."service_catalog" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "estimate_lines_service_id" ON mycar."estimate_lines" ("service_id");

CREATE UNIQUE INDEX "estimate_lines_uq_estimate_line_position" ON mycar."estimate_lines" ("estimate_id","position_no");

ALTER TABLE mycar."estimates" ADD CONSTRAINT "estimates_ibfk_1" FOREIGN KEY ("request_id") REFERENCES mycar."service_requests" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."estimates" ADD CONSTRAINT "estimates_ibfk_2" FOREIGN KEY ("currency_code") REFERENCES mycar."currencies" ("code") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."estimates" ADD CONSTRAINT "estimates_ibfk_3" FOREIGN KEY ("created_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."estimates" ADD CONSTRAINT "estimates_ibfk_4" FOREIGN KEY ("decided_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "estimates_created_by" ON mycar."estimates" ("created_by");

CREATE INDEX "estimates_currency_code" ON mycar."estimates" ("currency_code");

CREATE INDEX "estimates_decided_by" ON mycar."estimates" ("decided_by");

CREATE INDEX "estimates_idx_estimate_status" ON mycar."estimates" ("status","created_at");

CREATE UNIQUE INDEX "estimates_uq_estimate_request" ON mycar."estimates" ("id","request_id");

CREATE UNIQUE INDEX "estimates_uq_estimate_version" ON mycar."estimates" ("request_id","version_no");

ALTER TABLE mycar."integration_logs" ADD CONSTRAINT "integration_logs_ibfk_1" FOREIGN KEY ("user_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "integration_logs_idx_integration_time" ON mycar."integration_logs" ("provider","created_at");

CREATE INDEX "integration_logs_user_id" ON mycar."integration_logs" ("user_id");

ALTER TABLE mycar."maintenance_records" ADD CONSTRAINT "maintenance_records_ibfk_1" FOREIGN KEY ("work_order_id") REFERENCES mycar."work_orders" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE UNIQUE INDEX "maintenance_records_work_order_id" ON mycar."maintenance_records" ("work_order_id");

ALTER TABLE mycar."marketplace_listings" ADD CONSTRAINT "marketplace_listings_ibfk_1" FOREIGN KEY ("seller_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."marketplace_listings" ADD CONSTRAINT "marketplace_listings_ibfk_2" FOREIGN KEY ("vehicle_id") REFERENCES mycar."vehicles" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."marketplace_listings" ADD CONSTRAINT "marketplace_listings_ibfk_3" FOREIGN KEY ("currency_code") REFERENCES mycar."currencies" ("code") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "marketplace_listings_currency_code" ON mycar."marketplace_listings" ("currency_code");

CREATE INDEX "marketplace_listings_idx_market_catalog" ON mycar."marketplace_listings" ("status","published_at","id");

CREATE INDEX "marketplace_listings_idx_market_seller" ON mycar."marketplace_listings" ("seller_id","updated_at");

CREATE UNIQUE INDEX "marketplace_listings_uq_marketplace_client" ON mycar."marketplace_listings" ("seller_id","client_key");

CREATE UNIQUE INDEX "marketplace_listings_vehicle_id" ON mycar."marketplace_listings" ("vehicle_id");

ALTER TABLE mycar."marketplace_photos" ADD CONSTRAINT "marketplace_photos_ibfk_1" FOREIGN KEY ("listing_id") REFERENCES mycar."marketplace_listings" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE UNIQUE INDEX "marketplace_photos_uq_market_photo_position" ON mycar."marketplace_photos" ("listing_id","position_no");

ALTER TABLE mycar."mileage_readings" ADD CONSTRAINT "mileage_readings_ibfk_1" FOREIGN KEY ("vehicle_id") REFERENCES mycar."vehicles" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."mileage_readings" ADD CONSTRAINT "mileage_readings_ibfk_2" FOREIGN KEY ("recorded_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "mileage_readings_idx_mileage_vehicle_date" ON mycar."mileage_readings" ("vehicle_id","recorded_at");

CREATE INDEX "mileage_readings_recorded_by" ON mycar."mileage_readings" ("recorded_by");

ALTER TABLE mycar."notifications" ADD CONSTRAINT "notifications_ibfk_1" FOREIGN KEY ("recipient_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE UNIQUE INDEX "notifications_event_key" ON mycar."notifications" ("event_key");

CREATE INDEX "notifications_idx_notifications_recipient" ON mycar."notifications" ("recipient_id","read_at","created_at");

ALTER TABLE mycar."password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_ibfk_1" FOREIGN KEY ("user_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "password_reset_tokens_idx_reset_user" ON mycar."password_reset_tokens" ("user_id","expires_at");

CREATE UNIQUE INDEX "password_reset_tokens_token_hash" ON mycar."password_reset_tokens" ("token_hash");

CREATE UNIQUE INDEX "policy_versions_uq_policy_version" ON mycar."policy_versions" ("kind","version_label");

ALTER TABLE mycar."privacy_requests" ADD CONSTRAINT "privacy_requests_ibfk_1" FOREIGN KEY ("user_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."privacy_requests" ADD CONSTRAINT "privacy_requests_ibfk_2" FOREIGN KEY ("processed_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "privacy_requests_idx_privacy_status" ON mycar."privacy_requests" ("status","requested_at");

CREATE INDEX "privacy_requests_processed_by" ON mycar."privacy_requests" ("processed_by");

CREATE UNIQUE INDEX "privacy_requests_uq_privacy_client" ON mycar."privacy_requests" ("user_id","client_key");

ALTER TABLE mycar."rag_chunks" ADD CONSTRAINT "rag_chunks_ibfk_1" FOREIGN KEY ("document_id") REFERENCES mycar."rag_documents" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "rag_chunks_ft_rag_content" ON mycar."rag_chunks" USING GIN (to_tsvector('simple', "content"));

CREATE UNIQUE INDEX "rag_chunks_uq_rag_chunk" ON mycar."rag_chunks" ("document_id","ordinal");

ALTER TABLE mycar."rag_documents" ADD CONSTRAINT "rag_documents_ibfk_1" FOREIGN KEY ("created_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."rag_documents" ADD CONSTRAINT "rag_documents_ibfk_2" FOREIGN KEY ("reviewed_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "rag_documents_created_by" ON mycar."rag_documents" ("created_by");

CREATE UNIQUE INDEX "rag_documents_fingerprint" ON mycar."rag_documents" ("fingerprint");

CREATE INDEX "rag_documents_idx_rag_coverage" ON mycar."rag_documents" ("status","make","model","model_year","market","trim_name");

CREATE INDEX "rag_documents_reviewed_by" ON mycar."rag_documents" ("reviewed_by");

ALTER TABLE mycar."rag_retrievals" ADD CONSTRAINT "rag_retrievals_ibfk_1" FOREIGN KEY ("user_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."rag_retrievals" ADD CONSTRAINT "rag_retrievals_ibfk_2" FOREIGN KEY ("vehicle_id") REFERENCES mycar."vehicles" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "rag_retrievals_idx_rag_retrieval_user" ON mycar."rag_retrievals" ("user_id","occurred_at");

CREATE INDEX "rag_retrievals_vehicle_id" ON mycar."rag_retrievals" ("vehicle_id");

CREATE UNIQUE INDEX "service_catalog_code" ON mycar."service_catalog" ("code");

ALTER TABLE mycar."service_prices" ADD CONSTRAINT "service_prices_ibfk_1" FOREIGN KEY ("service_id") REFERENCES mycar."service_catalog" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."service_prices" ADD CONSTRAINT "service_prices_ibfk_2" FOREIGN KEY ("currency_code") REFERENCES mycar."currencies" ("code") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "service_prices_currency_code" ON mycar."service_prices" ("currency_code");

ALTER TABLE mycar."service_requests" ADD CONSTRAINT "service_requests_ibfk_1" FOREIGN KEY ("requester_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."service_requests" ADD CONSTRAINT "service_requests_ibfk_2" FOREIGN KEY ("vehicle_id") REFERENCES mycar."vehicles" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."service_requests" ADD CONSTRAINT "service_requests_ibfk_3" FOREIGN KEY ("requested_service_id") REFERENCES mycar."service_catalog" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "service_requests_idx_requests_requester" ON mycar."service_requests" ("requester_id","created_at");

CREATE INDEX "service_requests_idx_requests_status_date" ON mycar."service_requests" ("status","created_at");

CREATE INDEX "service_requests_requested_service_id" ON mycar."service_requests" ("requested_service_id");

CREATE INDEX "service_requests_vehicle_id" ON mycar."service_requests" ("vehicle_id");

ALTER TABLE mycar."supplement_lines" ADD CONSTRAINT "supplement_lines_ibfk_1" FOREIGN KEY ("supplement_id") REFERENCES mycar."work_order_supplements" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."supplement_lines" ADD CONSTRAINT "supplement_lines_ibfk_2" FOREIGN KEY ("service_id") REFERENCES mycar."service_catalog" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "supplement_lines_service_id" ON mycar."supplement_lines" ("service_id");

CREATE UNIQUE INDEX "supplement_lines_uq_supplement_line" ON mycar."supplement_lines" ("supplement_id","position_no");

ALTER TABLE mycar."user_roles" ADD CONSTRAINT "user_roles_ibfk_1" FOREIGN KEY ("user_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."user_roles" ADD CONSTRAINT "user_roles_ibfk_2" FOREIGN KEY ("role_code") REFERENCES mycar."roles" ("code") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."user_roles" ADD CONSTRAINT "user_roles_ibfk_3" FOREIGN KEY ("assigned_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "user_roles_assigned_by" ON mycar."user_roles" ("assigned_by");

CREATE INDEX "user_roles_role_code" ON mycar."user_roles" ("role_code");

CREATE UNIQUE INDEX "users_email" ON mycar."users" ("email");

ALTER TABLE mycar."vehicles" ADD CONSTRAINT "vehicles_ibfk_1" FOREIGN KEY ("owner_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "vehicles_idx_vehicle_vin" ON mycar."vehicles" ("vin");

CREATE UNIQUE INDEX "vehicles_uq_vehicle_owner_plate" ON mycar."vehicles" ("owner_id","plate");

ALTER TABLE mycar."work_order_checks" ADD CONSTRAINT "work_order_checks_ibfk_1" FOREIGN KEY ("work_order_id") REFERENCES mycar."work_orders" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."work_order_checks" ADD CONSTRAINT "work_order_checks_ibfk_2" FOREIGN KEY ("completed_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "work_order_checks_completed_by" ON mycar."work_order_checks" ("completed_by");

CREATE UNIQUE INDEX "work_order_checks_uq_work_check_position" ON mycar."work_order_checks" ("work_order_id","position_no");

ALTER TABLE mycar."work_order_supplements" ADD CONSTRAINT "work_order_supplements_ibfk_1" FOREIGN KEY ("work_order_id") REFERENCES mycar."work_orders" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."work_order_supplements" ADD CONSTRAINT "work_order_supplements_ibfk_2" FOREIGN KEY ("currency_code") REFERENCES mycar."currencies" ("code") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."work_order_supplements" ADD CONSTRAINT "work_order_supplements_ibfk_3" FOREIGN KEY ("created_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."work_order_supplements" ADD CONSTRAINT "work_order_supplements_ibfk_4" FOREIGN KEY ("decided_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."work_order_supplements" ADD CONSTRAINT "work_order_supplements_ibfk_5" FOREIGN KEY ("completed_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "work_order_supplements_completed_by" ON mycar."work_order_supplements" ("completed_by");

CREATE INDEX "work_order_supplements_created_by" ON mycar."work_order_supplements" ("created_by");

CREATE INDEX "work_order_supplements_currency_code" ON mycar."work_order_supplements" ("currency_code");

CREATE INDEX "work_order_supplements_decided_by" ON mycar."work_order_supplements" ("decided_by");

CREATE INDEX "work_order_supplements_idx_supplement_pending" ON mycar."work_order_supplements" ("work_order_id","status");

CREATE UNIQUE INDEX "work_order_supplements_uq_supplement_retry" ON mycar."work_order_supplements" ("work_order_id","client_key");

CREATE UNIQUE INDEX "work_order_supplements_uq_supplement_version" ON mycar."work_order_supplements" ("work_order_id","version_no");

ALTER TABLE mycar."work_orders" ADD CONSTRAINT "work_orders_ibfk_1" FOREIGN KEY ("approved_estimate_id") REFERENCES mycar."estimates" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."work_orders" ADD CONSTRAINT "work_orders_ibfk_2" FOREIGN KEY ("mechanic_id") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."work_orders" ADD CONSTRAINT "work_orders_ibfk_3" FOREIGN KEY ("assigned_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

ALTER TABLE mycar."work_orders" ADD CONSTRAINT "work_orders_ibfk_4" FOREIGN KEY ("closed_by") REFERENCES mycar."users" ("id") DEFERRABLE INITIALLY IMMEDIATE;

CREATE INDEX "work_orders_assigned_by" ON mycar."work_orders" ("assigned_by");

CREATE INDEX "work_orders_closed_by" ON mycar."work_orders" ("closed_by");

CREATE INDEX "work_orders_idx_work_mechanic_status" ON mycar."work_orders" ("mechanic_id","status");

CREATE UNIQUE INDEX "work_orders_uq_work_estimate" ON mycar."work_orders" ("approved_estimate_id");

CREATE UNIQUE INDEX "workflow_executions_uq_workflow_event" ON mycar."workflow_executions" ("workflow_code","event_key");

REVOKE ALL ON ALL TABLES IN SCHEMA mycar FROM PUBLIC;

RESET search_path;
