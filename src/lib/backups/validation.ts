import { lstat, realpath } from 'node:fs/promises';
import { join, dirname } from 'node:path';
export const BACKUP_DIR = '/home/hermes/backups/wyweb';
export function isBackupFilename(
  filename: unknown,
  extension: '.dump' | '.tar.gz' = '.dump',
): filename is string {
  return (
    typeof filename === 'string' &&
    filename.length <= 200 &&
    /^[a-zA-Z0-9][a-zA-Z0-9_-]*\.(?:dump|tar\.gz)$/.test(filename) &&
    filename.endsWith(extension)
  );
}
export function hasRestoreConfirmation(word: unknown, confirmed: unknown) {
  return word === 'RESTAURAR' && confirmed === true;
}
export async function validateBackupFile(
  filename: unknown,
  directory = BACKUP_DIR,
  extension: '.dump' | '.tar.gz' = '.dump',
) {
  if (!isBackupFilename(filename, extension)) throw new Error('Nombre de backup no válido.');
  const path = join(directory, filename);
  const info = await lstat(path);
  if (
    !info.isFile() ||
    info.isSymbolicLink() ||
    info.size === 0 ||
    dirname(await realpath(path)) !== (await realpath(directory))
  )
    throw new Error('Backup fuera de la lista permitida.');
  return path;
}
