"""Build the academic hand-in bundle from reviewed repository documents."""

from __future__ import annotations

import hashlib
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs/entregables/MyCar_Anteproyecto_Mockups_Libro_de_Marca_2026-12-14.zip"
FILES = [
    "AGENTS.md",
    "docs/ENTREGA_LUNES_2026-12-14.md",
    "docs/ESTADO_FASES_2026-12-12.md",
    "docs/COTEJO_GUIA_FWD_2026-12-12.md",
    "docs/MATRIZ_TRAZABILIDAD_EVIDENCIA_2026-12-12.md",
    "docs/DER_DICCIONARIO_POSTGRESQL_2026-12-12.md",
    "docs/diagrams/MyCar-ER.drawio",
    "docs/adr/0001-modelo-y-proveedor-de-ia.md",
    "docs/adr/0002-que-decide-la-ia.md",
    "docs/adr/0003-donde-viven-los-datos.md",
    "docs/gobernanza/inventario-de-datos.md",
    "docs/gobernanza/registro-de-riesgos.md",
    "docs/entregables/MyCar_Anteproyecto_FWD_2026.docx",
    "docs/entregables/MyCar_Anteproyecto_FWD_2026.pdf",
    "docs/entregables/MyCar_Anteproyecto_FWD_2026-12-12.docx",
    "docs/entregables/MyCar_Anteproyecto_FWD_2026-12-12.pdf",
    "docs/entregables/MyCar_Mockups_Actuales_2026.pdf",
    "docs/entregables/MyCar_Libro_de_Marca_2026.pdf",
    "docs/entregables/MyCar_Referencia_Interfaz_Actual.png",
]


def main() -> None:
    entries = FILES + [
        path.relative_to(ROOT).as_posix()
        for folder in ("docs/adr", "docs/gobernanza")
        for path in sorted((ROOT / folder).glob("*.md"))
        if path.relative_to(ROOT).as_posix() not in FILES
    ]
    missing = [name for name in entries if not (ROOT / name).is_file()]
    if missing:
        raise SystemExit(f"Faltan archivos de entrega: {', '.join(missing)}")

    readme = (
        "MyCar - entrega academica, 14 de diciembre de 2026\n"
        "Anteproyecto original y actualizado, mockups, libro de marca, DER, "
        "trazabilidad y paquete de gobernanza.\n"
        "Consultar ESTADO_FASES y ENTREGA_LUNES para distinguir funciones "
        "probadas de trabajo pendiente.\n"
        "No incluye credenciales, datos personales ni una base de datos.\n"
    )
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(OUTPUT, "w", ZIP_DEFLATED, compresslevel=9) as archive:
        archive.writestr("LEEME.txt", readme)
        for name in entries:
            archive.write(ROOT / name, name)

    digest = hashlib.sha256(OUTPUT.read_bytes()).hexdigest()
    checksum_path = OUTPUT.with_name(OUTPUT.name + ".sha256")
    checksum_path.write_text(f"{digest}  {OUTPUT.name}\n", encoding="utf-8")
    print(f"{OUTPUT.name}: {len(entries) + 1} archivos, SHA-256 {digest}")


if __name__ == "__main__":
    main()
