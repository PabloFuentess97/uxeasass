import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';
import { auditLog, ticketSurveys } from '../src/lib/db/schema';

declare global {
  var __surveysSession: { user: { id: string; role: string } } | null;
  var __surveysDb: Record<string, (...args: unknown[]) => unknown>;
}

const userId = 'b20ae617-26f1-4511-ac4f-6f69615421d8';
const ticketId = 'c20ae617-26f1-4511-ac4f-6f69615421d8';

test('submitSurvey y getSurveyStats: validación, permisos, unicidad, auditoría y NPS', async (t) => {
  await import('./fixtures/surveys-hooks.cjs');
  const { submitSurvey, getSurveyStats, listSurveys, SurveyError } =
    await import('../src/lib/surveys/service');
  let member = true,
    status = 'closed',
    inserted = false,
    audits = 0,
    queries = 0;
  const conditions: SQL[] = [];
  const joins: SQL[] = [];
  const counts = { total: 5, average: 7.2, detractors: 2, passives: 0, promoters: 3 };
  const projections: Record<string, SQL>[] = [];
  function select(projection: Record<string, SQL>) {
    projections.push(projection);
    let ordered = false;
    queries++;
    const chain = {
      from: () => chain,
      innerJoin: (_table: unknown, condition: SQL) => {
        joins.push(condition);
        return chain;
      },
      where: (condition: SQL) => {
        conditions.push(condition);
        return chain;
      },
      for: () => chain,
      orderBy: () => {
        ordered = true;
        return chain;
      },
      limit: async () => (ordered ? [] : member ? [{ status }] : []),
      then: (resolve: (rows: unknown[]) => unknown) => Promise.resolve(resolve([counts])),
    };
    return chain;
  }
  const tx = {
    select,
    insert: (table: unknown) => ({
      values: () => {
        if (table === auditLog) {
          audits++;
          return Promise.resolve();
        }
        assert.equal(table, ticketSurveys);
        return {
          onConflictDoNothing: (config: { target: unknown }) => {
            assert.equal(config.target, ticketSurveys.ticketId);
            return {
              returning: async () => {
                if (inserted) return [];
                inserted = true;
                return [{ id: ticketId }];
              },
            };
          },
        };
      },
    }),
  };
  globalThis.__surveysDb = {
    transaction: async (fn: unknown) => (fn as (value: typeof tx) => Promise<unknown>)(tx),
    select: select as unknown as (...args: unknown[]) => unknown,
  };
  globalThis.__surveysSession = { user: { id: userId, role: 'client_user' } };
  await t.test(
    'rechaza valores fuera de 0–10, fracciones y tipos incorrectos antes de consultar',
    async () => {
      for (const score of [-1, 11, 1.5, NaN, '9', null]) {
        await assert.rejects(
          submitSurvey({ ticketId, userId, score: score as number }),
          SurveyError,
        );
      }
      assert.equal(queries, 0);
    },
  );
  await t.test('exige sesión del respondiente', async () => {
    await assert.rejects(submitSurvey({ ticketId, userId: ticketId, score: 10 }), SurveyError);
  });
  await t.test('exige pertenencia al cliente del ticket mediante customer_users', async () => {
    member = false;
    await assert.rejects(submitSurvey({ ticketId, userId, score: 10 }), /sin acceso/);
    const dialect = new PgDialect();
    const join = dialect.sqlToQuery(joins[0]!);
    assert.match(join.sql, /"customer_users"\."customer_id" = "tickets"\."customer_id"/);
    assert.ok(join.params.includes(userId));
    assert.ok(dialect.sqlToQuery(conditions[0]!).params.includes(ticketId));
    assert.equal(inserted, false);
    member = true;
  });
  await t.test('solo permite tickets cerrados o resueltos', async () => {
    for (status of ['open', 'in_progress', 'waiting_customer'])
      await assert.rejects(submitSurvey({ ticketId, userId, score: 0 }), /resueltos o cerrados/);
    status = 'resolved';
    assert.deepEqual(await submitSurvey({ ticketId, userId, score: 0 }), { submitted: true });
    assert.equal(audits, 1);
  });
  await t.test('una sola respuesta y un solo evento de auditoría por ticket', async () => {
    status = 'closed';
    assert.deepEqual(await submitSurvey({ ticketId, userId, score: 10 }), { submitted: false });
    assert.equal(audits, 1);
  });
  await t.test('el panel exige staff', async () => {
    await assert.rejects(getSurveyStats(), SurveyError);
    await assert.rejects(listSurveys(), SurveyError);
    globalThis.__surveysSession = { user: { id: userId, role: 'staff_agent' } };
  });
  await t.test(
    'calcula NPS clásico, extremos y ausencia de respuestas sin dividir por cero',
    async () => {
      assert.equal((await getSurveyStats()).nps, 20);
      const projection = projections.find((value) => 'detractors' in value);
      assert.ok(projection);
      const dialect = new PgDialect();
      assert.match(dialect.sqlToQuery(projection.detractors!).sql, /<= 6/);
      assert.match(dialect.sqlToQuery(projection.passives!).sql, /between 7 and 8/);
      assert.match(dialect.sqlToQuery(projection.promoters!).sql, />= 9/);

      counts.total = 1;
      counts.promoters = 1;
      counts.detractors = 0;
      assert.equal((await getSurveyStats()).nps, 100);
      counts.promoters = 0;
      counts.detractors = 1;
      assert.equal((await getSurveyStats()).nps, -100);
      counts.total = 0;
      counts.detractors = 0;
      counts.average = 0;
      const empty = await getSurveyStats();
      assert.equal(empty.nps, 0);
      assert.equal(empty.average, 0);
    },
  );
});
