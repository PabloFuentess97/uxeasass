import { getTableName, SQL, type Table } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
const dialect = new PgDialect();
type Row = Record<string, unknown>;
export const failures = { versionInsert: false };
export const rows = new Map<string, Row[]>();
function data(table: Table) {
  const name = getTableName(table);
  if (!rows.has(name)) rows.set(name, []);
  return rows.get(name)!;
}
function matches(row: Row, condition?: SQL) {
  if (!condition) return true;
  const query = dialect.sqlToQuery(condition);
  const columnKey = (name: string) =>
    name.replace(/_([a-z])/g, (_, char: string) => char.toUpperCase());
  for (const match of query.sql.matchAll(/"\w+"\."(\w+)" = \$(\d+)/g)) {
    if (row[columnKey(match[1]!)] !== query.params[Number(match[2]) - 1]) return false;
  }
  if (query.sql.includes('"deleted_at" is null') && row.deletedAt != null) return false;
  return true;
}
export const db = {
  transaction,
  async execute() {},
  select(selection?: Record<string, unknown>) {
    let table: Table;
    let condition: SQL | undefined;
    let descending = false;
    const query = {
      from(value: Table) {
        table = value;
        return query;
      },
      where(value: SQL) {
        condition = value;
        return query;
      },
      for() {
        return query;
      },
      limit() {
        return query;
      },
      orderBy(value: SQL) {
        descending = dialect.sqlToQuery(value).sql.includes('desc');
        return query;
      },
      innerJoin() {
        return query;
      },
      then(resolve: (value: Row[]) => unknown, reject: (error: unknown) => unknown) {
        try {
          let found = data(table).filter((row) => matches(row, condition));
          if (selection && 'next' in selection)
            return Promise.resolve([
              {
                next:
                  Math.max(
                    0,
                    ...found.map((row) =>
                      Number(row.versionNumber ?? String(row.number).split('-').at(-1)),
                    ),
                  ) + 1,
              },
            ]).then(resolve, reject);
          found = [...found].sort(
            (a, b) =>
              Number(a.versionNumber ?? a.sortOrder ?? 0) -
              Number(b.versionNumber ?? b.sortOrder ?? 0),
          );
          if (descending) found.reverse();
          if (selection)
            found = found.map((row) =>
              Object.fromEntries(
                Object.entries(selection).map(([key, column]) => [
                  key,
                  row[
                    (column as { name: string }).name?.replace(/_([a-z])/g, (_, char: string) =>
                      char.toUpperCase(),
                    )
                  ],
                ]),
              ),
            );
          return Promise.resolve(found).then(resolve, reject);
        } catch (error) {
          return Promise.reject(error).then(resolve, reject);
        }
      },
    };
    return query;
  },
  insert(table: Table) {
    return {
      values(input: Row | Row[]) {
        if (getTableName(table) === 'document_versions' && failures.versionInsert)
          throw new Error('Fallo de versión simulado');
        const inserted = (Array.isArray(input) ? input : [input]).map((row) => ({
          id: crypto.randomUUID(),
          status: 'draft',
          deletedAt: null,
          validFrom: null,
          validUntil: null,
          createdAt: new Date(),
          ...structuredClone(row),
          serviceId: row.serviceId ?? null,
        }));
        data(table).push(...inserted);
        return {
          async returning() {
            return inserted;
          },
          then(resolve: (value: void) => unknown) {
            return Promise.resolve().then(resolve);
          },
        };
      },
    };
  },
  update(table: Table) {
    return {
      set(patch: Row) {
        return {
          async where(condition: SQL) {
            for (const row of data(table).filter((row) => matches(row, condition)))
              Object.assign(row, patch);
          },
        };
      },
    };
  },
  delete(table: Table) {
    return {
      async where(condition: SQL) {
        rows.set(
          getTableName(table),
          data(table).filter((row) => !matches(row, condition)),
        );
      },
    };
  },
};

async function transaction<T>(work: (tx: typeof db) => Promise<T>): Promise<T> {
  const before = structuredClone(rows);
  try {
    return await work(db);
  } catch (error) {
    rows.clear();
    for (const [key, value] of before) rows.set(key, value);
    throw error;
  }
}
