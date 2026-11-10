#!/usr/bin/env bash
# Backup de Wyweb: PostgreSQL (pg_dump) + MinIO (tar), con retención.
# Uso: backup.sh [--manual|--pre-restore]
set -euo pipefail
umask 077

BACKUP_DIR="/home/hermes/backups/wyweb"
RETENTION_DAYS=14
STAMP="$(date +%Y%m%d-%H%M%S-%N)"
MODE="${1:-auto}"

mkdir -p "$BACKUP_DIR"
cd /home/hermes/wyweb

# Credenciales desde .env (sin imprimirlas)
source /home/hermes/wyweb/scripts/backup-db-env.sh
if [[ "$MODE" == "--pre-restore" ]]; then STAMP="pre-restore-${STAMP}"; fi

# 1) PostgreSQL — formato custom comprimido (restorable con pg_restore)
pg_dump "$DB_CONNECTION" \
  --no-owner --format=custom --compress=6 \
  > "$BACKUP_DIR/postgres-${STAMP}.dump" 2>>"$BACKUP_DIR/error.log"

# 2) MinIO — datos de objetos (PDFs de facturas/contratos, documentos)
tar -czf "$BACKUP_DIR/minio-${STAMP}.tar.gz" -C /srv/minio data 2>>"$BACKUP_DIR/error.log"

# 3) No eliminar copias al preparar una restauración.
if [[ "$MODE" != "--pre-restore" ]]; then
# Retención: borrar los más antiguos de N días
find "$BACKUP_DIR" -name 'postgres-*.dump' -mtime +"${RETENTION_DAYS}" -delete 2>/dev/null || true
find "$BACKUP_DIR" -name 'minio-*.tar.gz' -mtime +"${RETENTION_DAYS}" -delete 2>/dev/null || true

fi

DB_SIZE="$(du -h "$BACKUP_DIR/postgres-${STAMP}.dump" | cut -f1)"
S3_SIZE="$(du -h "$BACKUP_DIR/minio-${STAMP}.tar.gz" | cut -f1)"
echo "[$(date '+%F %T')] ${MODE} OK postgres=${DB_SIZE} minio=${S3_SIZE}" >> "$BACKUP_DIR/backup.log"
echo "Backup ${MODE} completado: postgres=${DB_SIZE} minio=${S3_SIZE}"
