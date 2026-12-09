-- Preserve MyCar's case/accent-insensitive lookup without a nondeterministic
-- collation (PostgreSQL 17 does not support LIKE with those collations).
CREATE FUNCTION mycar.fold_text(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
SET search_path = pg_catalog
AS $$ SELECT lower(regexp_replace(normalize(value, NFD), U&'[\0300-\036F]', '', 'g')) $$;
REVOKE ALL ON FUNCTION mycar.fold_text(text) FROM PUBLIC;

CREATE UNIQUE INDEX users_email_fold_unique ON mycar.users (mycar.fold_text(email));
CREATE UNIQUE INDEX crm_contacts_email_fold_unique ON mycar.crm_contacts (mycar.fold_text(email));
CREATE UNIQUE INDEX vehicles_owner_plate_fold_unique ON mycar.vehicles (owner_id,mycar.fold_text(plate));
CREATE UNIQUE INDEX service_catalog_code_fold_unique ON mycar.service_catalog (mycar.fold_text(code));

DROP INDEX mycar.rag_chunks_ft_rag_content;
CREATE INDEX rag_chunks_ft_rag_content ON mycar.rag_chunks USING GIN (to_tsvector('simple',mycar.fold_text(content)));
