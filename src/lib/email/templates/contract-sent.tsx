import { Text, Link } from '@react-email/components';
import { BillingLayout, type BillingEmailProps } from './billing-layout';

export function ContractSentEmail(p: BillingEmailProps) {
  return (
    <BillingLayout title="Contrato listo para firmar" appUrl={p.appUrl}>
      <Text>El contrato {p.number} está listo para tu firma.</Text>
      <Link href={`${p.appUrl}/area-cliente/contratos`}>Firmar contrato</Link>
    </BillingLayout>
  );
}
