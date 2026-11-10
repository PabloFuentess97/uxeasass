'use client';
import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { FormFeedback, FormField, FormSection, SubmitButton } from '@/components/ui/form-parts';
import {
  saveProjectAction,
  saveMilestoneAction,
} from '@/app/(admin)/admin/proyectos/actions';
import { projectStatuses, milestoneStatuses } from '@/lib/projects/logic';
import { statusLabels } from './status';
import type { projects, milestones } from '@/lib/db/schema';

type Props = {
  project?: typeof projects.$inferSelect;
  milestone?: typeof milestones.$inferSelect;
  projectId?: string;
  customers?: Array<{ id: string; legalName: string }>;
};

export function ProjectForm({ project, milestone, projectId, customers }: Props) {
  const isMilestone = !!projectId;
  const [state, action, pending] = useActionState(
    isMilestone ? saveMilestoneAction : saveProjectAction,
    { status: 'idle' },
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const item = isMilestone ? milestone : project;
  const fieldErrors = state.status === 'error' ? state.fieldErrors : undefined;
  const statusOptions = isMilestone ? milestoneStatuses : projectStatuses;

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      {item && <input type="hidden" name="id" value={item.id} />}
      {projectId && <input type="hidden" name="projectId" value={projectId} />}

      <FormSection title={isMilestone ? 'Hito' : 'Proyecto'}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {!isMilestone && (
            <FormField
              id="customerId"
              label="Cliente"
              required
              error={fieldErrors?.customerId}
              className="md:col-span-2"
            >
              <Select name="customerId" defaultValue={project?.customerId ?? ''} required>
                <SelectTrigger id="customerId">
                  <SelectValue placeholder="Selecciona un cliente" />
                </SelectTrigger>
                <SelectContent>
                  {customers?.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.legalName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          )}

          <FormField
            id="name"
            label="Nombre"
            required
            error={fieldErrors?.name}
            className="md:col-span-2"
          >
            <Input
              id="name"
              name="name"
              required
              defaultValue={item?.name ?? ''}
              invalid={!!fieldErrors?.name}
              placeholder={isMilestone ? 'Ej. Diseño aprobado' : 'Ej. Tienda online'}
            />
          </FormField>

          <FormField
            id="description"
            label="Descripción"
            error={fieldErrors?.description}
            className="md:col-span-2"
          >
            <Textarea
              id="description"
              name="description"
              rows={3}
              defaultValue={item?.description ?? ''}
              invalid={!!fieldErrors?.description}
            />
          </FormField>

          <FormField id="status" label="Estado" error={fieldErrors?.status}>
            <Select
              name="status"
              defaultValue={item?.status ?? (isMilestone ? 'pending' : 'planned')}
            >
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map((s) => (
                  <SelectItem key={s} value={s}>
                    {statusLabels[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          {!isMilestone && (
            <FormField id="startDate" label="Fecha de inicio" error={fieldErrors?.startDate}>
              <Input
                id="startDate"
                name="startDate"
                type="date"
                defaultValue={project?.startDate ?? ''}
                invalid={!!fieldErrors?.startDate}
                className="font-mono"
              />
            </FormField>
          )}

          <FormField id="dueDate" label="Fecha de entrega" error={fieldErrors?.dueDate}>
            <Input
              id="dueDate"
              name="dueDate"
              type="date"
              defaultValue={item?.dueDate ?? ''}
              invalid={!!fieldErrors?.dueDate}
              className="font-mono"
            />
          </FormField>

          {isMilestone && (
            <FormField id="sortOrder" label="Orden" error={fieldErrors?.sortOrder}>
              <Input
                id="sortOrder"
                name="sortOrder"
                type="number"
                defaultValue={milestone?.sortOrder ?? 0}
                invalid={!!fieldErrors?.sortOrder}
                className="font-mono tnum"
              />
            </FormField>
          )}
        </div>
      </FormSection>

      <FormFeedback status={state.status} message={state.message} />

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton
          loadingLabel="Guardando…"
          icon={null}
        >
          {item
            ? 'Guardar cambios'
            : isMilestone
              ? 'Añadir hito'
              : 'Crear proyecto'}
        </SubmitButton>
        {item && (
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => setConfirmDelete(!confirmDelete)}
          >
            Eliminar {isMilestone ? 'hito' : 'proyecto'}
          </Button>
        )}
      </div>

      {confirmDelete && (
        <div className="flex flex-col gap-3 rounded-[var(--radius-3)] border border-[var(--color-danger)] bg-[color-mix(in_oklab,var(--color-danger)_6%,var(--color-surface))] p-4">
          <p className="text-sm text-[var(--color-fg)]">
            ¿Confirmas que quieres eliminar{' '}
            {isMilestone ? 'este hito' : 'este proyecto y ocultarlo del área cliente'}?
          </p>
          <div className="flex gap-3">
            <Button type="submit" name="intent" value="delete" formNoValidate disabled={pending}>
              Confirmar eliminación
            </Button>
            <Button type="button" variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
