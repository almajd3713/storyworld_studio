import {
  Injectable,
  OnApplicationShutdown,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import Database from 'better-sqlite3';
import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { basename, dirname, relative, resolve } from 'node:path';
import { Kysely, SqliteDialect } from 'kysely';
import lockfile from 'proper-lockfile';
import { resolveRuntimePaths, type RuntimePaths } from '../config/runtime-paths';
import type { CatalogDatabase, ProjectDatabase } from './database.types';
import { applyMigrations, catalogMigrations, projectMigrations } from './migrations';

type OpenDatabase<DB> = {
  database: Kysely<DB>;
  sqlite: Database.Database;
};

@Injectable()
export class StorageService implements OnModuleInit, OnApplicationShutdown {
  readonly paths: RuntimePaths = resolveRuntimePaths();
  private catalogHandle?: OpenDatabase<CatalogDatabase>;
  private releaseLock?: () => Promise<void>;
  private ready = false;

  async onModuleInit(): Promise<void> {
    await Promise.all([
      mkdir(this.paths.dataRoot, { recursive: true }),
      mkdir(this.paths.backupRoot, { recursive: true }),
      mkdir(this.paths.projectsRoot, { recursive: true }),
      mkdir(this.paths.stagingRoot, { recursive: true }),
      mkdir(this.paths.uploadsRoot, { recursive: true }),
    ]);
    try {
      this.releaseLock = await lockfile.lock(this.paths.dataRoot, {
        realpath: false,
        retries: 0,
        stale: 30_000,
        update: 10_000,
      });
    } catch {
      throw new ServiceUnavailableException(
        'Another Storyworld Studio process owns this data root.',
      );
    }

    this.catalogHandle = this.openDatabase<CatalogDatabase>(this.paths.catalogPath);
    await applyMigrations(this.catalogHandle.database, 'app_migrations', catalogMigrations);
    await this.catalogHandle.database
      .updateTable('jobs')
      .set({
        status: 'failed',
        message: 'Interrupted by backend restart',
        updated_at: new Date().toISOString(),
      })
      .where('status', '=', 'running')
      .execute();
    this.ready = true;
  }

  isReady(): boolean {
    return this.ready;
  }

  catalog(): Kysely<CatalogDatabase> {
    if (!this.catalogHandle) throw new ServiceUnavailableException('Storage is not ready.');
    return this.catalogHandle.database;
  }

  openProject(projectId: string): OpenDatabase<ProjectDatabase> {
    return this.openDatabase<ProjectDatabase>(
      resolve(this.projectDirectory(projectId), 'project.sqlite'),
    );
  }

  async initializeProjectDatabase(
    databasePath: string,
    project: { id: string; name: string; createdAt: string },
  ): Promise<void> {
    const handle = this.openDatabase<ProjectDatabase>(databasePath);
    try {
      await applyMigrations(handle.database, 'project_migrations', projectMigrations);
      await handle.database
        .insertInto('project_metadata')
        .values({
          singleton: 1,
          project_id: project.id,
          display_name: project.name,
          format_version: '1.0.0',
          created_at: project.createdAt,
          updated_at: project.createdAt,
        })
        .execute();
    } finally {
      await handle.database.destroy();
    }
  }

  async migrateExistingProject(databasePath: string): Promise<void> {
    const pending = this.pendingProjectMigrations(databasePath);
    if (pending.length > 0) {
      const migrationBackupRoot = resolve(this.paths.backupRoot, 'migrations');
      await mkdir(migrationBackupRoot, { recursive: true });
      const projectId = basename(dirname(databasePath));
      const timestamp = new Date().toISOString().replaceAll(':', '-');
      await copyFile(
        databasePath,
        resolve(migrationBackupRoot, `${projectId}-${timestamp}.sqlite`),
      );
    }
    const handle = this.openDatabase<ProjectDatabase>(databasePath);
    try {
      await applyMigrations(handle.database, 'project_migrations', projectMigrations);
    } finally {
      await handle.database.destroy();
    }
  }

  private pendingProjectMigrations(databasePath: string): string[] {
    const sqlite = new Database(databasePath, { readonly: true, fileMustExist: true });
    try {
      const table = sqlite
        .prepare(
          "select name from sqlite_master where type = 'table' and name = 'project_migrations'",
        )
        .get();
      if (!table) return projectMigrations.map((migration) => migration.id);
      const applied = new Set(
        (sqlite.prepare('select id from project_migrations').all() as Array<{ id: string }>).map(
          (row) => row.id,
        ),
      );
      return projectMigrations.map((migration) => migration.id).filter((id) => !applied.has(id));
    } finally {
      sqlite.close();
    }
  }

  projectDirectory(projectId: string): string {
    return resolve(this.paths.projectsRoot, projectId);
  }

  relativeToDataRoot(path: string): string {
    return relative(this.paths.dataRoot, path).replaceAll('\\', '/');
  }

  async projectDirectoryNames(): Promise<string[]> {
    const entries = await readdir(this.paths.projectsRoot, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  }

  private openDatabase<DB>(databasePath: string): OpenDatabase<DB> {
    const sqlite = new Database(databasePath);
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');
    sqlite.pragma('busy_timeout = 5000');
    const database = new Kysely<DB>({
      dialect: new SqliteDialect({ database: sqlite }),
    });
    return { database, sqlite };
  }

  async onApplicationShutdown(): Promise<void> {
    this.ready = false;
    await this.catalogHandle?.database.destroy();
    await this.releaseLock?.();
  }
}
