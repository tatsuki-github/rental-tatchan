import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  D1DatabaseLike,
  D1PreparedStatementLike,
} from "./billing-repository.ts";

export function createSqliteD1Adapter(): D1DatabaseLike {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON;");
  const migrationSql = readFileSync(
    resolve(process.cwd(), "migrations/0001_billing_and_direct_request.sql"),
    "utf8",
  );
  sqlite.exec(migrationSql);

  const normalize = (values: readonly unknown[]) =>
    values.map((v) =>
      v === undefined ? null : (v as string | number | bigint | null),
    );

  const makeStatement = (
    query: string,
    boundValues: readonly unknown[] = [],
  ): D1PreparedStatementLike => ({
    bind(...values: readonly unknown[]) {
      return makeStatement(query, values);
    },
    async first<T>() {
      const row = sqlite.prepare(query).get(...normalize(boundValues)) as
        | T
        | undefined;
      return row ?? null;
    },
    async run() {
      const res = sqlite.prepare(query).run(...normalize(boundValues));
      return { meta: { changes: Number(res.changes) } };
    },
  });

  return {
    prepare(query: string) {
      return makeStatement(query);
    },
    async batch(statements) {
      sqlite.exec("BEGIN");
      try {
        const results = [];
        for (const stmt of statements) {
          results.push(await stmt.run());
        }
        sqlite.exec("COMMIT");
        return results;
      } catch (err) {
        sqlite.exec("ROLLBACK");
        throw err;
      }
    },
  };
}
