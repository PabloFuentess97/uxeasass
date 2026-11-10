import type { Metadata } from 'next';
import { readdir, stat as fsStat } from 'node:fs/promises';
import { join } from 'node:path';
import { Database, HardDrive, Info } from 'lucide-react';
import { requireStaffAdmin } from '@/lib/auth/rbac';
import { BackupButton } from './backup-button';
import { RestoreButton } from './restore-button';
import { validateBackupFile } from '@/lib/backups/validation';

export const metadata: Metadata = {
  title: 'Backups · Backoffice',
  robots: { index: false, follow: false },
};

const BACKUP_DIR = '/home/hermes/backups/wyweb';

type BackupFile = { name: string; size: number; mtime: Date };

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(d: Date): string {
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

async function listBackups(): Promise<BackupFile[]> {
  try {
    const files = await readdir(BACKUP_DIR);
    const items: BackupFile[] = [];
    for (const f of files) {
      if (!f.endsWith('.dump') && !f.endsWith('.tar.gz')) continue;
      try {
        await validateBackupFile(f, BACKUP_DIR, f.endsWith('.dump') ? '.dump' : '.tar.gz');
      } catch {
        continue;
      }
      const s = await fsStat(join(BACKUP_DIR, f));
      items.push({ name: f, size: s.size, mtime: s.mtime });
    }
    return items.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
  } catch {
    return [];
  }
}

export default async function BackupsPage() {
  await requireStaffAdmin();
  const backups = await listBackups();
  const postgres = backups.filter((b) => b.name.endsWith('.dump'));
  const minio = backups.filter((b) => b.name.startsWith('minio-'));

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--color-fg-strong)]">
          Backups
        </h1>
        <p className="mt-1 text-sm text-[var(--color-fg-muted)]">
          Copias de seguridad de la base de datos (PostgreSQL) y de los archivos (MinIO). Automático
          cada día a las 03:00, retención de 14 días.
        </p>
      </header>

      <section className="mb-8 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-sm text-[var(--color-fg-muted)]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <p className="leading-relaxed">
              El backup manual se ejecuta ahora mismo y guarda un punto adicional a los automáticos.
              Antes de restaurar se crea automáticamente una copia previa del estado actual.
            </p>
          </div>
          <BackupButton />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-[var(--color-fg-strong)]">
            <Database className="h-4 w-4" strokeWidth={1.5} />
            Base de datos
          </h2>
          {postgres.length === 0 ? (
            <p className="text-sm text-[var(--color-fg-subtle)]">Sin backups todavía.</p>
          ) : (
            <ul className="space-y-2">
              {postgres.slice(0, 10).map((b) => (
                <li
                  key={b.name}
                  className="flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <span className="font-mono text-xs break-all text-[var(--color-fg-muted)]">
                    {b.name}
                  </span>
                  <span className="tnum shrink-0 text-[var(--color-fg-subtle)]">
                    {formatBytes(b.size)} · {formatDate(b.mtime)}
                  </span>
                  <RestoreButton
                    filename={b.name}
                    hasMinio={
                      b.name.startsWith('postgres-') &&
                      backups.some(
                        (file) =>
                          file.name ===
                          b.name.replace(/^postgres-/, 'minio-').replace(/\.dump$/, '.tar.gz'),
                      )
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-[var(--color-fg-strong)]">
            <HardDrive className="h-4 w-4" strokeWidth={1.5} />
            Archivos (MinIO)
          </h2>
          {minio.length === 0 ? (
            <p className="text-sm text-[var(--color-fg-subtle)]">Sin backups todavía.</p>
          ) : (
            <ul className="space-y-2">
              {minio.slice(0, 10).map((b) => (
                <li
                  key={b.name}
                  className="flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <span className="font-mono text-xs break-all text-[var(--color-fg-muted)]">
                    {b.name}
                  </span>
                  <span className="tnum shrink-0 text-[var(--color-fg-subtle)]">
                    {formatBytes(b.size)} · {formatDate(b.mtime)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
