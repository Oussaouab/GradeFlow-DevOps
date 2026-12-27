# Architecture du backend NestJS

[Accueil](../../README.md) · [Vue d'ensemble](overview.md) · [Frontend React](frontend.md) · [Sécurité](security.md)

## Organisation modulaire

La fabrique `createApplication()` (`backend/src/application.ts`) est partagée entre le point d'entrée de production (`backend/src/main.ts`) et les tests d'intégration Supertest. Le module racine `AppModule` assemble cinq composants découplés :

- `GradingScaleModule` : lecture, validation stricte et gel en mémoire (`Object.freeze`) du barème JSON au démarrage ; évaluation de la mention et de l'atteinte du seuil de réussite.
- `CalculatorModule` : validation du contrat décimal (`CalculateDto`) et calcul pondéré exact en `BigInt` (`CalculatorService`).
- `ConfigurationController` : exposition du mode actif et des fonctionnalités publiques (`GET /api/v1/config`).
- `VersionController` : exposition du nom du service, de la version (`APP_VERSION`) et de la révision Git (`APP_COMMIT`) sur `GET /api/v1/version`, complétée en `v2.0.0` par l'en-tête HTTP `X-GradeFlow-Version`.
- `HealthController` : sondes `GET /health/live` et `GET /health/ready`, exclues de la limitation de débit (`@SkipThrottle()`).

## Contrat API REST

| Méthode et route | Codes HTTP | Rôle |
| --- | --- | --- |
| `POST /api/v1/calculator/calculate` | `200`, `400`, `413`, `415`, `429` | Calcule les produits pondérés à 4 décimales, la somme des coefficients, la somme pondérée, la moyenne arrondie à 2 décimales, la mention et l'atteinte du seuil. |
| `GET /api/v1/grading-scale` | `200`, `429` | Retourne la version, le seuil numérique de réussite et les tranches ordonnées du barème actif. |
| `GET /api/v1/config` | `200`, `429` | Expose le nom du service, le mode `university` et les indicateurs `calculator` et `gradingScale`. |
| `GET /api/v1/version` | `200`, `429` | Retourne le nom, la version applicative et le commit Git injecté au build. |
| `GET /health/live` | `200` | Sonde de vivacité (`{"status":"alive"}`). |
| `GET /health/ready` | `200`, `503` | Sonde de disponibilité vérifiant la présence d'un barème valide en mémoire (`{"status":"ready"}`). |
| `GET /api/docs` et `/api/docs-json` | `200`, `404` | Interface Swagger UI et spécification OpenAPI 3 lorsque `SWAGGER_ENABLED=true`. |

## Calcul exact en `BigInt` et règles d'arrondi

Les notes ($g_i \in [0; 20]$) et les coefficients ($c_i \in [0{,}01; 100]$) sont reçus sous forme de chaînes décimales validées par expressions régulières (au plus deux décimales, sans signe ni notation exponentielle). Chaque valeur est convertie en centièmes entiers `BigInt`. Le produit pondéré est exprimé en dix-millièmes ($p_i = g_i \times c_i$), puis la moyenne pondérée subit un unique arrondi au demi supérieur (*half-up*) :

```ts
const rounded = sum / total + (2n * (sum % total) >= total ? 1n : 0n);
```

Cette approche élimine toute erreur de représentation binaire IEEE 754 (`9,994` → `9,99`, `9,995` → `10,00`, `14,125` → `14,13`).

## Variables d'environnement

| Variable | Défaut | Description |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Adresse IP d'écoute (`0.0.0.0` en conteneur). |
| `PORT` | `3000` | Port TCP d'écoute (`1` à `65535`). |
| `NODE_ENV` | `development` | Environnement (`development`, `test`, `production`). |
| `APP_MODE` | `university` | Mode d'exécution validé au démarrage. |
| `FRONTEND_ENABLED` | `false` | Active la distribution de `frontend/dist/` par NestJS (`true` en image Docker et Kubernetes). |
| `SWAGGER_ENABLED` | `true` hors prod | Active `/api/docs` et `/api/docs-json`. |
| `GRADING_SCALE_PATH` | `backend/config/grading-scale.json` | Chemin du fichier JSON de barème lu au démarrage. |
| `APP_VERSION` | `development` | Version applicative retournée par `/api/v1/version` et `X-GradeFlow-Version`. |
| `APP_COMMIT` | *(optionnel)* | Empreinte Git hexadécimale (7 à 40 caractères). |
