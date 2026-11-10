import 'server-only';
import { quoteTotals } from './totals';
import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { invoicePdfStyles as styles } from '@/lib/billing/pdf-template';
import type { Quote, QuoteItem, Customer, Settings } from '@/lib/db/schema';
import { getS3Client } from '@/lib/storage/s3';
import { StorageNotConfiguredError } from '@/lib/storage/presigned';
import { formatEuros } from '@/lib/utils';

type Input = { quote: Quote; customer: Customer; items: QuoteItem[]; settings: Settings };
const date = (value: string | Date | null) =>
  value
    ? new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(value),
      )
    : 'Sin especificar';

export async function renderQuotePdf({ quote, customer, items, settings }: Input): Promise<Buffer> {
  return renderToBuffer(
    <Document title={quote.title} author={settings.companyLegalName} language="es-ES">
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brandTitle}>{settings.companyLegalName}</Text>
            <Text style={styles.partyLine}>CIF {settings.companyCif}</Text>
            <Text style={styles.partyLine}>{settings.companyAddressLine1}</Text>
            {settings.companyAddressLine2 && (
              <Text style={styles.partyLine}>{settings.companyAddressLine2}</Text>
            )}
            <Text style={styles.partyLine}>
              {settings.companyPostalCode} {settings.companyCity} · {settings.companyProvince} ·{' '}
              {settings.companyCountry}
            </Text>
            <Text style={styles.partyLine}>
              {settings.companyEmail} {settings.companyPhone}
            </Text>
          </View>
          <Text style={styles.invoiceNumber}>{quote.number}</Text>
        </View>
        <Text style={styles.brandTitle}>{quote.title}</Text>
        <View style={styles.parties}>
          <View style={styles.partyBox}>
            <Text style={styles.partyLabel}>Cliente</Text>
            <Text style={styles.partyName}>{customer.legalName}</Text>
            <Text style={styles.partyLine}>CIF {customer.cif}</Text>
            <Text style={styles.partyLine}>{customer.addressLine1}</Text>
            {customer.addressLine2 && <Text style={styles.partyLine}>{customer.addressLine2}</Text>}
            <Text style={styles.partyLine}>
              {customer.postalCode} {customer.city} · {customer.province} · {customer.country}
            </Text>
          </View>
          <View style={styles.partyBox}>
            <Text style={styles.partyLabel}>Fechas</Text>
            <Text style={styles.partyLine}>Hasta: {date(quote.validUntil)}</Text>
          </View>
        </View>
        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.tableHeaderCell, { flex: 3 }]}>Descripción</Text>
            <Text style={[styles.tableHeaderCell, styles.cellQty]}>Cantidad</Text>
            <Text style={[styles.tableHeaderCell, styles.cellUnit]}>Precio</Text>
            <Text style={[styles.tableHeaderCell, styles.cellSubtotal]}>Subtotal</Text>
            <Text style={[styles.tableHeaderCell, styles.cellVat]}>IVA</Text>
            <Text style={[styles.tableHeaderCell, styles.cellVat]}>IRPF</Text>
            <Text style={[styles.tableHeaderCell, styles.cellSubtotal]}>Total</Text>
          </View>
          {items.map((item) => (
            <View key={item.id} style={styles.tableRow} wrap={false}>
              <Text style={[styles.cellText, { flex: 3 }]}>{item.description}</Text>
              <Text style={[styles.cellMono, styles.cellQty]}>
                {Number(item.quantity).toLocaleString('es-ES')}
              </Text>
              <Text style={[styles.cellMono, styles.cellUnit]}>
                {formatEuros(item.unitPriceCents)}
              </Text>
              <Text style={[styles.cellMono, styles.cellSubtotal]}>
                {formatEuros(Math.round(Number(item.quantity) * item.unitPriceCents))}
              </Text>
              <Text style={[styles.cellMono, styles.cellVat]}>{Number(item.vatRate)}%</Text>
              <Text style={[styles.cellMono, styles.cellVat]}>{Number(item.irpfRate)}%</Text>
              <Text style={[styles.cellMono, styles.cellSubtotal]}>
                {formatEuros(quoteTotals([item]).totalCents)}
              </Text>
            </View>
          ))}
        </View>
        <View style={styles.totals}>
          {Object.entries({
            'Base imponible': quoteTotals(items).subtotalCents,
            IVA: quoteTotals(items).vatCents,
            'IRPF retenido': -quoteTotals(items).irpfCents,
            Total: quoteTotals(items).totalCents,
          }).map(([label, amount]) => (
            <View key={label} style={label === 'Total' ? styles.grandRow : styles.totalRow}>
              <Text style={styles.totalLabel}>{label}</Text>
              <Text style={styles.totalValue}>{formatEuros(amount)}</Text>
            </View>
          ))}
        </View>
        {quote.notes && <Text style={styles.notes}>{quote.notes}</Text>}
        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `${settings.companyLegalName} · ${quote.number} · Página ${pageNumber} de ${totalPages}`
          }
        />
      </Page>
    </Document>,
  );
}

export async function renderAndStoreQuotePdf(input: Input): Promise<string> {
  const s3 = getS3Client();
  if (!s3) throw new StorageNotConfiguredError();
  const buffer = await renderQuotePdf(input);
  const key = `quotes/${input.quote.number}.pdf`;
  await s3.client.send(
    new PutObjectCommand({
      Bucket: s3.config.bucket,
      Key: key,
      Body: buffer,
      ContentType: 'application/pdf',
      ContentDisposition: `attachment; filename="${input.quote.number}.pdf"`,
    }),
  );
  return key;
}
