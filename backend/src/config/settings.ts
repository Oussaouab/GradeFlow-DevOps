import { isIP } from 'node:net';
import { fileURLToPath } from 'node:url';
import { getConfigToken } from '@nestjs/config';

export const SETTINGS = getConfigToken('app');
export class ConfigurationError extends Error {}

export function readSettings(env: NodeJS.ProcessEnv) {
  const port = env.PORT ?? '3000';
  const host = env.HOST ?? '127.0.0.1';
  const mode = env.APP_MODE ?? 'university';
  const nodeEnv = env.NODE_ENV ?? 'development';
  const version = env.APP_VERSION ?? 'development';
  const commit = env.APP_COMMIT;
  const frontend = env.FRONTEND_ENABLED ?? 'false';
  const swagger = env.SWAGGER_ENABLED ?? (nodeEnv === 'production' ? 'false' : 'true');
  const scalePath = env.GRADING_SCALE_PATH ??
    fileURLToPath(new URL('../../config/grading-scale.json', import.meta.url));

  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535)
    throw new ConfigurationError('PORT doit être un entier de 1 à 65535.');
  if (!isIP(host) && host !== 'localhost')
    throw new ConfigurationError('HOST doit être une adresse IP ou localhost.');
  if (mode !== 'university')
    throw new ConfigurationError('APP_MODE non pris en charge. Seul university est disponible.');
  if (!['development', 'test', 'production'].includes(nodeEnv))
    throw new ConfigurationError('NODE_ENV doit valoir development, test ou production.');
  if (!/^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,63}$/.test(version))
    throw new ConfigurationError('APP_VERSION invalide.');
  if (commit !== undefined && !/^[a-f0-9]{7,40}$/i.test(commit))
    throw new ConfigurationError('APP_COMMIT doit être un identifiant Git hexadécimal.');
  if (frontend !== 'true' && frontend !== 'false')
    throw new ConfigurationError('FRONTEND_ENABLED doit valoir true ou false.');
  if (swagger !== 'true' && swagger !== 'false')
    throw new ConfigurationError('SWAGGER_ENABLED doit valoir true ou false.');
  if (!scalePath.trim()) throw new ConfigurationError('GRADING_SCALE_PATH est vide.');

  return Object.freeze({
    port: Number(port), host, mode, nodeEnv, version, commit, scalePath,
    frontend: frontend === 'true',
    swagger: swagger === 'true',
    features: Object.freeze({
      calculator: true, gradingScale: true,
    }),
  });
}

export type Settings = ReturnType<typeof readSettings>;
export const APP_NAME = 'GradeFlow';
