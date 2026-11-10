'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import { revealCredentialAction } from './actions';

export function RevealButton({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const generation = useRef(0);
  useEffect(
    () => () => {
      generation.current++;
    },
    [],
  );
  const changeOpen = useCallback(
    (next: boolean) => {
      generation.current++;
      setOpen(next);
      setSecret(null);
      setMessage('');
      setPending(false);
      if (next) {
        const request = generation.current;
        setPending(true);
        void revealCredentialAction(id)
          .then((result) => {
            if (generation.current !== request) return;
            if ('secret' in result) setSecret(result.secret);
            else setMessage(result.error);
          })
          .catch(() => {
            if (generation.current === request)
              setMessage('Error de conexión. Cierra el diálogo y vuelve a intentarlo.');
          })
          .finally(() => {
            if (generation.current === request) setPending(false);
          });
      }
    },
    [id],
  );
  useEffect(() => {
    if (!open) return;
    const timeout = setTimeout(() => changeOpen(false), 60_000);
    const hide = () => {
      if (document.hidden) changeOpen(false);
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [open, changeOpen]);
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          Revelar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
        <DialogTitle>{name}</DialogTitle>
        <DialogDescription>
          Esta consulta queda auditada. El secreto se oculta al cerrar, cambiar de pestaña o tras un
          minuto.
        </DialogDescription>
        {pending && <p role="status">Descifrando…</p>}
        {secret !== null && (
          <>
            <pre className="rounded-[var(--radius-2)] bg-[var(--color-bg-subtle)] p-4 break-all whitespace-pre-wrap text-[var(--color-fg-strong)]">
              {secret}
            </pre>
            <Button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(secret);
                  setMessage('Copiado al portapapeles.');
                } catch {
                  setMessage('No se pudo copiar. Selecciona el secreto y cópialo manualmente.');
                }
              }}
            >
              Copiar
            </Button>
          </>
        )}
        {message && <p role="status">{message}</p>}
      </DialogContent>
    </Dialog>
  );
}
