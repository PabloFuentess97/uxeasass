'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2, DatabaseBackup, Loader2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { runBackupAction, type BackupState } from './actions';

export function BackupButton() {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<BackupState>({ status: 'idle' });

  function run() {
    startTransition(async () => {
      const result = await runBackupAction();
      setState(result);
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        type="button"
        variant="primary"
        size="md"
        onClick={run}
        disabled={pending}
        loading={pending}
      >
        {!pending && <DatabaseBackup className="h-4 w-4" strokeWidth={1.5} />}
        {pending ? 'Haciendo backup…' : 'Hacer backup ahora'}
      </Button>
      {state.status === 'success' && (
        <p
          role="status"
          className="flex items-center gap-1.5 text-xs text-[var(--color-success)]"
        >
          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          {state.message}
        </p>
      )}
      {state.status === 'error' && (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-xs text-[var(--color-danger)]"
        >
          <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
          {state.message}
        </p>
      )}
    </div>
  );
}
