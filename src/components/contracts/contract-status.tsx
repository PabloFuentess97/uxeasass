import { Badge } from '@/components/ui/badge';
import type { Contract } from '@/lib/db/schema';

const labels = {
  draft: 'Borrador',
  sent: 'Pendiente de firma',
  signed: 'Firmado',
  declined: 'Rechazado',
  expired: 'Caducado',
} as const;
const variants = {
  draft: 'default',
  sent: 'warning',
  signed: 'success',
  declined: 'danger',
  expired: 'outline',
} as const;

export function ContractStatus({ status }: { status: Contract['status'] }) {
  return (
    <Badge variant={variants[status]} dot>
      {labels[status]}
    </Badge>
  );
}
