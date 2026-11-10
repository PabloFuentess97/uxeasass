'use server';

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { revalidatePath } from 'next/cache';
import { requireStaffAdmin } from '@/lib/auth/rbac';

const execFileAsync = promisify(execFile);

export type BackupState =
  | { status: 'idle' }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string };

export async function runBackupAction(): Promise<BackupState> {
  await requireStaffAdmin();
  try {
    const { stdout } = await execFileAsync(
      'bash',
      ['/home/hermes/wyweb/scripts/backup.sh', '--manual'],
      { timeout: 300_000 },
    );
    revalidatePath('/admin/backups');
    return { status: 'success', message: stdout.trim() || 'Backup completado.' };
  } catch (e) {
    console.error('[backups] error ejecutando backup:', e);
    return {
      status: 'error',
      message: 'No se pudo completar el backup. Revisa el log del servidor.',
    };
  }
}

// La confirmación se comprueba también aquí para impedir llamadas sin el diálogo.
export async function restoreBackupAction(
  filename: string,
  confirmation?: string,
  confirmed?: boolean,
): Promise<BackupState> {
  await requireStaffAdmin();
  const { validateBackupFile, hasRestoreConfirmation } = await import('@/lib/backups/validation');
  if (!hasRestoreConfirmation(confirmation, confirmed))
    return {
      status: 'error',
      message: 'Debes escribir RESTAURAR y aceptar la segunda confirmación.',
    };
  try {
    const dump = await validateBackupFile(filename);
    // Solo asociar objetos de la misma copia; nunca elegir el tar más reciente.
    const paired = filename.startsWith('postgres-')
      ? filename.replace(/^postgres-/, 'minio-').replace(/\.dump$/, '.tar.gz')
      : null;
    let archive: string | undefined;
    if (paired) {
      try {
        archive = await validateBackupFile(paired, undefined, '.tar.gz');
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
      }
    }
    // timeout termina también los subprocesos (pg_restore/tar) si se supera el límite.
    await execFileAsync(
      'timeout',
      [
        '--signal=TERM',
        '--kill-after=5s',
        '590s',
        'bash',
        '/home/hermes/wyweb/scripts/restore-backup.sh',
        dump,
        ...(archive ? [archive] : []),
      ],
      { timeout: 600_000, killSignal: 'SIGTERM' },
    );
    revalidatePath('/admin', 'layout');
    return {
      status: 'success',
      message: `Restauración completada: PostgreSQL${archive ? ' y MinIO' : ' (sin copia MinIO asociada)'}. Se ha guardado una copia previa.`,
    };
  } catch {
    return {
      status: 'error',
      message:
        'No se pudo completar la restauración. Revisa restore.log; si empezó a restaurar, recupera la copia previa antes de continuar.',
    };
  }
}
