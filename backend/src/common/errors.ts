import {
  ArgumentsHost, BadRequestException, Catch, HttpException, ValidationPipe,
  type ExceptionFilter,
} from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ValidationError } from 'class-validator';
import type { Response } from 'express';

class Detail {
  @ApiProperty({ example: 'items.0.grade' }) field!: string;
  @ApiProperty({ example: 'La note doit être une chaîne de 0 à 20 avec au plus deux décimales.' })
  message!: string;
}

export class ApiError {
  @ApiProperty({ example: 400 }) statusCode!: number;
  @ApiProperty({ example: 'VALIDATION_ERROR' }) error!: string;
  @ApiProperty({ example: 'Les données fournies sont invalides.' }) message!: string;
  @ApiPropertyOptional({ type: [Detail] }) details?: Detail[];
}

function details(errors: ValidationError[], prefix = ''): Detail[] {
  return errors.flatMap(({ property, constraints, children }) => {
    const field = prefix + property;
    const messages = Object.entries(constraints ?? {}).map(([rule, message]) => ({
      field,
      message: rule === 'whitelistValidation' ? 'Propriété non autorisée.' : message,
    }));
    return messages.concat(details(children ?? [], field + '.'));
  });
}

class InvalidData extends BadRequestException {
  constructor(readonly fields: Detail[]) {
    super('Les données fournies sont invalides.');
  }
}

export function validationPipe() {
  return new ValidationPipe({
    transform: true,
    transformOptions: { enableImplicitConversion: false },
    whitelist: true,
    stopAtFirstError: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    validationError: { target: false, value: false },
    exceptionFactory: errors => new InvalidData(details(errors).slice(0, 25)),
  });
}

const failures: Record<number, [string, string]> = {
  400: ['BAD_REQUEST', 'Le corps JSON est invalide.'],
  404: ['NOT_FOUND', 'Ressource introuvable.'],
  413: ['PAYLOAD_TOO_LARGE', 'La requête dépasse la taille autorisée.'],
  415: ['UNSUPPORTED_MEDIA_TYPE', 'Le contenu doit être du JSON UTF-8.'],
  429: ['RATE_LIMITED', 'Trop de requêtes. Réessayez dans un instant.'],
  500: ['INTERNAL_ERROR', 'Une erreur interne est survenue.'],
  503: ['NOT_READY', 'Le service n’est pas encore prêt.'],
};

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (exception instanceof InvalidData) {
      return response.status(400).json({
        statusCode: 400, error: 'VALIDATION_ERROR',
        message: exception.message, details: exception.fields,
      });
    }
    const status = exception instanceof HttpException ? exception.getStatus()
      : (exception as { status?: number } | null)?.status;
    const statusCode = typeof status === 'number' && failures[status] ? status : 500;
    const [error, message] = failures[statusCode]!;
    return response.status(statusCode).json({ statusCode, error, message });
  }
}
