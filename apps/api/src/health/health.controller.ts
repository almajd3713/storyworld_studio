import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthEnvelopeDto } from '../common/response.dto';
import { StorageService } from '../storage/storage.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly storage: StorageService) {}

  @Get('live')
  @ApiOperation({ operationId: 'getLiveness' })
  @ApiOkResponse({ type: HealthEnvelopeDto })
  live() {
    return { data: { status: 'ok' } };
  }

  @Get('ready')
  @ApiOperation({ operationId: 'getReadiness' })
  @ApiOkResponse({ type: HealthEnvelopeDto })
  ready() {
    if (!this.storage.isReady()) {
      throw new ServiceUnavailableException('Storage is not ready.');
    }
    return { data: { status: 'ready' } };
  }
}
