import 'server-only';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '@/lib/env';
import * as schema from './schema';

/**
 * Detecta si la URL apunta a red interna (localhost, IP local, o hostname
 * Docker sin dominio público). En esos casos no fuerza SSL porque:
 * - Postgres en docker-compose / Coolify no tiene TLS configurado por defecto
 * - El tráfico va por red privada del cluster, no por internet
 * Para conexiones externas (managed providers), fuerza SSL.
 *
 * Override manual: añade `?sslmode=require` o `?sslmode=disable` a la URL.
 */
function detectSsl(url: string): false | 'require' | 'prefer' {
  if (/[?&]sslmode=disable/i.test(url)) return false;
  if (/[?&]sslmode=(require|verify-full)/i.test(url)) return 'require';
  try {
    const host = new URL(url).hostname;
    // localhost o IPs privadas (RFC 1918) → no SSL
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host)
    ) {
      return false;
    }
    // Hostname sin punto = nombre interno Docker / Coolify (red privada)
    if (!host.includes('.')) return false;
    return 'require';
  } catch {
    return 'require';
  }
}

// Singleton del cliente postgres en development para evitar conexiones acumuladas
// con el HMR. En production cada instancia mantiene su pool.
declare global {
  // eslint-disable-next-line no-var
  var __pgClient__: ReturnType<typeof postgres> | undefined;
}

const isDev = env.NODE_ENV !== 'production';

function createClient() {
  const url = env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL no está definido. Configura la variable de entorno DATABASE_URL.',
    );
  }
  const raw = postgres(url, {
    max: isDev ? 1 : 10,
    idle_timeout: 20,
    max_lifetime: 60 * 30,
    connect_timeout: 30,
    ssl: detectSsl(url),
    onnotice: () => {
      /* silence */
    },
  });

  // Workaround Node 22 + postgres-js 3.4.x: el binding nativo del path
  // unsafe/prepared falla al serializar Date → timestamptz (OID 1184) con
  // "Received an instance of Date". Drizzle llama a `client.unsafe(query, params)`
  // — interceptamos para convertir Date a ISO string. Postgres parsea el
  // string como timestamptz sin problema.
  const originalUnsafe = raw.unsafe.bind(raw);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (raw as any).unsafe = (query: string, params?: unknown[], options?: unknown) => {
    if (params && Array.isArray(params)) {
      params = params.map((p) => (p instanceof Date ? p.toISOString() : p));
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (originalUnsafe as any)(query, params, options);
  };

  return raw;
}

let _client: ReturnType<typeof postgres> | undefined;
let _db: PostgresJsDatabase<typeof schema> | undefined;

// Inicialización perezosa: NO creamos el cliente en import (el `next build`
// importa este módulo para recopilar datos de páginas y no hay DATABASE_URL).
// Se crea en la primera query real, ya en runtime.
function getDb(): PostgresJsDatabase<typeof schema> {
  if (!_db) {
    _client = globalThis.__pgClient__ ?? createClient();
    if (!isDev) {
      globalThis.__pgClient__ = _client;
    }
    _db = drizzle(_client, { schema });
  }
  return _db;
}

// Proxy que resuelve cada acceso contra el db perezosamente inicializado.
// Mantiene la identidad de `db.query`/`db.select` (getDb() está cacheado).
export const db: PostgresJsDatabase<typeof schema> = new Proxy(
  {} as PostgresJsDatabase<typeof schema>,
  {
    get(_target, prop: string | symbol) {
      const real = getDb();
      return Reflect.get(real, prop, real);
    },
  },
);

export { schema };
