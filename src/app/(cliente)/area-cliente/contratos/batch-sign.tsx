'use client';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { AlertCircle, CheckCircle2, PenLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { signContractsBatchAction } from './actions';
export function BatchSign({
  contracts,
}: {
  contracts: { id: string; title: string; number: string }[];
}) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof signContractsBatchAction>> | null>(
    null,
  );
  const [pending, startTransition] = useTransition();
  const [consent, setConsent] = useState(false);
  if (contracts.length < 2 && !result) return null;
  return (
    <section className="mb-6 grid gap-3 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      {contracts.length >= 2 && (
        <>
          <p className="flex items-center gap-2 font-semibold">
            <PenLine className="h-5 w-5 text-[var(--color-accent)]" />
            Tienes {contracts.length} contratos pendientes de firma
          </p>
          <Dialog>
            <DialogTrigger asChild>
              <Button className="w-fit">Firmar todos</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
              <DialogTitle>Firmar todos los contratos</DialogTitle>
              <DialogDescription>
                Revisa los contratos antes de aceptar. Tu nombre y consentimiento se aplicarán a
                todos los contratos de esta lista.
              </DialogDescription>
              <ul className="grid gap-2 text-sm">
                {contracts.map((c) => (
                  <li key={c.id}>
                    <Link
                      className="text-[var(--color-accent)] underline"
                      href={`/area-cliente/contratos/${c.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {c.number} · {c.title} (abre en otra pestaña)
                    </Link>
                  </li>
                ))}
              </ul>
              <form
                className="grid gap-4"
                action={(form) =>
                  startTransition(async () => {
                    setResult(
                      await signContractsBatchAction(
                        contracts.map((c) => c.id),
                        String(form.get('name') || ''),
                        form.get('consent') === 'on',
                      ),
                    );
                  })
                }
              >
                <label className="grid gap-1 text-sm">
                  Nombre completo
                  <Input
                    name="name"
                    autoComplete="name"
                    required
                    minLength={3}
                    maxLength={200}
                    disabled={pending}
                  />
                </label>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="consent"
                    required
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    disabled={pending}
                    className="mt-1"
                  />
                  He leído y acepto los términos de todos los contratos
                </label>
                <Button type="submit" disabled={pending || !consent}>
                  {pending ? 'Firmando contratos…' : 'Firmar todos'}
                </Button>
              </form>
              {result && <BatchResult result={result} contracts={contracts} />}
            </DialogContent>
          </Dialog>
        </>
      )}
      {result && <BatchResult result={result} contracts={contracts} />}
    </section>
  );
}
function BatchResult({
  result,
  contracts,
}: {
  result: Awaited<ReturnType<typeof signContractsBatchAction>>;
  contracts: { id: string; title: string; number: string }[];
}) {
  return (
    <div
      role="status"
      className={`grid gap-2 text-sm ${result.status === 'error' || result.summary.failed ? 'text-[var(--color-warning)]' : 'text-[var(--color-success)]'}`}
    >
      <p className="flex items-center gap-2">
        {result.status === 'error' || result.summary.failed ? (
          <AlertCircle className="h-4 w-4 shrink-0" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0" />
        )}
        {result.status === 'error'
          ? result.message
          : `${result.summary.signed} contratos firmados; ${result.summary.failed} sin firmar.`}
      </p>
      {result.status === 'success' && (
        <ul>
          {result.summary.failures.map((f) => (
            <li key={f.id}>
              {contracts.find((c) => c.id === f.id)?.number || f.id}: {f.reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
