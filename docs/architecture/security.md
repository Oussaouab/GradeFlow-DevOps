# Sécurité et durcissement DevSecOps

[Accueil](../../README.md) · [Vue d'ensemble](overview.md) · [Backend NestJS](backend.md)

## Sécurité applicative

- **Validation stricte des entrées** : limite de charge utile JSON à `128 Kio`, `reviver` JSON bloquant `__proto__`, `prototype` et `constructor`, `ValidationPipe` NestJS (`whitelist: true`, `forbidNonWhitelisted: true`) et validation décimale par expressions régulières.
- **Masquage des erreurs internes** : `ErrorFilter` retourne une enveloppe JSON uniforme (`statusCode`, `error`, `message`, `details` borné à 25 entrées) sans jamais divulguer de pile d'exécution.
- **En-têtes HTTP et limitation de débit** : Helmet active `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` et masque `X-Powered-By`. `@nestjs/throttler` limite les routes publiques à `300` requêtes/minute/IP tout en exemptant `/health/*`.

## Durcissement conteneur et analyse Trivy

- **Image minimale `FROM scratch`** : base `node:24.24.0-alpine3.25` épinglée par digest SHA-256, mise à jour explicite des paquets BusyBox `1.38.0-r13` (`CVE-2026-38753`), suppression de `npm`, `npx`, `yarn`, `corepack` et `typescript`, exécution non-root `1000:1000` avec `node` en PID 1 (`STOPSIGNAL SIGTERM`).
- **Exécution en lecture seule** : `read_only: true` / `readOnlyRootFilesystem: true`, `cap_drop: [ALL]`, `allowPrivilegeEscalation: false`, `no-new-privileges:true`, profil `seccompProfile: RuntimeDefault` et `PodSecurity: restricted`.
- **Porte de sécurité Trivy bloquante** : analyse de l'archive OCI sur disque (sans accès au socket Docker) couvrant paquets Alpine (`os-pkgs`), dépendances Node.js (`lang-pkgs`) et recherche de secrets. Toute vulnérabilité `CRITICAL` ou `HIGH` et tout secret détecté interrompent la livraison (`scripts/check-trivy.py`). Bilan vérifié : **0 vulnérabilité** (toutes sévérités confondues) et **0 secret**.

## Sécurité de la chaîne de livraison

- **Registre privé TLS 1.3** : autorité dédiée `GradeFlow Lab CA`, certificat X.509 lié à `IP:172.17.0.1`, comptes `htpasswd` (`bcrypt`) distincts par rôle, interdiction d'écrasement de tag (`HTTP 404` requis avant push) et déploiement exclusivement par digest SHA-256.
- **Cloisonnement Jenkins et RBAC Kubernetes** : contrôleur sans exécuteur ni socket Docker, clé SSH GitHub en lecture seule, trois Credentials isolés dans le dossier `GradeFlow`, et rôle RBAC `gradeflow-delivery` restreint au seul `Deployment` `gradeflow` et aux `ConfigMaps` du namespace `gradeflow-university` (aucun accès aux `Secrets`, à `pods/exec` ni aux autres namespaces).
