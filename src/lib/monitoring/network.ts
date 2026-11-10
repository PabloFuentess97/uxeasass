import * as tls from 'node:tls';

export type UptimeResult = {
  up: boolean;
  httpStatus: number | null;
  responseTimeMs: number;
  error: string | null;
};

// Una señal compartida limita HEAD, fallback y redirecciones a diez segundos en total.
export async function checkUptime(
  site: { url: string },
  request: typeof fetch = fetch,
): Promise<UptimeResult> {
  const started = Date.now();
  const signal = AbortSignal.timeout(10_000);
  try {
    let url = new URL(site.url);
    let method = 'HEAD';
    let redirects = 0;
    while (true) {
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
        throw new Error('URL');
      const response = await request(url, {
        method,
        redirect: 'manual',
        signal,
        cache: 'no-store',
      });
      await response.body?.cancel();
      if (response.status === 405 || response.status === 501) {
        if (method === 'HEAD') {
          method = 'GET';
          continue;
        }
      }
      const location = response.headers.get('location');
      if ([301, 302, 303, 307, 308].includes(response.status) && location) {
        if (++redirects > 5)
          return {
            up: false,
            httpStatus: response.status,
            responseTimeMs: Date.now() - started,
            error: 'Demasiadas redirecciones.',
          };
        url = new URL(location, url);
        continue;
      }
      return {
        up: response.status < 500,
        httpStatus: response.status,
        responseTimeMs: Date.now() - started,
        error: response.status >= 500 ? 'El servidor devuelve un error.' : null,
      };
    }
  } catch {
    return {
      up: false,
      httpStatus: null,
      responseTimeMs: Date.now() - started,
      error: 'No se pudo conectar dentro del tiempo permitido.',
    };
  }
}

export async function checkSslExpiry(
  host: string,
  connect: typeof tls.connect = tls.connect,
): Promise<Date | null> {
  try {
    return await new Promise<Date | null>((resolve) => {
      let socket: tls.TLSSocket | undefined;
      const finish = (date: Date | null) => {
        clearTimeout(timer);
        socket?.destroy();
        resolve(date);
      };
      const timer = setTimeout(() => finish(null), 10_000);
      try {
        // Permite leer también certificados caducados; uptime sí valida la cadena TLS.
        socket = connect({ host, port: 443, servername: host, rejectUnauthorized: false }, () => {
          try {
            const expiry = socket?.getPeerCertificate().valid_to;
            const date = expiry ? new Date(expiry) : null;
            finish(date && Number.isFinite(date.getTime()) ? date : null);
          } catch {
            finish(null);
          }
        });
        socket.once('error', () => finish(null));
      } catch {
        finish(null);
      }
    });
  } catch {
    return null;
  }
}
