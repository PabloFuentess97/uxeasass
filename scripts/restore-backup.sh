#!/usr/bin/env bash
# Uso: restore-backup.sh archivo.dump [minio.tar.gz]
set -euo pipefail
umask 077
BACKUP_DIR=/home/hermes/backups/wyweb
mkdir -p "$BACKUP_DIR"
exec >>"$BACKUP_DIR/restore.log" 2>&1
trap 'echo "[$(date -Is)] ERROR: restauración incompleta; revisar copia pre-restore."' ERR
[[ $# -ge 1 && $# -le 2 ]] || { echo 'Uso: restore-backup.sh archivo.dump [minio.tar.gz]'; exit 1; }
exec 9>"$BACKUP_DIR/.restore.lock"
flock -n 9 || { echo 'Ya hay una restauración en curso.'; exit 1; }
validate_file() {
  local file="$1" extension="$2" base
  base="$(basename -- "$file")"
  [[ "$base" =~ ^[a-zA-Z0-9][a-zA-Z0-9_-]*\.(dump|tar\.gz)$ && "$base" == *"$extension" ]]
  [[ -f "$file" && -s "$file" && ! -L "$file" ]]
  [[ "$(dirname -- "$(realpath -- "$file")")" == "$(realpath -- "$BACKUP_DIR")" ]]
}
validate_file "$1" .dump || { echo 'Dump no válido.'; exit 1; }
DUMP="$(realpath -- "$1")"
if [[ $# -eq 2 ]]; then
  validate_file "$2" .tar.gz || { echo 'Archivo MinIO no válido.'; exit 1; }
  ARCHIVE="$(realpath -- "$2")"
  # Comprobar el destino antes de modificar PostgreSQL.
  [[ -d /srv/minio/data && -w /srv/minio/data && ! -L /srv/minio/data && ! -L /srv/minio ]]
  if [[ -n "$(find /srv/minio/data -type l -print -quit)" ]]; then echo 'Destino MinIO contiene enlaces simbólicos.'; exit 1; fi
  # Validar todos los miembros antes de escribir: solo data/, sin links ni traversal.
  python3 - "$ARCHIVE" <<'PY'
import sys, tarfile
from pathlib import PurePosixPath
with tarfile.open(sys.argv[1], 'r:gz') as archive:
    members = archive.getmembers()
    if not members:
        raise ValueError('Archivo vacío')
    for m in members:
        p = PurePosixPath(m.name)
        if p.is_absolute() or '..' in p.parts or not p.parts or p.parts[0] != 'data' or not (m.isfile() or m.isdir()):
            raise ValueError('Miembro MinIO no permitido')
PY
fi
source /home/hermes/wyweb/scripts/backup-db-env.sh
pg_restore --list "$DUMP" >/dev/null
# No continuar si falla cualquiera de las dos copias previas.
echo "[$(date -Is)] Inicio de restauración: $(basename -- "$DUMP")"
bash /home/hermes/wyweb/scripts/backup.sh --pre-restore
pg_restore --clean --if-exists --no-owner --exit-on-error --single-transaction -d "$DB_CONNECTION" "$DUMP"
if [[ -n "${ARCHIVE:-}" ]]; then
  tar --extract --gzip --file="$ARCHIVE" --directory=/srv/minio --no-same-owner --no-same-permissions
fi
echo "[$(date -Is)] Restauración completada."
