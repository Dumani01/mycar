-- Fuentes generales del fabricante; no ingresar expedientes privados del taller.
-- Aplicar una vez después de 010; habilitar MYCAR_RAG_ENABLED después de verificar.
CREATE TABLE rag_documents (
  id CHAR(36) PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  manufacturer VARCHAR(120) NOT NULL,
  source_url VARCHAR(1000) NULL,
  origin_label VARCHAR(200) NOT NULL,
  edition VARCHAR(120) NOT NULL,
  market VARCHAR(80) NOT NULL,
  make VARCHAR(80) NOT NULL,
  model VARCHAR(120) NOT NULL,
  model_year SMALLINT UNSIGNED NOT NULL,
  trim_name VARCHAR(120) NOT NULL,
  language_code VARCHAR(20) NOT NULL,
  source_date DATE NOT NULL,
  content_sha256 CHAR(64) NOT NULL,
  fingerprint CHAR(64) NOT NULL UNIQUE,
  status VARCHAR(12) NOT NULL DEFAULT 'draft',
  created_by CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  reviewed_by CHAR(36) NULL,
  reviewed_at DATETIME(3) NULL,
  review_note VARCHAR(1000) NULL,
  FOREIGN KEY (created_by) REFERENCES users(id),
  FOREIGN KEY (reviewed_by) REFERENCES users(id),
  CONSTRAINT chk_rag_year CHECK (model_year BETWEEN 1900 AND 2100),
  CONSTRAINT chk_rag_status CHECK (status IN ('draft','approved','withdrawn')),
  CONSTRAINT chk_rag_review CHECK ((status='draft' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL) OR (status<>'draft' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND CHAR_LENGTH(review_note) BETWEEN 10 AND 1000)),
  INDEX idx_rag_coverage (status,make,model,model_year,market,trim_name)
) ENGINE=InnoDB;

CREATE TABLE rag_chunks (
  id CHAR(36) PRIMARY KEY,
  document_id CHAR(36) NOT NULL,
  ordinal INT UNSIGNED NOT NULL,
  section_title VARCHAR(160) NOT NULL,
  page_start SMALLINT UNSIGNED NOT NULL,
  page_end SMALLINT UNSIGNED NOT NULL,
  content TEXT NOT NULL,
  content_sha256 CHAR(64) NOT NULL,
  FOREIGN KEY (document_id) REFERENCES rag_documents(id),
  UNIQUE KEY uq_rag_chunk (document_id,ordinal),
  FULLTEXT KEY ft_rag_content (content),
  CONSTRAINT chk_rag_pages CHECK (page_start>0 AND page_end>=page_start),
  CONSTRAINT chk_rag_chunk_text CHECK (CHAR_LENGTH(content) BETWEEN 1 AND 1600)
) ENGINE=InnoDB;

CREATE TABLE rag_retrievals (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  vehicle_id CHAR(36) NOT NULL,
  query_sha256 CHAR(64) NOT NULL,
  retriever_version VARCHAR(40) NOT NULL,
  outcome VARCHAR(30) NOT NULL,
  chunk_ids JSON NOT NULL,
  occurred_at DATETIME(3) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  CONSTRAINT chk_rag_outcome CHECK (outcome IN ('evidence','missing_vehicle_details','no_applicable_source','no_matching_excerpt')),
  CONSTRAINT chk_rag_chunk_ids CHECK (JSON_TYPE(chunk_ids)='ARRAY'),
  INDEX idx_rag_retrieval_user (user_id,occurred_at)
) ENGINE=InnoDB;
