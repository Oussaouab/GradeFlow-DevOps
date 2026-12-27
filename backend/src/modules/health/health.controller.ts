import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { ApiError } from '../../common/errors.js';
import { GradingScaleService } from '../grading-scale/grading-scale.service.js';

class HealthDto {
  @ApiProperty({ enum: ['alive', 'ready'] }) status!: string;
}

@ApiTags('Exploitation')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly grading: GradingScaleService) {}

  @Get('live')
  @ApiOkResponse({ type: HealthDto, description: 'Processus vivant (alive).' })
  live() {
    return { status: 'alive' };
  }

  @Get('ready')
  @ApiOkResponse({ type: HealthDto, description: 'Barème chargé et validé (ready).' })
  @ApiResponse({ status: 503, type: ApiError, description: 'Barème indisponible.' })
  ready() {
    if (!this.grading.scale?.mentions.length) throw new ServiceUnavailableException();
    return { status: 'ready' };
  }
}
