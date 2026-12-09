# PostgreSQL de MyCar

Las migraciones de este directorio corresponden a Supabase/PostgreSQL. Las migraciones históricas MySQL 001–012 permanecen en `database/migrations/` para restauración y trazabilidad; no ejecutarlas como SQL PostgreSQL.

Destino autorizado: organización MyCar, proyecto MyCar (`qfftntgoawrglvxdwcts`). Ver [procedimiento y estado](../docs/MIGRACION_SUPABASE_2026-12-09.md).

La base funcional se mantiene en el esquema privado `mycar`, sin acceso Data API público. El servidor Express conserva autenticación/roles/propiedad. La configuración y copias de datos no se incluyen en Git.

Las migraciones se nombran mediante `npx --yes supabase@3.5.0 migration new <nombre>`. No aplicar una línea de base sobre una base ya poblada. El importador se detiene si el destino está inicializado.
