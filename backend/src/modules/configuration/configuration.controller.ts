import { Controller, Get, Inject } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiError } from '../../common/errors.js';
import { APP_NAME, SETTINGS, type Settings } from '../../config/settings.js';

class FeaturesDto {
  @ApiProperty({ example: true }) calculator!: boolean;
  @ApiProperty({ example: true }) gradingScale!: boolean;
}

class PublicConfigDto {
  @ApiProperty({ example: APP_NAME }) name!: string;
  @ApiProperty({ enum: ['university'] }) mode!: string;
  @ApiProperty() features!: FeaturesDto;
}

@ApiTags('Configuration')
@Controller('api/v1/config')
export class ConfigurationController {
  constructor(@Inject(SETTINGS) private readonly settings: Settings) {}

  @Get()
  @ApiOkResponse({ type: PublicConfigDto, description: 'Mode et fonctionnalités publiques.' })
  @ApiResponse({ status: 429, type: ApiError, description: 'Limite de requêtes atteinte' })
  config(): PublicConfigDto {
    return { name: APP_NAME, mode: this.settings.mode, features: this.settings.features };
  }
}
