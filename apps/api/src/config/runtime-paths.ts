import { resolve } from 'node:path';
import envPaths from 'env-paths';

export type RuntimePaths = {
  dataRoot: string;
  backupRoot: string;
  projectsRoot: string;
  stagingRoot: string;
  uploadsRoot: string;
  catalogPath: string;
};

export function resolveRuntimePaths(): RuntimePaths {
  const defaults = envPaths('Storyworld Studio', { suffix: '' });
  const dataRoot = resolve(process.env.STORYWORLD_DATA_DIR ?? defaults.data);
  const backupRoot = resolve(process.env.STORYWORLD_BACKUP_DIR ?? `${defaults.data}-backups`);
  const stagingRoot = resolve(dataRoot, 'staging');
  return {
    dataRoot,
    backupRoot,
    projectsRoot: resolve(dataRoot, 'projects'),
    stagingRoot,
    uploadsRoot: resolve(stagingRoot, 'uploads'),
    catalogPath: resolve(dataRoot, 'catalog.sqlite'),
  };
}
