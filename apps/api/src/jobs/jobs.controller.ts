import { Controller, Get, Param, Post, Res } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { basename } from 'node:path';
import { JobEnvelopeDto } from '../common/response.dto';
import { JobsService } from './jobs.service';

@ApiTags('jobs')
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get(':jobId')
  @ApiOperation({ operationId: 'getJob' })
  @ApiOkResponse({ type: JobEnvelopeDto })
  async get(@Param('jobId') jobId: string) {
    return { data: await this.jobs.get(jobId) };
  }

  @Post(':jobId/cancel')
  @ApiOperation({ operationId: 'cancelJob' })
  @ApiCreatedResponse({ type: JobEnvelopeDto })
  async cancel(@Param('jobId') jobId: string) {
    return { data: await this.jobs.cancel(jobId) };
  }

  @Get(':jobId/download')
  @ApiOperation({ operationId: 'downloadJobResult' })
  @ApiOkResponse({
    schema: { type: 'string', format: 'binary' },
  })
  async download(@Param('jobId') jobId: string, @Res() response: Response): Promise<void> {
    const path = await this.jobs.downloadPath(jobId);
    response.download(path, basename(path));
  }
}
