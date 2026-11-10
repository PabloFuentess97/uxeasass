import { Text, Link } from '@react-email/components';
import { BillingLayout, type BillingEmailProps } from './billing-layout';

export function QuoteSentEmail(p: BillingEmailProps) {
  return (
    <BillingLayout title="Tu presupuesto está listo" appUrl={p.appUrl}>
      <Text>Ya puedes revisar y aceptar el presupuesto {p.number}.</Text>
      <Link href={`${p.appUrl}/area-cliente/presupuestos`}>Revisar presupuesto</Link>
    </BillingLayout>
  );
}
