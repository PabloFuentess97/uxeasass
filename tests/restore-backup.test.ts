import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, mkdir, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  hasRestoreConfirmation,
  isBackupFilename,
  validateBackupFile,
} from '../src/lib/backups/validation';
test('whitelist solo nombres dump sin rutas ni metacaracteres', () => {
  assert.equal(isBackupFilename('postgres-20261109-030000.dump'), true);
  for (const name of [
    '../a.dump',
    '/tmp/a.dump',
    'a/b.dump',
    'a\\b.dump',
    'a.dump\0',
    'a.dump\n',
    'a;id.dump',
    '.dump',
    'a.tar.gz',
    'a.DUMP',
    '--a.dump',
    '',
    null,
  ])
    assert.equal(isBackupFilename(name), false, String(name));
});
test('exige confirmación escrita exacta y segunda confirmación', () => {
  assert.equal(hasRestoreConfirmation('RESTAURAR', true), true);
  for (const [word, second] of [
    ['restaurar', true],
    ['RESTAURAR ', true],
    ['RESTAURAR', false],
    ['RESTAURAR', 'true'],
    [undefined, true],
  ])
    assert.equal(hasRestoreConfirmation(word, second), false);
});
test('solo permite archivos existentes no vacíos; rechaza enlaces y directorios', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wyweb-restore-'));
  try {
    await writeFile(join(dir, 'ok.dump'), 'backup');
    await writeFile(join(dir, 'empty.dump'), '');
    await mkdir(join(dir, 'folder.dump'));
    await symlink(join(dir, 'ok.dump'), join(dir, 'link.dump'));
    assert.equal(await validateBackupFile('ok.dump', dir), join(dir, 'ok.dump'));
    for (const name of ['missing.dump', 'empty.dump', 'folder.dump', 'link.dump', '../ok.dump'])
      await assert.rejects(validateBackupFile(name, dir));
    await writeFile(join(dir, 'minio-test.tar.gz'), 'archive');
    assert.equal(
      await validateBackupFile('minio-test.tar.gz', dir, '.tar.gz'),
      join(dir, 'minio-test.tar.gz'),
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
