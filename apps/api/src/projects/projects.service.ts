import { HttpStatus, Injectable } from '@nestjs/common';
import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { access, copyFile, cp, mkdir, readFile, rename, rm, stat } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { validate as validateUuid, v7 as uuidv7, version as uuidVersion } from 'uuid';
import { ApiError } from '../common/api-error';
import { StorageService } from '../storage/storage.service';

export type ProjectView = {
  id: string;
  name: string;
  status: 'READY' | 'RECOVERY_REQUIRED';
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
};

export type SnapshotView = {
  id: string;
  label: string;
  createdAt: string;
  checksum: string;
};

@Injectable()
export class ProjectsService {
  constructor(private readonly storage: StorageService) {}

  async reconcile(): Promise<void> {
    for (const directoryName of await this.storage.projectDirectoryNames()) {
      const databasePath = resolve(this.storage.projectDirectory(directoryName), 'project.sqlite');
      try {
        await this.storage.migrateExistingProject(databasePath);
      } catch {
        continue;
      }
      const existing = await this.storage
        .catalog()
        .selectFrom('projects')
        .select('id')
        .where('id', '=', directoryName)
        .executeTakeFirst();
      try {
        const handle = this.storage.openProject(directoryName);
        try {
          const metadata = await handle.database
            .selectFrom('project_metadata')
            .selectAll()
            .where('singleton', '=', 1)
            .executeTakeFirstOrThrow();
          if (existing) {
            await this.storage
              .catalog()
              .updateTable('projects')
              .set({
                display_name: metadata.display_name,
                updated_at: metadata.updated_at,
              })
              .where('id', '=', metadata.project_id)
              .execute();
            continue;
          }
          await this.storage
            .catalog()
            .insertInto('projects')
            .values({
              id: metadata.project_id,
              display_name: metadata.display_name,
              relative_path: this.storage.relativeToDataRoot(
                this.storage.projectDirectory(directoryName),
              ),
              status: 'RECOVERY_REQUIRED',
              created_at: metadata.created_at,
              updated_at: metadata.updated_at,
              last_opened_at: metadata.updated_at,
            })
            .execute();
        } finally {
          await handle.database.destroy();
        }
      } catch {
        continue;
      }
    }
  }

  async create(name: string): Promise<ProjectView> {
    const normalizedName = this.normalizeName(name);
    const id = uuidv7();
    const now = new Date().toISOString();
    const stagingDirectory = resolve(this.storage.paths.stagingRoot, `create-${id}`);
    const finalDirectory = this.storage.projectDirectory(id);
    const operationId = uuidv7();

    await this.storage
      .catalog()
      .insertInto('operations')
      .values({
        id: operationId,
        kind: 'CREATE_PROJECT',
        status: 'running',
        detail_json: JSON.stringify({ projectId: id }),
        created_at: now,
        updated_at: now,
      })
      .execute();

    try {
      await mkdir(resolve(stagingDirectory, 'assets'), { recursive: true });
      await mkdir(resolve(stagingDirectory, 'exports'), { recursive: true });
      await mkdir(resolve(stagingDirectory, 'snapshots'), { recursive: true });
      await this.storage.initializeProjectDatabase(resolve(stagingDirectory, 'project.sqlite'), {
        id,
        name: normalizedName,
        createdAt: now,
      });
      await rename(stagingDirectory, finalDirectory);
      await this.storage
        .catalog()
        .insertInto('projects')
        .values({
          id,
          display_name: normalizedName,
          relative_path: this.storage.relativeToDataRoot(finalDirectory),
          status: 'READY',
          created_at: now,
          updated_at: now,
          last_opened_at: now,
        })
        .execute();
      await this.storage
        .catalog()
        .updateTable('operations')
        .set({ status: 'succeeded', updated_at: new Date().toISOString() })
        .where('id', '=', operationId)
        .execute();
      return this.get(id);
    } catch (error) {
      await rm(stagingDirectory, { recursive: true, force: true });
      await this.storage
        .catalog()
        .updateTable('operations')
        .set({ status: 'failed', updated_at: new Date().toISOString() })
        .where('id', '=', operationId)
        .execute();
      throw error;
    }
  }

  async list(limit: number): Promise<ProjectView[]> {
    const rows = await this.storage
      .catalog()
      .selectFrom('projects')
      .selectAll()
      .orderBy('last_opened_at', 'desc')
      .limit(limit)
      .execute();
    return rows.map((row) => this.toView(row));
  }

  async get(id: string): Promise<ProjectView> {
    const row = await this.storage
      .catalog()
      .selectFrom('projects')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    if (!row) throw new ApiError('PROJECT_NOT_FOUND', 'Project not found.', HttpStatus.NOT_FOUND);
    return this.toView(row);
  }

  async open(id: string): Promise<ProjectView> {
    await this.get(id);
    const now = new Date().toISOString();
    await this.storage
      .catalog()
      .updateTable('projects')
      .set({ last_opened_at: now, updated_at: now })
      .where('id', '=', id)
      .execute();
    return this.get(id);
  }

  async rename(id: string, name: string): Promise<ProjectView> {
    await this.get(id);
    const normalizedName = this.normalizeName(name);
    const now = new Date().toISOString();
    const handle = this.storage.openProject(id);
    try {
      await handle.database
        .updateTable('project_metadata')
        .set({ display_name: normalizedName, updated_at: now })
        .where('singleton', '=', 1)
        .execute();
    } finally {
      await handle.database.destroy();
    }
    await this.storage
      .catalog()
      .updateTable('projects')
      .set({ display_name: normalizedName, updated_at: now })
      .where('id', '=', id)
      .execute();
    return this.get(id);
  }

  async createSnapshot(id: string, label?: string): Promise<SnapshotView> {
    await this.get(id);
    const snapshotId = uuidv7();
    const snapshotDirectory = resolve(this.storage.projectDirectory(id), 'snapshots');
    await mkdir(snapshotDirectory, { recursive: true });
    const temporaryPath = resolve(snapshotDirectory, `${snapshotId}.sqlite.tmp`);
    const finalPath = resolve(snapshotDirectory, `${snapshotId}.sqlite`);
    const handle = this.storage.openProject(id);
    try {
      await handle.sqlite.backup(temporaryPath);
    } finally {
      await handle.database.destroy();
    }
    await rename(temporaryPath, finalPath);
    const checksum = await this.sha256(finalPath);
    const createdAt = new Date().toISOString();
    const writable = this.storage.openProject(id);
    try {
      await writable.database
        .insertInto('snapshots')
        .values({
          id: snapshotId,
          label: label?.trim() || `Snapshot ${createdAt.slice(0, 10)}`,
          relative_path: `snapshots/${basename(finalPath)}`,
          checksum,
          app_version: '0.1.0',
          schema_version: '1.0.0',
          created_at: createdAt,
        })
        .execute();
    } finally {
      await writable.database.destroy();
    }
    return {
      id: snapshotId,
      label: label?.trim() || `Snapshot ${createdAt.slice(0, 10)}`,
      createdAt,
      checksum,
    };
  }

  async listSnapshots(id: string): Promise<SnapshotView[]> {
    await this.get(id);
    const handle = this.storage.openProject(id);
    try {
      const rows = await handle.database
        .selectFrom('snapshots')
        .select(['id', 'label', 'created_at', 'checksum'])
        .orderBy('created_at', 'desc')
        .execute();
      return rows.map((row) => ({
        id: row.id,
        label: row.label,
        createdAt: row.created_at,
        checksum: row.checksum,
      }));
    } finally {
      await handle.database.destroy();
    }
  }

  async restoreSnapshot(projectId: string, snapshotId: string): Promise<void> {
    await this.get(projectId);
    const handle = this.storage.openProject(projectId);
    let relativePath: string;
    let checksum: string;
    try {
      const snapshot = await handle.database
        .selectFrom('snapshots')
        .select(['relative_path', 'checksum'])
        .where('id', '=', snapshotId)
        .executeTakeFirst();
      if (!snapshot) {
        throw new ApiError('SNAPSHOT_NOT_FOUND', 'Snapshot not found.', HttpStatus.NOT_FOUND);
      }
      relativePath = snapshot.relative_path;
      checksum = snapshot.checksum;
    } finally {
      await handle.database.destroy();
    }

    const snapshotPath = resolve(this.storage.projectDirectory(projectId), relativePath);
    if ((await this.sha256(snapshotPath)) !== checksum) {
      throw new ApiError(
        'SNAPSHOT_CHECKSUM_MISMATCH',
        'The snapshot failed its integrity check.',
        HttpStatus.CONFLICT,
      );
    }

    const safetySnapshot = await this.createSnapshot(projectId, 'Before restore');
    const databasePath = resolve(this.storage.projectDirectory(projectId), 'project.sqlite');
    const temporaryPath = resolve(
      this.storage.projectDirectory(projectId),
      'project.restore.sqlite',
    );
    const previousPath = resolve(
      this.storage.projectDirectory(projectId),
      'project.previous.sqlite',
    );
    await copyFile(snapshotPath, temporaryPath);

    const validation = new DatabaseValidation(temporaryPath);
    try {
      if (validation.projectId() !== projectId) {
        throw new ApiError(
          'SNAPSHOT_PROJECT_MISMATCH',
          'The snapshot belongs to a different project.',
          HttpStatus.CONFLICT,
        );
      }
    } finally {
      validation.close();
    }

    await this.checkpointDatabase(databasePath);
    await rm(previousPath, { force: true });
    await rename(databasePath, previousPath);
    try {
      await rename(temporaryPath, databasePath);
      const restored = this.storage.openProject(projectId);
      let restoredName: string;
      try {
        const metadata = await restored.database
          .selectFrom('project_metadata')
          .select('display_name')
          .where('singleton', '=', 1)
          .executeTakeFirstOrThrow();
        restoredName = metadata.display_name;
        await restored.database
          .insertInto('snapshots')
          .values({
            id: safetySnapshot.id,
            label: safetySnapshot.label,
            relative_path: `snapshots/${safetySnapshot.id}.sqlite`,
            checksum: safetySnapshot.checksum,
            app_version: '0.1.0',
            schema_version: '1.0.0',
            created_at: safetySnapshot.createdAt,
          })
          .onConflict((conflict) => conflict.column('id').doNothing())
          .execute();
      } finally {
        await restored.database.destroy();
      }
      await this.storage
        .catalog()
        .updateTable('projects')
        .set({
          display_name: restoredName,
          updated_at: new Date().toISOString(),
        })
        .where('id', '=', projectId)
        .execute();
    } catch (error) {
      await rm(`${databasePath}-wal`, { force: true });
      await rm(`${databasePath}-shm`, { force: true });
      await rm(databasePath, { force: true });
      await rename(previousPath, databasePath);
      await rm(temporaryPath, { force: true });
      throw error;
    }
    await rm(previousPath, { force: true });
  }

  async integrity(id: string): Promise<{ healthy: boolean; issues: string[] }> {
    await this.get(id);
    const issues: string[] = [];
    const databasePath = resolve(this.storage.projectDirectory(id), 'project.sqlite');
    try {
      await access(databasePath);
      const info = await stat(databasePath);
      if (info.size === 0) issues.push('Project database is empty.');
      const validation = new DatabaseValidation(databasePath);
      try {
        if (validation.projectId() !== id)
          issues.push('Project identity does not match its directory.');
      } finally {
        validation.close();
      }
    } catch {
      issues.push('Project database cannot be opened.');
    }
    return { healthy: issues.length === 0, issues };
  }

  async exportData(id: string): Promise<Record<string, unknown>> {
    const project = await this.get(id);
    const handle = this.storage.openProject(id);
    try {
      const settings = await handle.database.selectFrom('project_settings').selectAll().execute();
      return {
        project,
        settings: Object.fromEntries(
          settings.map((row) => [row.key, JSON.parse(row.value_json) as unknown]),
        ),
      };
    } finally {
      await handle.database.destroy();
    }
  }

  async has(id: string): Promise<boolean> {
    const row = await this.storage
      .catalog()
      .selectFrom('projects')
      .select('id')
      .where('id', '=', id)
      .executeTakeFirst();
    return Boolean(row);
  }

  async importFromArchive(
    id: string,
    name: string,
    settings: Record<string, unknown>,
    assetsRoot: string,
  ): Promise<ProjectView> {
    if (!validateUuid(id) || uuidVersion(id) !== 7) {
      throw new ApiError(
        'INVALID_PROJECT_ID',
        'The imported project ID is invalid.',
        HttpStatus.BAD_REQUEST,
      );
    }
    if (await this.has(id)) {
      throw new ApiError(
        'PROJECT_ID_CONFLICT',
        'A project with this stable ID already exists.',
        HttpStatus.CONFLICT,
      );
    }
    const normalizedName = this.normalizeName(name);
    const now = new Date().toISOString();
    const stagingDirectory = resolve(this.storage.paths.stagingRoot, `materialize-${id}`);
    const finalDirectory = this.storage.projectDirectory(id);
    await rm(stagingDirectory, { recursive: true, force: true });
    await mkdir(resolve(stagingDirectory, 'assets'), { recursive: true });
    await mkdir(resolve(stagingDirectory, 'exports'), { recursive: true });
    await mkdir(resolve(stagingDirectory, 'snapshots'), { recursive: true });
    await this.storage.initializeProjectDatabase(resolve(stagingDirectory, 'project.sqlite'), {
      id,
      name: normalizedName,
      createdAt: now,
    });
    try {
      await access(assetsRoot);
      await cp(assetsRoot, resolve(stagingDirectory, 'assets'), { recursive: true });
    } catch {
      // Archives may legitimately contain no assets.
    }
    const handle = new Database(resolve(stagingDirectory, 'project.sqlite'));
    try {
      const insert = handle.prepare(
        'insert or replace into project_settings (key, value_json, updated_at) values (?, ?, ?)',
      );
      const transaction = handle.transaction(() => {
        for (const [key, value] of Object.entries(settings)) {
          insert.run(key, JSON.stringify(value), now);
        }
      });
      transaction();
    } finally {
      handle.close();
    }
    try {
      await rename(stagingDirectory, finalDirectory);
      await this.storage
        .catalog()
        .insertInto('projects')
        .values({
          id,
          display_name: normalizedName,
          relative_path: this.storage.relativeToDataRoot(finalDirectory),
          status: 'READY',
          created_at: now,
          updated_at: now,
          last_opened_at: now,
        })
        .execute();
      return this.get(id);
    } catch (error) {
      await rm(stagingDirectory, { recursive: true, force: true });
      throw error;
    }
  }

  private normalizeName(name: string): string {
    const normalized = name.normalize('NFC').trim();
    if (!normalized || [...normalized].length > 120) {
      throw new ApiError(
        'INVALID_PROJECT_NAME',
        'Project name must contain between 1 and 120 characters.',
        HttpStatus.BAD_REQUEST,
        { name: ['Project name must contain between 1 and 120 characters.'] },
      );
    }
    return normalized;
  }

  private toView(row: {
    id: string;
    display_name: string;
    status: 'READY' | 'RECOVERY_REQUIRED';
    created_at: string;
    updated_at: string;
    last_opened_at: string;
  }): ProjectView {
    return {
      id: row.id,
      name: row.display_name,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastOpenedAt: row.last_opened_at,
    };
  }

  private async sha256(path: string): Promise<string> {
    const contents = await readFile(path);
    return createHash('sha256').update(contents).digest('hex');
  }

  private async checkpointDatabase(path: string): Promise<void> {
    const database = new Database(path);
    try {
      database.pragma('wal_checkpoint(TRUNCATE)');
    } finally {
      database.close();
    }
    await rm(`${path}-wal`, { force: true });
    await rm(`${path}-shm`, { force: true });
  }
}

class DatabaseValidation {
  private readonly database: Database.Database;

  constructor(path: string) {
    this.database = new Database(path, { readonly: true });
  }

  projectId(): string {
    const row = this.database
      .prepare('select project_id from project_metadata where singleton = 1')
      .get() as { project_id: string } | undefined;
    if (!row) throw new Error('Missing project metadata.');
    return row.project_id;
  }

  close(): void {
    this.database.close();
  }
}
