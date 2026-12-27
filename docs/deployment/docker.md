# Conteneurisation Docker, Docker Compose et analyse Trivy

[Accueil](../../README.md) · [Registre privé TLS](../../infrastructure/registry/README.md) · [Kubernetes](kubernetes.md)

## Construction multi-stage avec Docker Buildx

Le `Dockerfile` multi-stage épingle `node:24.24.0-alpine3.25` par digest SHA-256, compile séparément le frontend Vite et le backend NestJS, installe uniquement les dépendances de production (`npm ci --omit=dev --omit=optional`), applique les correctifs BusyBox `1.38.0-r13` (`CVE-2026-38753`), retire les gestionnaires de paquets JavaScript puis assemble une image finale `FROM scratch` exécutée sous l'utilisateur non-root `1000:1000`.

```bash
rev=$(git rev-parse HEAD)
ver=$(cat RELEASE)
export GRADEFLOW_IMAGE="gradeflow:${ver}"

docker buildx build --builder default --load --platform linux/amd64 \
  --build-arg VERSION="${ver}" \
  --build-arg REVISION="${rev}" \
  --build-arg SOURCE_DATE_EPOCH="$(git log -1 --format=%ct)" \
  -t "${GRADEFLOW_IMAGE}" .
```

## Exécution durcie avec Docker Compose

Le fichier `compose.yaml` démarre l'unique service `gradeflow` sur `127.0.0.1:3000` avec système de fichiers racine en lecture seule (`read_only: true`), retrait de toutes les capacités Linux (`cap_drop: [ALL]`), `no-new-privileges:true`, limites `384m` RAM / `1.0` CPU / `128` PIDs, montage du barème JSON en lecture seule et sonde `healthcheck` sur `/health/ready` :

```bash
export GRADEFLOW_IMAGE=gradeflow:v2.0.0
docker compose up -d --wait --pull never
VERSION=v2.0.0 node scripts/check-container.mjs
```

## Vérification du barème dynamique sans reconstruction

Le script `scripts/check-scale.sh` démarre un projet Compose isolé sur un port dédié (`13004` par défaut), vérifie le barème `1.0` (*Bien*), remplace le fichier monté par le barème alternatif `test-2` (*À consolider* / *Solide*), vérifie le rejet contrôlé (`exit 1`) d'un barème invalide, puis restaure le barème initial en prouvant la conservation du même identifiant d'image et de conteneur :

```bash
GRADEFLOW_IMAGE=gradeflow:v2.0.0 scripts/check-scale.sh
```

## Analyse de sécurité Trivy hors socket

Le script `scripts/scan-image.sh` exporte l'image en archive `.tar` et lance Trivy `0.77.0` dans un conteneur non-root sans accès au socket Docker (`--scanners vuln,secret`). La politique `scripts/check-trivy.py` bloque toute vulnérabilité `CRITICAL` ou `HIGH` ainsi que tout secret :

```bash
GRADEFLOW_IMAGE=gradeflow:v2.0.0 scripts/scan-image.sh
```
