import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ApiError } from '../../common/errors.js';
import { CalculateDto, ResultDto } from './calculator.dto.js';
import { CalculatorService } from './calculator.service.js';

@ApiTags('Calculateur')
@Controller('api/v1/calculator')
export class CalculatorController {
  constructor(private readonly calculator: CalculatorService) {}

  @Post('calculate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Calculer la moyenne pondérée et la mention après arrondi au centième' })
  @ApiOkResponse({ type: ResultDto })
  @ApiResponse({ status: 400, type: ApiError, description: 'JSON ou données invalides' })
  @ApiResponse({ status: 413, type: ApiError, description: 'Corps supérieur à 128 Kio' })
  @ApiResponse({ status: 415, type: ApiError, description: 'Encodage non pris en charge' })
  @ApiResponse({ status: 429, type: ApiError, description: 'Limite de requêtes atteinte' })
  calculate(@Body() body: CalculateDto): ResultDto {
    return this.calculator.calculate(body.items);
  }
}
