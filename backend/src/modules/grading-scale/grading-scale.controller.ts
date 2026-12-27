import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiError } from '../../common/errors.js';
import { GradingScaleService } from './grading-scale.service.js';

class MentionDto {
  @ApiProperty({ minimum: 0, maximum: 20, example: 0 }) min!: number;
  @ApiProperty({ example: 'Insuffisant' }) label!: string;
}

class ScaleDto {
  @ApiProperty({ example: '1.0' }) version!: string;
  @ApiProperty({ minimum: 0, maximum: 20, example: 10 }) passingThreshold!: number;
  @ApiProperty({ type: [MentionDto], minItems: 1 }) mentions!: MentionDto[];
}

@ApiTags('Barème')
@Controller('api/v1/grading-scale')
export class GradingScaleController {
  constructor(private readonly grading: GradingScaleService) {}

  @Get()
  @ApiOkResponse({
    type: ScaleDto,
    description: 'Barème actif au démarrage. Chaque borne est incluse jusqu’à la suivante exclue. La dernière inclut 20.',
  })
  @ApiResponse({ status: 429, type: ApiError, description: 'Limite de requêtes atteinte' })
  getScale() {
    return this.grading.scale;
  }
}
