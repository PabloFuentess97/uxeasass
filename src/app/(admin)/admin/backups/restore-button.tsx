'use client';

import { useId, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { restoreBackupAction, type BackupState } from './actions';

export function RestoreButton({ filename, hasMinio }: { filename: string; hasMinio: boolean }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [second, setSecond] = useState(false);
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<BackupState>({ status: 'idle' });
  function changeOpen(value: boolean) {
    if (pending) return;
    setOpen(value);
    setWord('');
    setSecond(false);
  }
  return (
    <div className="shrink-0">
      <Button size="sm" variant="secondary" onClick={() => changeOpen(true)}>
        Restaurar
      </Button>
      {state.status !== 'idle' && (
        <p className="mt-2 max-w-sm text-sm" role={state.status === 'error' ? 'alert' : 'status'}>
          {state.message}
        </p>
      )}
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent
          onEscapeKeyDown={(e) => {
            if (pending) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (pending) e.preventDefault();
          }}
        >
          <DialogTitle>
            {second ? 'Confirmación final de restauración' : 'Restaurar una copia de seguridad'}
          </DialogTitle>
          <DialogDescription>
            Esta operación DESTRUCTIVA sobrescribe los datos actuales de PostgreSQL
            {hasMinio
              ? ' y los archivos de MinIO incluidos en la copia'
              : '. No hay copia MinIO asociada: los archivos actuales se conservan'}
            . Se crea automáticamente una copia previa de PostgreSQL y MinIO antes de restaurar. Si
            esa copia falla, se cancela la operación.
          </DialogDescription>
          <p className="font-mono text-sm break-all">{filename}</p>
          {second ? (
            <p className="text-sm text-[var(--color-danger)]">
              ¿Confirmas definitivamente que deseas sobrescribir los datos actuales con esta copia?
              La aplicación puede dejar de estar disponible durante el proceso.
            </p>
          ) : (
            <div className="space-y-2">
              <label htmlFor={id} className="text-sm">
                Escribe RESTAURAR para continuar
              </label>
              <Input
                id={id}
                value={word}
                onChange={(e) => setWord(e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="secondary" disabled={pending} onClick={() => changeOpen(false)}>
              Cancelar
            </Button>
            {second ? (
              <Button
                variant="destructive"
                loading={pending}
                disabled={word !== 'RESTAURAR'}
                onClick={() =>
                  startTransition(async () => {
                    try {
                      setState(await restoreBackupAction(filename, word, true));
                    } catch {
                      setState({
                        status: 'error',
                        message:
                          'No se pudo recibir el resultado. Revisa restore.log antes de volver a intentarlo.',
                      });
                    }
                    setOpen(false);
                    setWord('');
                    setSecond(false);
                  })
                }
              >
                {pending ? 'Restaurando…' : 'Sí, sobrescribir y restaurar'}
              </Button>
            ) : (
              <Button
                variant="destructive"
                disabled={word !== 'RESTAURAR'}
                onClick={() => setSecond(true)}
              >
                Continuar a confirmación final
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
