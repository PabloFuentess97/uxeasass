import { CheckCircle2, Circle, Clock3, PauseCircle, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
export const statusLabels = {
  planned: 'Planificado',
  pending: 'Pendiente',
  in_progress: 'En curso',
  on_hold: 'En pausa',
  completed: 'Completado',
  cancelled: 'Cancelado',
};
export function ProjectStatus({ status }: { status: keyof typeof statusLabels }) {
  const Icon =
    status === 'completed'
      ? CheckCircle2
      : status === 'in_progress'
        ? Clock3
        : status === 'on_hold'
          ? PauseCircle
          : status === 'cancelled'
            ? XCircle
            : Circle;
  const variant =
    status === 'completed'
      ? 'success'
      : status === 'cancelled'
        ? 'danger'
        : status === 'on_hold'
          ? 'warning'
          : status === 'in_progress'
            ? 'info'
            : 'default';
  return (
    <Badge variant={variant}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {statusLabels[status]}
    </Badge>
  );
}
export function ProjectProgress({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-3">
      <progress
        aria-label="Hitos completados"
        max={100}
        value={value}
        className="h-2 w-full min-w-16 accent-[var(--color-accent)]"
      />
      <span className="tnum shrink-0 text-sm">{value}%</span>
    </div>
  );
}
export function projectDate(value: string | null) {
  return value
    ? new Date(`${value}T12:00:00Z`).toLocaleDateString('es-ES', { timeZone: 'UTC' })
    : 'Sin fecha';
}
