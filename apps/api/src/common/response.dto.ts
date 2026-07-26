import { ApiProperty } from '@nestjs/swagger';

export class ProjectDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: ['READY', 'RECOVERY_REQUIRED'] })
  status!: 'READY' | 'RECOVERY_REQUIRED';

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ format: 'date-time' })
  lastOpenedAt!: string;
}

export class SnapshotDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  label!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty()
  checksum!: string;
}

export class JobDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['EXPORT', 'IMPORT', 'INTEGRITY', 'RESTORE'] })
  type!: 'EXPORT' | 'IMPORT' | 'INTEGRITY' | 'RESTORE';

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  projectId!: string | null;

  @ApiProperty({ enum: ['queued', 'running', 'succeeded', 'failed', 'cancelled'] })
  status!: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';

  @ApiProperty({ minimum: 0, maximum: 100 })
  progress!: number;

  @ApiProperty({ type: String, nullable: true })
  message!: string | null;

  @ApiProperty({ type: String, nullable: true })
  downloadUrl!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class SettingsDto {
  @ApiProperty({ enum: ['system', 'light', 'dark'] })
  theme!: 'system' | 'light' | 'dark';

  @ApiProperty({ minimum: 0.8, maximum: 1.5 })
  textScale!: number;

  @ApiProperty({ enum: ['default', 'custom'] })
  dataLocation!: 'default' | 'custom';

  @ApiProperty({ enum: ['default', 'custom'] })
  backupLocation!: 'default' | 'custom';
}

export class HealthDto {
  @ApiProperty({ enum: ['ok', 'ready'] })
  status!: 'ok' | 'ready';
}

export class ProjectEnvelopeDto {
  @ApiProperty({ type: ProjectDto })
  data!: ProjectDto;
}

export class ProjectListMetaDto {
  @ApiProperty({ type: String, nullable: true })
  nextCursor!: string | null;
}

export class ProjectListEnvelopeDto {
  @ApiProperty({ type: [ProjectDto] })
  data!: ProjectDto[];

  @ApiProperty({ type: ProjectListMetaDto })
  meta!: ProjectListMetaDto;
}

export class SnapshotEnvelopeDto {
  @ApiProperty({ type: SnapshotDto })
  data!: SnapshotDto;
}

export class SnapshotListEnvelopeDto {
  @ApiProperty({ type: [SnapshotDto] })
  data!: SnapshotDto[];
}

export class JobEnvelopeDto {
  @ApiProperty({ type: JobDto })
  data!: JobDto;
}

export class SettingsEnvelopeDto {
  @ApiProperty({ type: SettingsDto })
  data!: SettingsDto;
}

export class HealthEnvelopeDto {
  @ApiProperty({ type: HealthDto })
  data!: HealthDto;
}
