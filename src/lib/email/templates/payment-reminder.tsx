import { Text, Link } from '@react-email/components';
import { BillingLayout, type BillingEmailProps, euros } from './billing-layout';

export function PaymentReminderEmail(p: BillingEmailProps) {
  return (
    <BillingLayout title="Recordatorio de factura vencida" appUrl={p.appUrl}>
      <Text>
        La factura {p.number}, de {euros(p.totalCents)}, venció el {p.dueAt}. Si ya has pagado,
        contacta con nosotros.
      </Text>
      {p.paymentUrl && <Link href={p.paymentUrl}>Pagar factura</Link>}
    </BillingLayout>
  );
}
