import { HttpStatus, Injectable } from '@nestjs/common';
import { access } from 'node:fs/promises';
import { v7 as uuidv7 } from 'uuid';
import { ApiError } from '../common/api-error';
import { StorageService } from '../storage/storage.service';

export type JobType = 'EXPORT' | 'IMPORT' | 'INTEGRITY' | 'RESTORE';
export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export type JobView = {
  id: string;
  type: JobType;
  projectId: string | null;
  status: JobStatus;
  progress: number;
  message: string | null;
  downloadUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

type JobResult = { resultPath?: string; message?: string };
type JobTask = (progress: (value: number, message?: string) => Promise<void>) => Promise<JobResult>;

@Injectable()
export class JobsService {
  private queue = Promise.resolve();

  constructor(private readonly storage: StorageService) {}

  async create(type: JobType, projectId: string | null, task: JobTask): Promise<JobView> {
    const id = uuidv7();
    const now = new Date().toISOString();
    await this.storage
      .catalog()
      .insertInto('jobs')
      .values({
        id,
        type,
        project_id: projectId,
        status: 'queued',
        progress: 0,
        message: null,
        result_path: null,
        payload_json: null,
        created_at: now,
        updated_at: now,
      })
      .execute();

    this.queue = this.queue
      .then(async () => {
        const current = await this.row(id);
        if (current.status === 'cancelled') return;
        await this.update(id, { status: 'running', progress: 1 });
        try {
          const result = await task(async (progress, message) => {
            await this.update(id, {
              progress: Math.max(1, Math.min(99, Math.round(progress))),
              ...(message !== undefined ? { message } : {}),
            });
          });
          await this.update(id, {
            status: 'succeeded',
            progress: 100,
            message: result.message ?? 'Completed',
            result_path: result.resultPath ?? null,
          });
        } catch (error) {
          await this.update(id, {
            status: 'failed',
            progress: 100,
            message: error instanceof ApiError ? error.message : 'Operation failed safely.',
          });
        }
      })
      .catch(() => undefined);

    return this.get(id);
  }

  async get(id: string): Promise<JobView> {
    return this.toView(await this.row(id));
  }

  async cancel(id: string): Promise<JobView> {
    const row = await this.row(id);
    if (row.status !== 'queued') {
      throw new ApiError(
        'JOB_NOT_CANCELLABLE',
        'Only queued jobs can be cancelled.',
        HttpStatus.CONFLICT,
      );
    }
    await this.update(id, { status: 'cancelled', progress: 100, message: 'Cancelled' });
    return this.get(id);
  }

  async downloadPath(id: string): Promise<string> {
    const row = await this.row(id);
    if (row.status !== 'succeeded' || !row.result_path) {
      throw new ApiError(
        'JOB_DOWNLOAD_UNAVAILABLE',
        'This job does not have a completed download.',
        HttpStatus.CONFLICT,
      );
    }
    try {
      await access(row.result_path);
    } catch {
      throw new ApiError(
        'JOB_DOWNLOAD_MISSING',
        'The generated file is no longer available.',
        HttpStatus.NOT_FOUND,
      );
    }
    return row.result_path;
  }

  private async row(id: string) {
    const row = await this.storage
      .catalog()
      .selectFrom('jobs')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    if (!row) throw new ApiError('JOB_NOT_FOUND', 'Job not found.', HttpStatus.NOT_FOUND);
    return row;
  }

  private async update(
    id: string,
    values: Partial<{
      status: JobStatus;
      progress: number;
      message: string | null;
      result_path: string | null;
    }>,
  ): Promise<void> {
    await this.storage
      .catalog()
      .updateTable('jobs')
      .set({ ...values, updated_at: new Date().toISOString() })
      .where('id', '=', id)
      .execute();
  }

  private toView(row: Awaited<ReturnType<JobsService['row']>>): JobView {
    return {
      id: row.id,
      type: row.type,
      projectId: row.project_id,
      status: row.status,
      progress: row.progress,
      message: row.message,
      downloadUrl: row.result_path ? `/api/v1/jobs/${row.id}/download` : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
