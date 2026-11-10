'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import { deleteCredentialAction } from '@/app/(admin)/admin/credenciales/actions';
export function DeleteCredentialButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState('');
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          Eliminar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Eliminar credencial</DialogTitle>
        <DialogDescription>
          Dejará de estar disponible para el equipo y el cliente. La operación queda auditada.
        </DialogDescription>
        {error && <p role="alert">{error}</p>}
        <Button
          disabled={pending}
          onClick={async () => {
            setPending(true);
            try {
              const result = await deleteCredentialAction(id);
              if (result.error) setError(result.error);
              else setOpen(false);
            } catch {
              setError('Error de conexión. Inténtalo de nuevo.');
            } finally {
              setPending(false);
            }
          }}
        >
          {pending ? 'Eliminando…' : 'Confirmar eliminación'}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
