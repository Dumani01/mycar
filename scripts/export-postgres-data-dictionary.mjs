import pg from 'pg';
import { readFileSync, writeFileSync } from 'node:fs';

const env = process.env;
const schema = env.SUPABASE_DB_SCHEMA || 'mycar';
if (!/^[a-z][a-z0-9_]{0,62}$/.test(schema)) {
  throw new Error('SUPABASE_DB_SCHEMA is invalid');
}
if (!env.SUPABASE_DB_HOST || !env.SUPABASE_DB_USER || !env.SUPABASE_DB_PASSWORD || !env.SUPABASE_DB_CA_FILE) {
  throw new Error('PostgreSQL connection and CA variables are required');
}

const meanings = {
  ai_executions: 'Ejecuciones del asistente y control agregado de uso.',
  appointment_changes: 'Peticiones del propietario para cancelar o reprogramar una cita.',
  appointments: 'Versiones de las citas y decisiones del taller.',
  audit_events: 'Eventos de auditoría con actor y entidad afectada.',
  auth_sessions: 'Sesiones revocables asociadas a la autenticación.',
  bug_reports: 'Reportes de errores y su revisión administrativa.',
  consents: 'Aceptaciones y revocaciones de políticas por usuario.',
  crm_activities: 'Notas y tareas de seguimiento de contactos del CRM.',
  crm_contacts: 'Contactos y prospectos del taller.',
  currencies: 'Monedas soportadas.',
  estimate_lines: 'Partidas históricas de una versión de presupuesto.',
  estimates: 'Presupuestos versionados de una solicitud.',
  integration_logs: 'Resultado de llamadas a servicios externos.',
  maintenance_records: 'Resumen de mantenimiento generado al cerrar una orden.',
  marketplace_listings: 'Anuncios de vehículos publicados por sus vendedores.',
  marketplace_photos: 'Fotografías almacenadas para un anuncio del marketplace.',
  mileage_readings: 'Lecturas fechadas de kilometraje de un vehículo.',
  notifications: 'Avisos internos destinados a usuarios.',
  password_reset_tokens: 'Tokens de recuperación almacenados como hash.',
  policy_versions: 'Versiones del texto y la política de privacidad/términos.',
  privacy_requests: 'Solicitudes de acceso, rectificación o baja y su revisión.',
  rag_chunks: 'Fragmentos de documentos recuperables por el asistente.',
  rag_documents: 'Fuentes documentales y revisión para recuperación RAG.',
  rag_retrievals: 'Registro mínimo de recuperaciones de fuentes del RAG.',
  roles: 'Catálogo de roles.',
  service_catalog: 'Catálogo de servicios del taller.',
  service_prices: 'Precio de catálogo por servicio y moneda.',
  service_requests: 'Solicitudes de servicio asociadas a usuario y vehículo.',
  supplement_lines: 'Partidas de un presupuesto adicional a una orden.',
  user_roles: 'Asignación de roles a usuarios.',
  users: 'Cuentas y datos de identidad del sistema.',
  vehicles: 'Vehículos registrados por cuenta.',
  work_order_checks: 'Comprobaciones realizadas durante una orden.',
  work_order_supplements: 'Versiones de adicionales sujetas a decisión del propietario.',
  work_orders: 'Órdenes de trabajo autorizadas por presupuesto.',
  workflow_executions: 'Registro idempotente de ejecuciones de workflows.',
};

const escapeMarkdown = (value) => String(value ?? '')
  .replaceAll('|', '\\|')
  .replaceAll('`', '\\`')
  .replaceAll('\n', ' ');

const client = new pg.Client({
  host: env.SUPABASE_DB_HOST,
  port: Number(env.SUPABASE_DB_PORT || 5432),
  user: env.SUPABASE_DB_USER,
  password: env.SUPABASE_DB_PASSWORD,
  database: env.SUPABASE_DB_NAME || 'postgres',
  ssl: { rejectUnauthorized: true, ca: readFileSync(env.SUPABASE_DB_CA_FILE, 'utf8') },
  connectionTimeoutMillis: 12_000,
  application_name: 'mycar_schema_dictionary',
});

await client.connect();
try {
  await client.query('BEGIN TRANSACTION READ ONLY');
  const columns = (await client.query(`
    SELECT t.relname AS table_name, a.attname AS column_name,
      pg_catalog.format_type(a.atttypid, a.atttypmod) AS type,
      NOT a.attnotnull AS nullable,
      pg_catalog.pg_get_expr(d.adbin, d.adrelid) AS default_value,
      a.attnum AS ordinal
    FROM pg_class t
    JOIN pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_attribute a ON a.attrelid = t.oid
    LEFT JOIN pg_attrdef d ON d.adrelid = t.oid AND d.adnum = a.attnum
    WHERE n.nspname = $1 AND t.relkind = 'r'
      AND a.attnum > 0 AND NOT a.attisdropped
    ORDER BY t.relname, a.attnum
  `, [schema])).rows;

  const tables = (await client.query(`
    SELECT t.relname AS table_name, t.relrowsecurity AS rls
    FROM pg_class t JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = $1 AND t.relkind = 'r'
    ORDER BY t.relname
  `, [schema])).rows;

  const constraints = (await client.query(`
    SELECT t.relname AS table_name, con.conname AS name, con.contype AS kind,
      pg_catalog.pg_get_constraintdef(con.oid, true) AS definition,
      con.conkey AS columns
    FROM pg_constraint con
    JOIN pg_class t ON t.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = $1
    ORDER BY t.relname, con.contype, con.conname
  `, [schema])).rows;

  const uniqueIndexes = (await client.query(`
    SELECT t.relname AS table_name, ix.relname AS index_name,
      pg_catalog.pg_get_indexdef(ix.oid) AS definition
    FROM pg_class t
    JOIN pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_index i ON i.indrelid = t.oid
    JOIN pg_class ix ON ix.oid = i.indexrelid
    WHERE n.nspname = $1 AND i.indisunique AND NOT i.indisprimary
    ORDER BY t.relname, ix.relname
  `, [schema])).rows;

  const counts = {
    tables: tables.length,
    columns: columns.length,
    primaryKeys: constraints.filter((row) => row.kind === 'p').length,
    foreignKeys: constraints.filter((row) => row.kind === 'f').length,
    checks: constraints.filter((row) => row.kind === 'c').length,
    uniqueIndexes: uniqueIndexes.length,
    rlsTables: tables.filter((row) => row.rls).length,
  };

  const lines = [
    '# MyCar — diccionario técnico del esquema PostgreSQL',
    '',
    `**Corte:** 12 de diciembre de 2026 · **Esquema consultado:** \`${schema}\` en Supabase PostgreSQL.`,
    '',
    'Esta referencia describe el esquema activo consultado en modo de solo lectura: no se seleccionaron filas de cuentas, vehículos, contactos, anuncios ni historiales. Los usos de cada tabla complementan el detalle semántico histórico de [DER_DICCIONARIO.md](DER_DICCIONARIO.md).',
    '',
    '## Resumen verificado',
    '',
    '| Elemento | Resultado |',
    '| --- | ---: |',
    `| Tablas | ${counts.tables} |`,
    `| Columnas | ${counts.columns} |`,
    `| Claves primarias | ${counts.primaryKeys} |`,
    `| Claves foráneas | ${counts.foreignKeys} |`,
    `| Restricciones CHECK | ${counts.checks} |`,
    `| Índices únicos adicionales | ${counts.uniqueIndexes} |`,
    `| Tablas con RLS habilitada | ${counts.rlsTables}/${counts.tables} |`,
    '',
    `La migración PostgreSQL y el diagrama [MyCar-ER.drawio](diagrams/MyCar-ER.drawio) contienen las ${counts.tables} entidades. Esta hoja documenta tipos, nulabilidad, valores por defecto, claves y restricciones del esquema activo; el modelo no implica que integraciones externas estén disponibles en producción.`,
    '',
    '## Entidades y columnas',
    '',
    'Clave: **PK** primaria, **FK** foránea; unicidad y validaciones aparecen en las restricciones de cada tabla.',
    '',
  ];

  for (const table of tables) {
    const name = table.table_name;
    const tableColumns = columns.filter((row) => row.table_name === name);
    const tableConstraints = constraints.filter((row) => row.table_name === name);
    const keyRoles = new Map();

    for (const constraint of tableConstraints) {
      if (!['p', 'f', 'u'].includes(constraint.kind)) continue;
      for (const ordinal of constraint.columns || []) {
        const column = tableColumns.find((row) => Number(row.ordinal) === Number(ordinal));
        if (!column) continue;
        const key = constraint.kind === 'p' ? 'PK' : constraint.kind === 'f' ? 'FK' : 'UNIQUE';
        keyRoles.set(column.column_name, [...(keyRoles.get(column.column_name) || []), key]);
      }
    }

    lines.push(
      `### \`${name}\``,
      '',
      `_${meanings[name] || 'Entidad del sistema.'}_`,
      '',
      '| Columna | Tipo PostgreSQL | Nulo | Default | Clave |',
      '| --- | --- | :---: | --- | --- |',
    );

    for (const column of tableColumns) {
      const keys = [...new Set(keyRoles.get(column.column_name) || [])].join(', ') || '—';
      const defaultValue = column.default_value ? escapeMarkdown(column.default_value) : '—';
      lines.push(`| \`${escapeMarkdown(column.column_name)}\` | \`${escapeMarkdown(column.type)}\` | ${column.nullable ? 'Sí' : 'No'} | ${defaultValue} | ${keys} |`);
    }

    const relevant = tableConstraints.filter((row) => ['p', 'f', 'u', 'c'].includes(row.kind));
    if (relevant.length) {
      lines.push('', '**Restricciones:**');
      for (const constraint of relevant) {
        const kind = constraint.kind === 'p' ? 'PK' : constraint.kind === 'f' ? 'FK' : constraint.kind === 'u' ? 'UNIQUE' : 'CHECK';
        lines.push(`- \`${escapeMarkdown(constraint.name)}\` (${kind}): \`${escapeMarkdown(constraint.definition)}\``);
      }
    }

    const additionalIndexes = uniqueIndexes.filter((row) => row.table_name === name);
    if (additionalIndexes.length) {
      lines.push('', '**Índices únicos adicionales:**');
      for (const index of additionalIndexes) {
        lines.push(`- \`${escapeMarkdown(index.index_name)}\`: \`${escapeMarkdown(index.definition)}\``);
      }
    }
    lines.push('');
  }

  lines.push(
    '## Relaciones',
    '',
    `Las relaciones se documentan en las restricciones **FK** junto a cada tabla y en el diagrama ER. El esquema consultado declara ${counts.foreignKeys} claves foráneas; cada FK referencia una fila y permite cero o varias filas relacionadas del lado dependiente, salvo restricciones de unicidad adicionales.`,
    '',
    '## Límite del documento',
    '',
    'El diccionario es un corte del esquema consultado. Cambios futuros requieren regenerarlo; no representa contenido de filas ni demuestra por sí solo la autorización de las rutas, los respaldos o la operación pública.',
    '',
  );

  const output = 'docs/DER_DICCIONARIO_POSTGRESQL_2026-12-12.md';
  writeFileSync(output, lines.join('\n'), 'utf8');
  console.log(JSON.stringify({ output, ...counts }));
  await client.query('ROLLBACK');
} finally {
  await client.end();
}
