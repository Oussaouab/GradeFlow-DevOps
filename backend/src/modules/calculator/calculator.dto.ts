import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsObject, IsString,
  Matches, MaxLength, ValidateIf, ValidateNested,
} from 'class-validator';
import type { GradeItem } from './calculator.service.js';

const grade = /^(?:(?:[0-9]|1[0-9])(?:\.[0-9]{1,2})?|20(?:\.0{1,2})?)$/;
const coefficient = /^(?:0\.(?:0[1-9]|[1-9][0-9]?)|[1-9][0-9]?(?:\.[0-9]{1,2})?|100(?:\.0{1,2})?)$/;

export class ItemDto implements GradeItem {
  @ApiPropertyOptional({ maxLength: 100, example: 'DevOps II' })
  @ValidateIf((_object, value) => value !== undefined)
  @MaxLength(100, { message: 'Le nom du module est limité à 100 caractères.' })
  @IsString({ message: 'Le nom du module doit être une chaîne.' })
  moduleName?: string;

  @ApiProperty({ example: '12.00', pattern: grade.source, description: 'Note de 0 à 20, point et deux décimales au maximum.' })
  @Matches(grade, { message: 'La note doit être une chaîne de 0 à 20 avec au plus deux décimales.' })
  grade!: string;

  @ApiProperty({ example: '2.00', pattern: coefficient.source, description: 'Coefficient de 0.01 à 100, deux décimales au maximum.' })
  @Matches(coefficient, { message: 'Le coefficient doit être une chaîne de 0.01 à 100 avec au plus deux décimales.' })
  coefficient!: string;
}

export class CalculateDto {
  @ApiProperty({ type: [ItemDto], minItems: 1, maxItems: 100, example: [
    { moduleName: 'DevOps II', grade: '12.00', coefficient: '2.00' },
    { moduleName: 'DevSecOps', grade: '16.00', coefficient: '3.00' },
  ] })
  @IsArray({ message: 'La liste de modules est obligatoire.' })
  @ArrayMinSize(1, { message: 'Un module au minimum est requis.' })
  @ArrayMaxSize(100, { message: 'La limite est de 100 modules.' })
  @IsObject({ each: true, message: 'Chaque module doit être un objet.' })
  @ValidateNested({ each: true, message: 'Module invalide.' })
  @Type(() => ItemDto)
  items!: ItemDto[];
}

class CalculatedItemDto {
  @ApiPropertyOptional({ example: 'DevOps II' }) moduleName?: string;
  @ApiProperty({ example: '12.00' }) grade!: string;
  @ApiProperty({ example: '2.00' }) coefficient!: string;
  @ApiProperty({ example: '24.0000' }) weightedValue!: string;
}

export class ResultDto {
  @ApiProperty({ type: [CalculatedItemDto], example: [
    { moduleName: 'DevOps II', grade: '12.00', coefficient: '2.00', weightedValue: '24.0000' },
    { moduleName: 'DevSecOps', grade: '16.00', coefficient: '3.00', weightedValue: '48.0000' },
  ] }) items!: CalculatedItemDto[];
  @ApiProperty({ example: '5.00' }) totalCoefficients!: string;
  @ApiProperty({ example: '72.0000' }) weightedSum!: string;
  @ApiProperty({ example: '14.40' }) weightedAverage!: string;
  @ApiProperty({ example: 'Bien' }) mention!: string;
  @ApiProperty({ example: '10.00' }) passingThreshold!: string;
  @ApiProperty({ example: true, description: 'Seuil de réussite atteint. Résultat indicatif.' }) thresholdReached!: boolean;
  @ApiProperty({ example: '1.0' }) gradingScaleVersion!: string;
}
