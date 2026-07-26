import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SettingsEnvelopeDto } from '../common/response.dto';
import { StorageService } from '../storage/storage.service';
import { UpdateSettingsDto } from '../projects/project.dto';

@ApiTags('settings')
@Controller('settings')
export class SettingsController {
  constructor(private readonly storage: StorageService) {}

  @Get()
  @ApiOperation({ operationId: 'getSettings' })
  @ApiOkResponse({ type: SettingsEnvelopeDto })
  async get() {
    const rows = await this.storage.catalog().selectFrom('app_settings').selectAll().execute();
    const stored = Object.fromEntries(
      rows.map((row) => [row.key, JSON.parse(row.value_json) as unknown]),
    );
    return {
      data: {
        theme: stored.theme ?? 'system',
        textScale: stored.textScale ?? 1,
        dataLocation: process.env.STORYWORLD_DATA_DIR ? 'custom' : 'default',
        backupLocation: process.env.STORYWORLD_BACKUP_DIR ? 'custom' : 'default',
      },
    };
  }

  @Patch()
  @ApiOperation({ operationId: 'updateSettings' })
  @ApiOkResponse({ type: SettingsEnvelopeDto })
  async update(@Body() body: UpdateSettingsDto) {
    const now = new Date().toISOString();
    for (const [key, value] of Object.entries(body)) {
      await this.storage
        .catalog()
        .insertInto('app_settings')
        .values({ key, value_json: JSON.stringify(value), updated_at: now })
        .onConflict((conflict) =>
          conflict.column('key').doUpdateSet({
            value_json: JSON.stringify(value),
            updated_at: now,
          }),
        )
        .execute();
    }
    return this.get();
  }
}
