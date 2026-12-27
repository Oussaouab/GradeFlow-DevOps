# Architecture du frontend React

[Accueil](../../README.md) · [Vue d'ensemble](overview.md) · [Backend NestJS](backend.md)

## Structure modulaire (`frontend/src/`)

- `calculator/model.ts` : validation pure côté client, normalisation virgule/point, formatage décimal français, génération séquentielle d'identifiants de lignes compatible HTTP (sans dépendance à `crypto.randomUUID`) et persistance du brouillon local (`localStorage`, clé `gradeflow.draft`).
- `calculator/api.ts` et `calculator/useCalculator.ts` : lecture initiale de `/api/v1/config` et `/api/v1/grading-scale`, temporisation (*debounce*) de `380 ms` avant appel à `POST /api/v1/calculator/calculate`, annulation des requêtes obsolètes par `AbortController`, délai maximal de `8 s` et contrôle de cohérence entre le résultat reçu et la version du barème affiché.
- `calculator/Modules.tsx` : gestion dynamique de `1` à `100` modules, association accessible des messages d'erreur (`aria-invalid`, `aria-describedby`) et boîte de dialogue de confirmation avant réinitialisation.
- `calculator/ResultPanel.tsx` et `calculator/ScalePanel.tsx` : jauge visuelle synchronisée avec la mention attribuée, synthèse des sommes pondérées, indication du seuil de réussite et présentation détaillée des tranches du barème actif.
- `calculator/pdf.ts` : génération locale d'un relevé A4 multi-pages conforme à la spécification PDF 1.4 à partir d'un rendu `canvas` haute résolution, sans appel réseau ni bibliothèque externe lourde.
- `components/Header.tsx` et `public/theme.js` : sélection et persistance des thèmes clair, sombre et système sans scintillement initial.

## Intégration en même origine avec NestJS

En production (`FRONTEND_ENABLED=true`), `backend/src/frontend.ts` distribue directement les ressources compilées de `frontend/dist/` sur une liste blanche stricte (`GET` et `HEAD` uniquement) :
- `Cache-Control: no-cache` sur `/`, `/index.html`, `/theme.js`, `/favicon.svg` et les licences ;
- `Cache-Control: public, max-age=31536000, immutable` sur les bundles hachés `/assets/*` ;
- aucun repli SPA aveugle sur les chemins inconnus ou `/api/*`, préservant des réponses JSON `404` déterministes et éliminant tout besoin de politique CORS permissive.
