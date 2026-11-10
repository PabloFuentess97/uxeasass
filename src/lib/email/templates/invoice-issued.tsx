import { Text, Link } from '@react-email/components';
import { BillingLayout, type BillingEmailProps, euros } from './billing-layout';

export function InvoiceIssuedEmail(p: BillingEmailProps) {
  return (
    <BillingLayout title="Factura emitida" appUrl={p.appUrl}>
      <Text>
        Factura {p.number}: {euros(p.totalCents)}.
      </Text>
      <Text>Vencimiento: {p.dueAt ?? 'Sin fecha'}.</Text>
      {p.paymentUrl && (
        <Text>
          <Link href={p.paymentUrl}>Pagar factura</Link>
        </Text>
      )}
      {p.pdfUrl && (
        <Text>
          <Link href={p.pdfUrl}>Descargar PDF</Link>
        </Text>
      )}
    </BillingLayout>
  );
}
