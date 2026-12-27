import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiPropertyOptional, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiError } from '../../common/errors.js';
import { APP_NAME, SETTINGS, type Settings } from '../../config/settings.js';

class VersionDto {
  @ApiProperty({ example: APP_NAME }) name!: string;
  @ApiProperty({ example: 'development' }) version!: string;
  @ApiPropertyOptional({ description: 'Identifiant Git injecté au déploiement.' }) commit?: string;
}

@ApiTags('Exploitation')
@Controller('api/v1/version')
export class VersionController {
  constructor(@Inject(SETTINGS) private readonly settings: Settings) {}

  @Get()
  @ApiOkResponse({ type: VersionDto, description: 'Version applicative déclarée.' })
  @ApiResponse({ status: 429, type: ApiError, description: 'Limite de requêtes atteinte' })
  version(): VersionDto {
    const { version, commit } = this.settings;
    return { name: APP_NAME, version, commit };
  }
}
