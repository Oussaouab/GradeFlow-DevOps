import { readFileSync } from 'node:fs';
import { ConfigurationError } from '../../config/settings.js';

export interface Scale {
  readonly version: string;
  readonly passingThreshold: number;
  readonly mentions: readonly Readonly<{ min: number; label: string }>[];
}

function invalid(reason: string): never {
  throw new ConfigurationError('Barème invalide. ' + reason);
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function threshold(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 20;
}

export function validateScale(data: unknown): Scale {
  if (!object(data)) invalid('Un objet JSON est attendu.');
  const { version, passingThreshold, mentions } = data;
  if (typeof version !== 'string' || !version.trim()) invalid('Version obligatoire.');
  if (!threshold(passingThreshold)) invalid('Seuil de réussite attendu entre 0 et 20.');
  if (!Array.isArray(mentions) || !mentions.length) invalid('Au moins une mention est requise.');

  let previous = -1;
  const rules = mentions.map((rule: unknown, index) => {
    if (!object(rule) || !threshold(rule.min)) invalid('Chaque borne doit être entre 0 et 20.');
    if (index === 0 && rule.min !== 0) invalid('La première borne doit être zéro.');
    if (rule.min <= previous) invalid('Les bornes doivent être strictement croissantes.');
    if (typeof rule.label !== 'string' || !rule.label.trim()) invalid('Libellé obligatoire.');
    previous = rule.min;
    return Object.freeze({ min: rule.min, label: rule.label.trim() });
  });
  return Object.freeze({ version: version.trim(), passingThreshold, mentions: Object.freeze(rules) });
}

export function loadScale(path: string): Scale {
  let source: string;
  try {
    source = readFileSync(path, 'utf8');
  } catch {
    invalid('Fichier inaccessible. Vérifiez GRADING_SCALE_PATH et les permissions.');
  }
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    invalid('Le fichier ne contient pas de JSON valide.');
  }
  return validateScale(data);
}
