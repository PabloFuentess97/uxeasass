import { Text } from '@react-email/components';
import { BillingLayout, type BillingEmailProps, euros } from './billing-layout';

export function RenewalNoticeEmail(p: BillingEmailProps) {
  return (
    <BillingLayout title="Próxima renovación" appUrl={p.appUrl}>
      <Text>
        Tu suscripción {p.number} se renovará el {p.dueAt}. Importe previsto: {euros(p.totalCents)}.
      </Text>
    </BillingLayout>
  );
}
