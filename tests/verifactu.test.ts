import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { computeInvoiceHash, buildVerifactuQr } from '../src/lib/billing/verifactu';

const invoice = { companyCif: 'B12345678', series: 'A', number: 'WY-A-00001', issuedAt: '2026-11-09', totalCents: 12100 };

test('huella determinista, canónica y encadenada', () => {
  const hash = computeInvoiceHash(invoice, null);
  assert.equal(hash, createHash('sha256').update('["wyweb-verifactu-v1","B12345678","A","WY-A-00001","2026-11-09",12100,""]').digest('hex'));
  assert.equal(hash, computeInvoiceHash({ ...invoice }, ''));
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.notEqual(hash, computeInvoiceHash(invoice, hash));
  for (const change of [{ companyCif: 'B87654321' }, { series: 'B' }, { number: 'WY-A-00002' }, { issuedAt: '2026-11-10' }, { totalCents: 12101 }]) {
    assert.notEqual(hash, computeInvoiceHash({ ...invoice, ...change }, null));
  }
});

test('QR determinista con datos de cotejo y caracteres escapados', () => {
  const record = { ...invoice, series: 'A&B', number: 'WY A/1' };
  const hash = computeInvoiceHash(record, null);
  const qr = buildVerifactuQr(record, hash);
  assert.equal(qr, buildVerifactuQr({ ...record }, hash));
  const url = new URL(qr);
  assert.equal(url.origin, 'https://wyweb.floxio.org');
  assert.equal(url.pathname, '/api/verifactu/verificar');
  assert.deepEqual(JSON.parse(url.searchParams.get('n')!), [record.series, record.number]);
  assert.equal(url.searchParams.get('h'), hash);
  assert.equal(url.searchParams.get('t'), '12100');
  assert.equal(url.searchParams.get('f'), invoice.issuedAt);
});
