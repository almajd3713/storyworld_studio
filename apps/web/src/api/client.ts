import {
  checkProjectIntegrity,
  createProject,
  createSnapshot,
  exportProject,
  getJob,
  getProject,
  getReadiness,
  getSettings,
  importProject,
  listProjects,
  listSnapshots,
  openProject,
  restoreSnapshot,
  updateProject,
  updateSettings,
  type JobDto,
  type ProjectDto,
  type SettingsDto,
  type SnapshotDto,
} from '@storyworld/contracts';

export type Project = ProjectDto;
export type Snapshot = SnapshotDto;
export type Job = JobDto;
export type Settings = SettingsDto;

export const api = {
  ready: async () => (await getReadiness()).data,
  projects: async () => (await listProjects()).data,
  project: async (id: string) => (await getProject(id)).data,
  createProject: async (name: string) => (await createProject({ name })).data,
  renameProject: async (id: string, name: string) => (await updateProject(id, { name })).data,
  openProject: async (id: string) => (await openProject(id)).data,
  snapshots: async (id: string) => (await listSnapshots(id)).data,
  createSnapshot: async (id: string, label?: string) =>
    (await createSnapshot(id, label === undefined ? {} : { label })).data,
  exportProject: async (id: string) => (await exportProject(id)).data,
  checkIntegrity: async (id: string) => (await checkProjectIntegrity(id)).data,
  restoreSnapshot: async (projectId: string, snapshotId: string) =>
    (await restoreSnapshot(projectId, snapshotId)).data,
  importProject: async (file: File) => (await importProject({ file })).data,
  job: async (id: string) => (await getJob(id)).data,
  settings: async () => (await getSettings()).data,
  updateSettings: async (settings: Pick<Settings, 'theme' | 'textScale'>) =>
    (await updateSettings(settings)).data,
};
