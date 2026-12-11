import test from 'node:test';
import assert from 'node:assert/strict';
import {postgresSql} from '../backend/postgres.mjs';

test('PostgreSQL mantiene parámetros fuera de cadenas y comentarios SQL',()=>{
  const result=postgresSql("SELECT '?' AS literal, value AS fullName FROM example WHERE id=? AND note='it''s ?' -- ?\n AND kind=?");
  assert.equal(result.parameters,2);
  assert.match(result.text,/id=\$1/);assert.match(result.text,/kind=\$2/);
  assert.match(result.text,/AS "fullName"/);assert.match(result.text,/note='it''s \?'/);
  assert.match(result.text,/-- \?/);
});
test('PostgreSQL conserva aliases del contrato JSON y adapta fechas y búsqueda',()=>{
  const result=postgresSql("SELECT d.fullName,COUNT(*) AS vehicleCount FROM contacts d WHERE d.fullName LIKE ? ESCAPE '=' AND created_at>=DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 1 DAY)");
  assert.match(result.text,/fold_text\(d\."fullName"\) ILIKE fold_text\(\$1\)/);
  assert.match(result.text,/AS "vehicleCount"/);
  assert.match(result.text,/INTERVAL '1 day'/);
  assert.doesNotMatch(result.text,/DATE_SUB|UTC_TIMESTAMP/);
});
test('PostgreSQL adapta recuperación RAG y upsert sin interpolar valores',()=>{
  const rag=postgresSql('SELECT MATCH(content) AGAINST (? IN NATURAL LANGUAGE MODE) AS score FROM rag_chunks WHERE document_id IN (?,?)');
  assert.equal(rag.parameters,3);assert.match(rag.text,/plainto_tsquery\('simple', fold_text\(\$1\)\)/);
  const upsert=postgresSql('INSERT INTO crm_contacts (id,user_id) VALUES (?,?) ON DUPLICATE KEY UPDATE user_id=VALUES(user_id)');
  assert.match(upsert.text,/ON CONFLICT \(user_id\) DO NOTHING$/);
  assert.equal(upsert.parameters,2);
});
test('La normalización de búsquedas no modifica asignaciones UPDATE',()=>{
  const update=postgresSql('UPDATE crm_contacts SET full_name=?,email=?,phone=? WHERE id=? AND email=?');
  assert.match(update.text,/SET full_name=\$1,email=\$2,phone=\$3/);
  assert.match(update.text,/WHERE id=\$4 AND fold_text\(email\)=fold_text\(\$5\)/);
  assert.equal(update.parameters,5);
});
