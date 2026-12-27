# Préparation de l'environnement de développement

[Accueil](../../README.md) · [Architecture](../architecture/overview.md) · [Docker](../deployment/docker.md)

## Prérequis logiciels

- **Système d'exploitation** : Linux (`x86_64`, validé sous Ubuntu 24.04.5 LTS / WSL2).
- **Runtime Node.js** : `Node.js 24.24.0` (déclaré dans `.node-version`) et `npm 11.21.3`.
- **Conteneurisation et orchestration** : Docker Engine, Docker Compose, Docker Buildx, `kubectl`, Kustomize et Minikube.

Activation de la version Node.js locale du projet dans un terminal Bash :

```bash
export PATH="$HOME/.local/opt/node-v$(cat .node-version)-linux-x64/bin:$PATH"
node -v   # v24.24.0
npm -v    # 11.21.3
```

## Installation des dépendances

Depuis la racine du dépôt :

```bash
(cd backend && npm ci)
(cd frontend && npm ci)
```

## Contrôles de qualité, tests et compilation

```bash
# Backend NestJS : typage, lint, tests unitaires, tests d'intégration, build et contrôle runtime
(cd backend && npm run typecheck && npm run lint && npm test && npm run test:e2e && npm run build && npm run test:runtime)

# Frontend React : typage, lint, tests Vitest et bundle de production Vite
(cd frontend && npm run typecheck && npm run lint && npm test && npm run build)

# Supervision : tests unitaires autonomes du plugin Python Nagios
python3 infrastructure/nagios/test_check.py
```

## Démarrage local en mode développement ou intégré

- **Mode développement (deux terminaux avec rechargement à chaud)** :
  - Terminal 1 : `cd backend && npm run start:dev` (`http://127.0.0.1:3000`, Swagger sur `/api/docs`)
  - Terminal 2 : `cd frontend && npm run dev` (`http://127.0.0.1:5173`, proxy Vite vers `:3000`)
- **Mode intégré sur processus unique (identique à la production)** :
  ```bash
  (cd frontend && npm run build)
  (cd backend && npm run build && FRONTEND_ENABLED=true SWAGGER_ENABLED=true npm run start:prod)
  ```
  L'interface et l'API REST sont alors servies ensemble sur `http://127.0.0.1:3000/`.
