from __future__ import annotations

import hashlib
import io
import subprocess
import tarfile
import zipfile
from datetime import datetime, timezone
from pathlib import PurePosixPath

OUTPUT = PurePosixPath("docs/entregables/MyCar_Codigo_Fuente_2026-12-14.zip")
SIDECAR = OUTPUT.with_suffix(".zip.sha256")
ALLOWED_ENV = {".env.example", ".env.postgres.example"}
EXCLUDED_PARTS = {
    ".git", ".codex", ".impeccable", ".migration-private", "node_modules",
    "dist", "frontend/public/assets", ".mysql-test", "supabase/.temp", "docs/qa",
}
EXCLUDED_SUFFIXES = {".sqlite", ".sqlite3", ".db", ".dump", ".bak", ".log", ".key", ".p12", ".pfx"}


def safe(path: PurePosixPath) -> bool:
    value = path.as_posix()
    if value == OUTPUT.as_posix() or value == SIDECAR.as_posix():
        return False
    if any(part in EXCLUDED_PARTS for part in path.parts):
        return False
    if any(value.startswith(part + "/") for part in EXCLUDED_PARTS):
        return False
    name = path.name.lower()
    if name.startswith(".env") and name not in ALLOWED_ENV:
        return False
    if any(name.endswith(suffix) for suffix in EXCLUDED_SUFFIXES):
        return False
    if name.startswith(("secret", "credential", "token-export", "mysql-snapshot")):
        return False
    return True


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def main() -> None:
    head = subprocess.run(["git", "rev-parse", "HEAD"], check=True, capture_output=True, text=True).stdout.strip()
    branch = subprocess.run(["git", "branch", "--show-current"], check=True, capture_output=True, text=True).stdout.strip()
    archive = subprocess.run(["git", "archive", "--format=tar", "HEAD"], check=True, capture_output=True).stdout
    entries: list[tuple[str, bytes]] = []
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:") as tar:
        for member in tar.getmembers():
            path = PurePosixPath(member.name)
            if not member.isfile() or not safe(path):
                continue
            file_obj = tar.extractfile(member)
            if file_obj is None:
                continue
            entries.append((path.as_posix(), file_obj.read()))

    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    info = (
        "MyCar source handoff\n"
        f"Created: {timestamp}\n"
        f"Git branch: {branch}\n"
        f"Git commit: {head}\n"
        "Contains tracked source and documented deliverables from this commit.\n"
        "Local credentials, user data, database backups, node_modules, and QA scratch data are excluded.\n"
    ).encode("utf-8")
    entries.append(("PACKAGE_INFO.txt", info))
    manifest = "".join(f"{sha256(data)}  MyCar/{path}\n" for path, data in sorted(entries)).encode("utf-8")
    entries.append(("MANIFEST.sha256", manifest))

    output_path = OUTPUT.as_posix()
    with zipfile.ZipFile(output_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for path, data in sorted(entries):
            zf.writestr(f"MyCar/{path}", data)
    zip_data = open(output_path, "rb").read()
    digest = sha256(zip_data)
    open(SIDECAR.as_posix(), "w", encoding="ascii", newline="\n").write(f"{digest}  {OUTPUT.name}\n")
    with zipfile.ZipFile(output_path) as zf:
        broken = zf.testzip()
        if broken:
            raise SystemExit(f"Invalid archive member: {broken}")
    print(f"archive={output_path}")
    print(f"tracked_files={len(entries)-2}")
    print(f"zip_bytes={len(zip_data)}")
    print(f"sha256={digest}")
    print(f"source_commit={head}")
    print(f"manifest_entries={len(entries)-1}")


if __name__ == "__main__":
    main()
