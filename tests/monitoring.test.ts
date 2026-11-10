import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type * as tls from 'node:tls';
import { isDue, transitionAlert, expiryAlert } from '../src/lib/monitoring/rules';
import { checkUptime, checkSslExpiry } from '../src/lib/monitoring/network';
import { siteSchema } from '../src/lib/monitoring/validation';

const now = new Date('2026-11-09T12:00:00Z');
const site = { enabled: true, deletedAt: null, lastCheckedAt: null, checkIntervalMinutes: 5 };
test('elegibilidad: activos, no eliminados y límite exacto del intervalo', () => {
  assert.equal(isDue(site, now), true);
  assert.equal(isDue({ ...site, enabled: false }, now), false);
  assert.equal(isDue({ ...site, deletedAt: now }, now), false);
  assert.equal(isDue({ ...site, lastCheckedAt: new Date('2026-11-09T11:56:00Z') }, now), false);
  assert.equal(isDue({ ...site, lastCheckedAt: new Date('2026-11-09T11:55:00Z') }, now), true);
});
test('transiciones y primera caída; no repite estados estables', () => {
  assert.equal(transitionAlert('up', false)?.type, 'down');
  assert.equal(transitionAlert('unknown', false)?.type, 'down');
  assert.equal(transitionAlert('down', true)?.type, 'recovered');
  assert.equal(transitionAlert('unknown', true), null);
  assert.equal(transitionAlert('down', false), null);
  assert.equal(transitionAlert('up', true), null);
});
test('caducidades: límites 30/7 días, hoy y fechas vencidas en UTC', () => {
  assert.equal(expiryAlert('ssl_expiring', '2026-12-10', now), null);
  assert.equal(expiryAlert('ssl_expiring', '2026-12-09', now)?.severity, 'warning');
  assert.equal(expiryAlert('domain_expiring', '2026-11-17', now)?.severity, 'warning');
  assert.equal(expiryAlert('domain_expiring', '2026-11-16', now)?.severity, 'critical');
  assert.match(expiryAlert('ssl_expiring', '2026-11-09', now)!.message, /hoy/);
  assert.match(expiryAlert('domain_expiring', '2026-11-08', now)!.message, /ha caducado/);
  assert.equal(expiryAlert('domain_expiring', null, now), null);
});
test('HEAD, fallback GET y códigos <500 mediante fetch simulado', async () => {
  const methods: string[] = [];
  const request: typeof fetch = async (_input, init) => {
    assert.ok(init?.signal);
    assert.equal(init?.redirect, 'manual');
    methods.push(String(init?.method));
    return new Response(null, { status: methods.length === 1 ? 405 : 404 });
  };
  const result = await checkUptime({ url: 'https://cliente.es' }, request);
  assert.equal(result.up, true);
  assert.equal(result.httpStatus, 404);
  assert.deepEqual(methods, ['HEAD', 'GET']);
  assert.equal(
    (
      await checkUptime(
        { url: 'https://cliente.es' },
        async () => new Response(null, { status: 503 }),
      )
    ).up,
    false,
  );
});
test('errores de conexión y bucles de redirección tienen salida acotada', async () => {
  let calls = 0;
  const result = await checkUptime({ url: 'https://cliente.es' }, async () => {
    calls++;
    return new Response(null, { status: 302, headers: { location: '/loop' } });
  });
  assert.equal(calls, 6);
  assert.equal(result.up, false);
  const failure = await checkUptime({ url: 'https://cliente.es' }, async () => {
    throw new Error('información privada');
  });
  assert.equal(failure.up, false);
  assert.ok(!failure.error?.includes('privada'));
});
test('TLS simulado devuelve fecha, destruye socket y tolera errores', async () => {
  let destroyed = false;
  const connect = ((options: tls.ConnectionOptions, callback: () => void) => {
    assert.equal(options.servername, 'cliente.es');
    const socket = Object.assign(new EventEmitter(), {
      destroy() {
        destroyed = true;
      },
      getPeerCertificate() {
        return { valid_to: 'Dec 09 12:00:00 2026 GMT' };
      },
    });
    queueMicrotask(callback);
    return socket;
  }) as unknown as typeof tls.connect;
  assert.equal(
    (await checkSslExpiry('cliente.es', connect))?.toISOString(),
    '2026-12-09T12:00:00.000Z',
  );
  assert.equal(destroyed, true);
  const failure = (() => {
    throw new Error('TLS');
  }) as unknown as typeof tls.connect;
  assert.equal(await checkSslExpiry('cliente.es', failure), null);
  const errorSocket = ((_options: tls.ConnectionOptions, _callback: () => void) => {
    const socket = Object.assign(new EventEmitter(), { destroy() {} });
    queueMicrotask(() => socket.emit('error', new Error('TLS')));
    return socket;
  }) as unknown as typeof tls.connect;
  assert.equal(await checkSslExpiry('cliente.es', errorSocket), null);
});
test('valida protocolo, dominio, fecha e intervalo', () => {
  const input = {
    name: 'Cliente',
    customerId: '11111111-1111-4111-8111-111111111111',
    url: 'https://cliente.es',
    domain: 'cliente.es',
    checkIntervalMinutes: '5',
    enabled: 'on',
    notes: '',
    domainExpiresAt: '2026-11-30',
  };
  assert.equal(siteSchema.safeParse(input).success, true);
  for (const change of [
    { url: 'file:///etc/passwd' },
    { url: 'https://user:pass@cliente.es' },
    { domain: 'https://cliente.es/a' },
    { checkIntervalMinutes: 0 },
    { domainExpiresAt: '2026-02-30' },
  ])
    assert.equal(siteSchema.safeParse({ ...input, ...change }).success, false);
});

test('TLS cancela una conexión bloqueada a los diez segundos', async (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  let destroyed = false;
  const blocked = (() =>
    Object.assign(new EventEmitter(), {
      destroy() {
        destroyed = true;
      },
    })) as unknown as typeof tls.connect;
  const result = checkSslExpiry('cliente.es', blocked);
  context.mock.timers.tick(10_000);
  assert.equal(await result, null);
  assert.equal(destroyed, true);
});

test('TLS tolera errores al leer el certificado', async () => {
  const invalid = ((_options: tls.ConnectionOptions, callback: () => void) => {
    const socket = Object.assign(new EventEmitter(), {
      destroy() {},
      getPeerCertificate() {
        throw new Error('certificado inválido');
      },
    });
    queueMicrotask(callback);
    return socket;
  }) as unknown as typeof tls.connect;
  assert.equal(await checkSslExpiry('cliente.es', invalid), null);
});
