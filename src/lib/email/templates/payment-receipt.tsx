import { Text } from '@react-email/components';
import { BillingLayout, type BillingEmailProps, euros } from './billing-layout';

export function PaymentReceiptEmail(p: BillingEmailProps) {
  return (
    <BillingLayout title="Pago recibido" appUrl={p.appUrl}>
      <Text>
        Hemos recibido el pago de {euros(p.totalCents)} de la factura {p.number}. Gracias.
      </Text>
    </BillingLayout>
  );
}
