import { Body, Container, Head, Heading, Html, Link, Preview, Text } from '@react-email/components';
import type { ReactNode } from 'react';

export type BillingEmailProps = {
  appUrl: string;
  number: string;
  totalCents?: number;
  dueAt?: string | null;
  paymentUrl?: string | null;
  pdfUrl?: string | null;
};
export const euros = (cents = 0) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100);

export function BillingLayout({
  title,
  appUrl,
  children,
}: {
  title: string;
  appUrl: string;
  children: ReactNode;
}) {
  return (
    <Html lang="es">
      <Head />
      <Preview>{title}</Preview>
      <Body
        style={{
          backgroundColor: '#FAFAF9',
          color: '#0E1120',
          fontFamily: 'Arial, sans-serif',
          padding: '32px 12px',
        }}
      >
        <Container
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #E7E5E0',
            borderRadius: 10,
            padding: 32,
            maxWidth: 600,
          }}
        >
          <Text style={{ color: '#3B5BDB', fontSize: 28, fontWeight: 800 }}>
            wyweb<span style={{ color: '#0E1120' }}>.</span>
          </Text>
          <Heading>{title}</Heading>
          {children}
          <Text>
            <Link href={`${appUrl}/area-cliente`} style={{ color: '#3B5BDB' }}>
              Ir al área de cliente
            </Link>
          </Text>
          <Text style={{ color: '#78716C', fontSize: 12 }}>Wyweb · Grupo UXEA Soluciones SL</Text>
        </Container>
      </Body>
    </Html>
  );
}
