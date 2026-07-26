import { copyFile, mkdir, mkdtemp, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ArchiveService } from '../archive/archive.service';
import { StorageService } from '../storage/storage.service';
import { ProjectsService } from './projects.service';

const roots: string[] = [];
const storages: StorageService[] = [];

async function createServices(label: string) {
  const root = await mkdtemp(resolve(tmpdir(), `storyworld-${label}-`));
  roots.push(root);
  process.env.STORYWORLD_DATA_DIR = resolve(root, 'data');
  process.env.STORYWORLD_BACKUP_DIR = resolve(root, 'backups');
  const storage = new StorageService();
  storages.push(storage);
  await storage.onModuleInit();
  const projects = new ProjectsService(storage);
  return { root, storage, projects, archive: new ArchiveService(storage, projects) };
}

afterEach(async () => {
  while (storages.length) await storages.pop()?.onApplicationShutdown();
  while (roots.length) await rm(roots.pop()!, { recursive: true, force: true });
  delete process.env.STORYWORLD_DATA_DIR;
  delete process.env.STORYWORLD_BACKUP_DIR;
});

describe('project persistence', () => {
  it('creates a project, snapshots it, and passes an integrity check', async () => {
    const { projects } = await createServices('persistence');
    const created = await projects.create('  灯台 — The Lantern Archive  ');

    expect(created.name).toBe('灯台 — The Lantern Archive');
    expect(created.id).toMatch(/^[0-9a-f-]{36}$/);
    expect((await projects.list(50)).map((project) => project.id)).toContain(created.id);

    const snapshot = await projects.createSnapshot(created.id, 'Before edits');
    expect(snapshot.label).toBe('Before edits');
    expect(snapshot.checksum).toMatch(/^[0-9a-f]{64}$/);
    await expect(projects.integrity(created.id)).resolves.toEqual({
      healthy: true,
      issues: [],
    });
  });

  it('prevents two backend owners from locking the same data root', async () => {
    const { storage } = await createServices('locking');
    const second = new StorageService();
    storages.push(second);

    await expect(second.onModuleInit()).rejects.toThrow(/another storyworld studio process/i);
    expect(storage.isReady()).toBe(true);
  });

  it('backs up a project database before applying a pending migration', async () => {
    const { storage, projects } = await createServices('migration-backup');
    const project = await projects.create('Migration Fixture');
    const handle = storage.openProject(project.id);
    await handle.database
      .deleteFrom('project_migrations')
      .where('id', '=', '0001_project_foundation')
      .execute();
    await handle.database.destroy();

    await storage.migrateExistingProject(
      resolve(storage.projectDirectory(project.id), 'project.sqlite'),
    );
    const backups = await readdir(resolve(storage.paths.backupRoot, 'migrations'));
    expect(backups.some((name) => name.startsWith(project.id))).toBe(true);
  });

  it('restores metadata and keeps a usable safety snapshot', async () => {
    const { projects } = await createServices('restore');
    const project = await projects.create('Original title');
    const target = await projects.createSnapshot(project.id, 'Known good');
    await projects.rename(project.id, 'Changed title');

    await projects.restoreSnapshot(project.id, target.id);

    await expect(projects.get(project.id)).resolves.toMatchObject({ name: 'Original title' });
    expect((await projects.listSnapshots(project.id)).map((snapshot) => snapshot.label)).toContain(
      'Before restore',
    );
  });

  it('rejects imported identities that could escape the project root', async () => {
    const { projects, root } = await createServices('unsafe-id');
    await expect(
      projects.importFromArchive('../../outside', 'Unsafe', {}, resolve(root, 'missing-assets')),
    ).rejects.toMatchObject({ code: 'INVALID_PROJECT_ID' });
  });

  it('round-trips a portable checksummed archive without changing stable identity', async () => {
    const source = await createServices('source');
    const created = await source.projects.create('Portable Story');
    const progress = async () => undefined;
    const exportedPath = await source.archive.exportProject(created.id, progress);
    expect((await stat(exportedPath)).size).toBeGreaterThan(0);

    const destination = await createServices('destination');
    const incomingDirectory = resolve(destination.root, 'incoming');
    await mkdir(incomingDirectory, { recursive: true });
    const incomingPath = resolve(incomingDirectory, 'portable.storyworld');
    await copyFile(exportedPath, incomingPath);
    const imported = await destination.archive.importProject(incomingPath, progress);

    expect(imported).toMatchObject({ id: created.id, name: created.name, status: 'READY' });
    await expect(destination.projects.integrity(imported.id)).resolves.toEqual({
      healthy: true,
      issues: [],
    });
  });
});
