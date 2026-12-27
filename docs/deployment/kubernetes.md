# Déploiement Kubernetes avec Minikube et Kustomize

[Accueil](../../README.md) · [Docker](docker.md) · [Pipeline Jenkins](jenkins.md) · [Rolling Update et rollback](rolling-update.md)

## Préparation de la confiance TLS et du namespace

Le script `scripts/k8s-registry.sh` configure `containerd` dans le nœud Minikube (`/etc/containerd/certs.d/172.17.0.1:5443/`), crée le namespace `gradeflow-university` (profil `PodSecurity: restricted`) et génère le `Secret` de tirage `gradeflow-registry` associé au compte `gradeflow-university` :

```bash
scripts/k8s-registry.sh
```

## Manifestes Kustomize (`base/` et `overlays/university/`)

- `Deployment gradeflow` : `2` réplicas, stratégie `RollingUpdate` (`maxSurge: 1`, `maxUnavailable: 0`, `minReadySeconds: 5`, `revisionHistoryLimit: 10`), arrêt gracieux `30 s` avec drainage `lifecycle.preStop.sleep: 5`, sécurité non-root `1000:1000`, `readOnlyRootFilesystem: true`, `cap_drop: [ALL]`, `seccompProfile: RuntimeDefault`, sondes `startupProbe`, `livenessProbe` (`/health/live`) et `readinessProbe` (`/health/ready`).
- `Service gradeflow` : `NodePort` exposant le port `3000` des pods sur le port `30050`.
- `ConfigMaps` hachées : `configMapGenerator` produit `gradeflow-public-<hash>` et `gradeflow-scale-<hash>` (contenant `grading-scale.json`). Toute modification du fichier `grading-scale.json` génère une nouvelle `ConfigMap` immuable et déclenche un `RollingUpdate` sans reconstruire l'image Docker, tout en conservant les anciennes `ConfigMaps` pour un éventuel rollback.

## Validation, déploiement et accès local

```bash
# Validation du barème rendu et dry-run serveur sans écriture
GRADEFLOW_IMAGE=gradeflow:v2.0.0 \
GRADEFLOW_DIGEST=sha256:6b5bb66aff82711d4ffe67847119934000a36e024bcae833178723b0ec169883 \
scripts/k8s-deploy.sh --check

# Application dans le namespace gradeflow-university
GRADEFLOW_IMAGE=gradeflow:v2.0.0 \
GRADEFLOW_DIGEST=sha256:6b5bb66aff82711d4ffe67847119934000a36e024bcae833178723b0ec169883 \
scripts/k8s-deploy.sh

# Exposition sur 127.0.0.1:30050 (relais TCP systemd --user pour WSL et Windows)
scripts/k8s-access.sh

# Contrôle complet des deux réplicas, des EndpointSlices, des sondes et du calcul
VERSION=v2.0.0 scripts/k8s-check.sh

# Test de résilience lors de la suppression volontaire d'un pod
python3 scripts/k8s-continuity.py replace-one
```
