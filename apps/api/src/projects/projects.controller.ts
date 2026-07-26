import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ProjectEnvelopeDto,
  ProjectListEnvelopeDto,
  SnapshotEnvelopeDto,
  SnapshotListEnvelopeDto,
} from '../common/response.dto';
import {
  CreateProjectDto,
  CreateSnapshotDto,
  ListProjectsQueryDto,
  UpdateProjectDto,
} from './project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('projects')
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  @ApiOperation({ operationId: 'listProjects' })
  @ApiOkResponse({ type: ProjectListEnvelopeDto })
  async list(@Query() query: ListProjectsQueryDto) {
    return {
      data: await this.projects.list(query.limit),
      meta: { nextCursor: null },
    };
  }

  @Post()
  @ApiOperation({ operationId: 'createProject' })
  @ApiCreatedResponse({ type: ProjectEnvelopeDto })
  async create(@Body() body: CreateProjectDto) {
    return { data: await this.projects.create(body.name) };
  }

  @Get(':projectId')
  @ApiOperation({ operationId: 'getProject' })
  @ApiOkResponse({ type: ProjectEnvelopeDto })
  async get(@Param('projectId') projectId: string) {
    return { data: await this.projects.get(projectId) };
  }

  @Patch(':projectId')
  @ApiOperation({ operationId: 'updateProject' })
  @ApiOkResponse({ type: ProjectEnvelopeDto })
  async update(@Param('projectId') projectId: string, @Body() body: UpdateProjectDto) {
    return { data: await this.projects.rename(projectId, body.name) };
  }

  @Post(':projectId/open')
  @ApiOperation({ operationId: 'openProject' })
  @ApiCreatedResponse({ type: ProjectEnvelopeDto })
  async open(@Param('projectId') projectId: string) {
    return { data: await this.projects.open(projectId) };
  }

  @Get(':projectId/snapshots')
  @ApiOperation({ operationId: 'listSnapshots' })
  @ApiOkResponse({ type: SnapshotListEnvelopeDto })
  async snapshots(@Param('projectId') projectId: string) {
    return { data: await this.projects.listSnapshots(projectId) };
  }

  @Post(':projectId/snapshots')
  @ApiOperation({ operationId: 'createSnapshot' })
  @ApiCreatedResponse({ type: SnapshotEnvelopeDto })
  async createSnapshot(@Param('projectId') projectId: string, @Body() body: CreateSnapshotDto) {
    return { data: await this.projects.createSnapshot(projectId, body.label) };
  }
}
