import { Controller, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { mkdirSync } from 'node:fs';
import { basename } from 'node:path';
import { v7 as uuidv7 } from 'uuid';
import { resolveRuntimePaths } from '../config/runtime-paths';
import { JobEnvelopeDto } from '../common/response.dto';
import { JobsService } from '../jobs/jobs.service';
import { ProjectsService } from '../projects/projects.service';
import { ArchiveService } from './archive.service';

const uploadRoot = resolveRuntimePaths().uploadsRoot;
mkdirSync(uploadRoot, { recursive: true });

@ApiTags('maintenance')
@Controller()
export class ArchiveController {
  constructor(
    private readonly archive: ArchiveService,
    private readonly jobs: JobsService,
    private readonly projects: ProjectsService,
  ) {}

  @Post('projects/:projectId/exports')
  @ApiOperation({ operationId: 'exportProject' })
  @ApiCreatedResponse({ type: JobEnvelopeDto })
  async export(@Param('projectId') projectId: string) {
    await this.projects.get(projectId);
    return {
      data: await this.jobs.create('EXPORT', projectId, async (progress) => ({
        resultPath: await this.archive.exportProject(projectId, progress),
        message: 'Portable project archive is ready.',
      })),
    };
  }

  @Post('imports')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ operationId: 'importProject' })
  @ApiCreatedResponse({ type: JobEnvelopeDto })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: uploadRoot,
        filename: (_request, file, callback) =>
          callback(null, `${uuidv7()}-${basename(file.originalname)}`),
      }),
      limits: { fileSize: 2 * 1024 * 1024 * 1024, files: 1 },
    }),
  )
  async import(@UploadedFile() file: Express.Multer.File) {
    return {
      data: await this.jobs.create('IMPORT', null, async (progress) => {
        const project = await this.archive.importProject(file.path, progress);
        return { message: `Imported ${project.name}` };
      }),
    };
  }

  @Post('projects/:projectId/integrity-checks')
  @ApiOperation({ operationId: 'checkProjectIntegrity' })
  @ApiCreatedResponse({ type: JobEnvelopeDto })
  async integrity(@Param('projectId') projectId: string) {
    return {
      data: await this.jobs.create('INTEGRITY', projectId, async (progress) => {
        await progress(50, 'Checking project');
        const result = await this.projects.integrity(projectId);
        return {
          message: result.healthy ? 'Project is healthy.' : result.issues.join(' '),
        };
      }),
    };
  }

  @Post('projects/:projectId/snapshots/:snapshotId/restore')
  @ApiOperation({ operationId: 'restoreSnapshot' })
  @ApiCreatedResponse({ type: JobEnvelopeDto })
  async restore(@Param('projectId') projectId: string, @Param('snapshotId') snapshotId: string) {
    return {
      data: await this.jobs.create('RESTORE', projectId, async (progress) => {
        await progress(20, 'Creating safety snapshot');
        await this.projects.restoreSnapshot(projectId, snapshotId);
        return { message: 'Snapshot restored.' };
      }),
    };
  }
}
