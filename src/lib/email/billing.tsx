import 'server-only';
import { render } from '@react-email/render';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { customers, invoices } from '@/lib/db/schema';
import { env } from '@/lib/env';
import { getPresignedGetUrl } from '@/lib/storage/presigned';
import { sendEmail } from './index';
import { bestEffort } from './best-effort';
import { InvoiceIssuedEmail } from './templates/invoice-issued';
import { PaymentReceiptEmail } from './templates/payment-receipt';
import { PaymentReminderEmail } from './templates/payment-reminder';
import { QuoteSentEmail } from './templates/quote-sent';
import { ContractSentEmail } from './templates/contract-sent';

export async function notifyInvoice(id: string, kind: 'issued' | 'paid' | 'reminder') {
  await bestEffort(`email:invoice:${kind}`, async () => {
    if (!env.RESEND_API_KEY) return;
    const [row] = await db
      .select({ invoice: invoices, email: customers.emailBilling })
      .from(invoices)
      .innerJoin(customers, eq(customers.id, invoices.customerId))
      .where(eq(invoices.id, id));
    if (!row) return;
    let pdfUrl: string | null = `${env.NEXT_PUBLIC_APP_URL}/api/facturas/${id}/pdf`;
    if (kind === 'issued' && row.invoice.pdfStorageKey) {
      await bestEffort('email:pdf', async () => {
        pdfUrl = await getPresignedGetUrl(row.invoice.pdfStorageKey!, {
          expiresIn: 604800,
          filename: `${row.invoice.number}.pdf`,
          contentType: 'application/pdf',
        });
      });
    }
    const props = { ...row.invoice, appUrl: env.NEXT_PUBLIC_APP_URL, pdfUrl };
    const template =
      kind === 'paid' ? (
        <PaymentReceiptEmail {...props} />
      ) : kind === 'reminder' ? (
        <PaymentReminderEmail {...props} />
      ) : (
        <InvoiceIssuedEmail {...props} />
      );
    const subject =
      kind === 'paid'
        ? 'Pago recibido'
        : kind === 'reminder'
          ? 'Factura vencida'
          : 'Factura emitida';
    await sendEmail({
      to: row.email,
      subject: `${subject} · ${row.invoice.number}`,
      html: await render(template),
    });
  });
}

export async function notifyDocument(
  customerId: string,
  number: string,
  kind: 'quote' | 'contract',
) {
  await bestEffort(`email:${kind}`, async () => {
    if (!env.RESEND_API_KEY) return;
    const [customer] = await db
      .select({ email: customers.emailBilling })
      .from(customers)
      .where(eq(customers.id, customerId));
    if (!customer) return;
    const props = { number, appUrl: env.NEXT_PUBLIC_APP_URL };
    await sendEmail({
      to: customer.email,
      subject: `${kind === 'quote' ? 'Presupuesto disponible' : 'Contrato para firmar'} · ${number}`,
      html: await render(
        kind === 'quote' ? <QuoteSentEmail {...props} /> : <ContractSentEmail {...props} />,
      ),
    });
  });
}
