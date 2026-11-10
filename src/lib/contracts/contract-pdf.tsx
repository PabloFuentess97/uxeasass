import 'server-only';
import { Document, Page, Text, View, renderToBuffer } from '@react-pdf/renderer';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { invoicePdfStyles as styles } from '@/lib/billing/pdf-template';
import type { Contract, ContractItem, Customer, Settings } from '@/lib/db/schema';
import { getS3Client } from '@/lib/storage/s3';
import { StorageNotConfiguredError } from '@/lib/storage/presigned';
import { formatEuros } from '@/lib/utils';

type Input = { contract: Contract; customer: Customer; items: ContractItem[]; settings: Settings };
const date = (value: string | Date | null) =>
  value
    ? new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(value),
      )
    : 'Sin especificar';

export async function renderContractPdf({
  contract,
  customer,
  items,
  settings,
}: Input): Promise<Buffer> {
  return renderToBuffer(
    <Document title={contract.title} author={settings.companyLegalName} language="es-ES">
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
          <Text style={styles.invoiceNumber}>{contract.number}</Text>
        </View>
        <Text style={styles.brandTitle}>{contract.title}</Text>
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
            <Text style={styles.partyLine}>Desde: {date(contract.validFrom)}</Text>
            <Text style={styles.partyLine}>Hasta: {date(contract.validUntil)}</Text>
            <Text style={styles.partyLine}>Enviado: {date(contract.sentAt)}</Text>
          </View>
        </View>
        <View style={styles.table}>
          <View style={styles.tableHeader} fixed>
            <Text style={[styles.tableHeaderCell, styles.cellDescription]}>Descripción</Text>
            <Text style={[styles.tableHeaderCell, styles.cellQty]}>Cantidad</Text>
            <Text style={[styles.tableHeaderCell, styles.cellUnit]}>Precio</Text>
            <Text style={[styles.tableHeaderCell, styles.cellSubtotal]}>Subtotal</Text>
          </View>
          {items.map((item) => (
            <View key={item.id} style={styles.tableRow} wrap={false}>
              <Text style={[styles.cellText, styles.cellDescription]}>{item.description}</Text>
              <Text style={[styles.cellMono, styles.cellQty]}>
                {Number(item.quantity).toLocaleString('es-ES')}
              </Text>
              <Text style={[styles.cellMono, styles.cellUnit]}>
                {formatEuros(item.unitPriceCents)}
              </Text>
              <Text style={[styles.cellMono, styles.cellSubtotal]}>
                {formatEuros(Math.round(Number(item.quantity) * item.unitPriceCents))}
              </Text>
            </View>
          ))}
        </View>
        <Text style={styles.partyName}>Condiciones del contrato</Text>
        <Text style={styles.notes}>{contract.terms}</Text>
        <View style={styles.partyBox} wrap={false}>
          <Text style={styles.partyName}>Firma del cliente</Text>
          {contract.signedAt && contract.signedName ? (
            <>
              <Text style={styles.partyLine}>Firmado por: {contract.signedName}</Text>
              <Text style={styles.partyLine}>Fecha: {contract.signedAt.toISOString()} (UTC)</Text>
              <Text style={styles.partyLine}>IP: {contract.signedIp ?? 'No disponible'}</Text>
              <Text style={styles.partyLine}>
                El firmante ha leído y aceptado los términos y condiciones del contrato.
              </Text>
            </>
          ) : (
            <Text style={styles.partyLine}>Pendiente de firma</Text>
          )}
        </View>
        <Text
          style={styles.footer}
          fixed
          render={({ pageNumber, totalPages }) =>
            `${settings.companyLegalName} · ${contract.number} · Página ${pageNumber} de ${totalPages}`
          }
        />
      </Page>
    </Document>,
  );
}

export async function renderAndStoreContractPdf(input: Input): Promise<string> {
  const s3 = getS3Client();
  if (!s3) throw new StorageNotConfiguredError();
  const buffer = await renderContractPdf(input);
  const key = `contracts/${input.contract.number}.pdf`;
  await s3.client.send(
    new PutObjectCommand({
      Bucket: s3.config.bucket,
      Key: key,
      Body: buffer,
      ContentType: 'application/pdf',
      ContentDisposition: `attachment; filename="${input.contract.number}.pdf"`,
    }),
  );
  return key;
}
