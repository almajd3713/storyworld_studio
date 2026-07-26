import { sql, type Kysely } from 'kysely';
import type { CatalogDatabase, ProjectDatabase } from './database.types';

type Migration<DB> = {
  id: string;
  up: (database: Kysely<DB>) => Promise<void>;
};

export const catalogMigrations: Migration<CatalogDatabase>[] = [
  {
    id: '0001_catalog_foundation',
    async up(database) {
      await database.schema
        .createTable('projects')
        .ifNotExists()
        .addColumn('id', 'text', (column) => column.primaryKey())
        .addColumn('display_name', 'text', (column) => column.notNull())
        .addColumn('relative_path', 'text', (column) => column.notNull().unique())
        .addColumn('status', 'text', (column) => column.notNull())
        .addColumn('created_at', 'text', (column) => column.notNull())
        .addColumn('updated_at', 'text', (column) => column.notNull())
        .addColumn('last_opened_at', 'text', (column) => column.notNull())
        .execute();
      await database.schema
        .createTable('jobs')
        .ifNotExists()
        .addColumn('id', 'text', (column) => column.primaryKey())
        .addColumn('type', 'text', (column) => column.notNull())
        .addColumn('project_id', 'text')
        .addColumn('status', 'text', (column) => column.notNull())
        .addColumn('progress', 'integer', (column) => column.notNull())
        .addColumn('message', 'text')
        .addColumn('result_path', 'text')
        .addColumn('payload_json', 'text')
        .addColumn('created_at', 'text', (column) => column.notNull())
        .addColumn('updated_at', 'text', (column) => column.notNull())
        .execute();
      await database.schema
        .createTable('app_settings')
        .ifNotExists()
        .addColumn('key', 'text', (column) => column.primaryKey())
        .addColumn('value_json', 'text', (column) => column.notNull())
        .addColumn('updated_at', 'text', (column) => column.notNull())
        .execute();
      await database.schema
        .createTable('operations')
        .ifNotExists()
        .addColumn('id', 'text', (column) => column.primaryKey())
        .addColumn('kind', 'text', (column) => column.notNull())
        .addColumn('status', 'text', (column) => column.notNull())
        .addColumn('detail_json', 'text', (column) => column.notNull())
        .addColumn('created_at', 'text', (column) => column.notNull())
        .addColumn('updated_at', 'text', (column) => column.notNull())
        .execute();
    },
  },
];

export const projectMigrations: Migration<ProjectDatabase>[] = [
  {
    id: '0001_project_foundation',
    async up(database) {
      await database.schema
        .createTable('project_metadata')
        .ifNotExists()
        .addColumn('singleton', 'integer', (column) => column.primaryKey())
        .addColumn('project_id', 'text', (column) => column.notNull().unique())
        .addColumn('display_name', 'text', (column) => column.notNull())
        .addColumn('format_version', 'text', (column) => column.notNull())
        .addColumn('created_at', 'text', (column) => column.notNull())
        .addColumn('updated_at', 'text', (column) => column.notNull())
        .execute();
      await database.schema
        .createTable('project_settings')
        .ifNotExists()
        .addColumn('key', 'text', (column) => column.primaryKey())
        .addColumn('value_json', 'text', (column) => column.notNull())
        .addColumn('updated_at', 'text', (column) => column.notNull())
        .execute();
      await database.schema
        .createTable('snapshots')
        .ifNotExists()
        .addColumn('id', 'text', (column) => column.primaryKey())
        .addColumn('label', 'text', (column) => column.notNull())
        .addColumn('relative_path', 'text', (column) => column.notNull())
        .addColumn('checksum', 'text', (column) => column.notNull())
        .addColumn('app_version', 'text', (column) => column.notNull())
        .addColumn('schema_version', 'text', (column) => column.notNull())
        .addColumn('created_at', 'text', (column) => column.notNull())
        .execute();
      await database.schema
        .createTable('integrity_issues')
        .ifNotExists()
        .addColumn('id', 'integer', (column) => column.primaryKey().autoIncrement())
        .addColumn('code', 'text', (column) => column.notNull())
        .addColumn('severity', 'text', (column) => column.notNull())
        .addColumn('detail', 'text', (column) => column.notNull())
        .addColumn('detected_at', 'text', (column) => column.notNull())
        .execute();
    },
  },
];

export async function applyMigrations<DB>(
  database: Kysely<DB>,
  tableName: string,
  migrations: Migration<DB>[],
): Promise<void> {
  await database.schema
    .createTable(tableName)
    .ifNotExists()
    .addColumn('id', 'text', (column) => column.primaryKey())
    .addColumn('applied_at', 'text', (column) => column.notNull())
    .execute();

  const appliedRows = await sql<{ id: string }>`select id from ${sql.table(tableName)}`.execute(
    database,
  );
  const applied = new Set(appliedRows.rows.map((row) => row.id));

  for (const migration of migrations) {
    if (applied.has(migration.id)) continue;
    await database.transaction().execute(async (transaction) => {
      await migration.up(transaction);
      await sql`insert into ${sql.table(tableName)} (id, applied_at) values (${migration.id}, ${new Date().toISOString()})`.execute(
        transaction,
      );
    });
  }
}
