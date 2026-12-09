if(process.env.DB_DRIVER==='postgres')await import('../database/tests/verify_postgres_schema.mjs');
else await import('../database/tests/verify_schema.mjs');
