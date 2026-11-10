import { Badge } from '@/components/ui/badge';
import type { Quote } from '@/lib/db/schema';

const labels = {
  draft: 'Borrador',
  sent: 'Pendiente de respuesta',
  accepted: 'Aceptado',
  rejected: 'Rechazado',
  expired: 'Caducado',
} as const;
const variants = {
  draft: 'default',
  sent: 'warning',
  accepted: 'success',
  rejected: 'danger',
  expired: 'outline',
} as const;

export function QuoteStatus({ status }: { status: Quote['status'] }) {
  return (
    <Badge variant={variants[status]} dot>
      {labels[status]}
    </Badge>
  );
}
