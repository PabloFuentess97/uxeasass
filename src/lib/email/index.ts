import 'server-only';
import { env } from '@/lib/env';
import { createResendProvider } from './resend';
import type { EmailMessage, EmailProvider, EmailResult } from './provider';

export type { EmailMessage, EmailProvider, EmailResult };

/** Sin credenciales, noop también en producción. */
function createNoopProvider(): EmailProvider {
  return {
    async send(message: EmailMessage): Promise<EmailResult> {
      void message;
      console.info('[email:noop] Envío omitido: Resend no configurado.');
      return { id: `noop-${Date.now()}` };
    },
  };
}

let cached: EmailProvider | null = null;

export function getEmailProvider(): EmailProvider {
  if (cached) return cached;
  if (env.RESEND_API_KEY) {
    cached = createResendProvider(env.RESEND_API_KEY, env.EMAIL_FROM);
  } else {
    cached = createNoopProvider();
  }
  return cached;
}

/** Helper de envío. */
export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  return getEmailProvider().send(message);
}
