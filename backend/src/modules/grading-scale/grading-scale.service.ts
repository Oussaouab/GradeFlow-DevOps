import { Inject, Injectable } from '@nestjs/common';
import { SETTINGS, type Settings } from '../../config/settings.js';
import { loadScale, type Scale } from './scale.js';

@Injectable()
export class GradingScaleService {
  readonly scale: Scale;

  constructor(@Inject(SETTINGS) settings: Settings) {
    this.scale = loadScale(settings.scalePath);
  }

  evaluate(roundedAverage: string) {
    // Aucune opération arithmétique flottante. On compare le résultat déjà arrondi
    // aux bornes numériques du JSON, y compris les seuils indépendants des mentions.
    const average = Number(roundedAverage);
    const { mentions, version, passingThreshold } = this.scale;
    let selected = mentions[0]!;
    for (const rule of mentions) {
      if (average < rule.min) break;
      selected = rule;
    }
    const raw = String(passingThreshold);
    return {
      mention: selected.label,
      passingThreshold: /e|\.\d{2}/i.test(raw) ? raw : raw + (raw.includes('.') ? '0' : '.00'),
      thresholdReached: average >= passingThreshold,
      gradingScaleVersion: version,
    };
  }
}
