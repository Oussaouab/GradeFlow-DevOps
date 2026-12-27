# Pipeline CI/CD Jenkins

[Accueil](../../README.md) · [Architecture et RBAC Jenkins](../../infrastructure/jenkins/README.md) · [Jenkinsfile](../../Jenkinsfile)

## Déclenchement et exécution séquentielle

Le job `GradeFlow/GradeFlow-CI-CD` surveille la branche `main` par scrutation SCM (`H/2 * * * *`, toutes les deux minutes) avec `disableConcurrentBuilds()`. Le fichier `RELEASE` et le script `infrastructure/jenkins/version.sh` attribuent une version sémantique (`v1.0.0`, `v2.0.0`) aux commits modifiant `RELEASE`, ou un identifiant `ci-<sha12>-b<build>` aux livraisons intermédiaires.

## Les douze étapes du pipeline déclaratif

1. **Checkout** : récupération Git SSH en lecture seule, vérification de la branche et journalisation des versions d'outils (`agent.txt`).
2. **Install Dependencies** : `npm ci --prefer-offline` dans `frontend/` et `backend/`.
3. **Code Quality** : `tsc` strict et `eslint --max-warnings 0` sur les deux projets.
4. **Automated Tests** : exécution des `146` tests Jest/Supertest (`backend.xml`) et des `56` tests Vitest (`frontend.xml`), publiés systématiquement dans JUnit.
5. **Build** : compilation de production Vite et NestJS, suivie de `npm run test:runtime` (contrôle de 3 barèmes et 3 rejets sans altérer `dist/`).
6. **Docker Build** : vérification d'absence de collision de tag local, construction `linux/amd64` avec Buildx et export en archive OCI `image.tar`.
7. **Security Scan** : analyse Trivy `0.77.0` (`vuln,secret`) sur l'archive OCI et application de la politique bloquante `scripts/check-trivy.py`.
8. **Registry Push** : contrôle `HTTP 404` préalable, publication sur `https://172.17.0.1:5443/gradeflow` via `regctl` non-root et vérification de l'en-tête `Docker-Content-Digest` (`digest.txt`).
9. **Configuration Validation** : injection du digest vérifié dans une copie Kustomize, validation isolée du barème JSON et `kubectl apply --dry-run=server --validate=strict`.
10. **Kubernetes Deploy** : création des nouvelles `ConfigMaps` éventuelles et mise à jour du `Deployment` `gradeflow` sous le `ServiceAccount` restreint `gradeflow-jenkins`.
11. **Deployment Verification** : attente de convergence (`2/2` réplicas `Ready` sur le nouveau digest, `EndpointSlices` conformes) et validation HTTP de bout en bout via `scripts/check-container.mjs` (`http.json`).
12. **Reports and Artifacts** : synthèse console, archivage des artefacts (`agent.txt`, `backend.xml`, `frontend.xml`, `image.txt`, `trivy.json` expurgé, `security.txt`, `digest.txt`, `configuration.json`, `deployment.json`, `http.json`) et nettoyage automatique des répertoires temporaires du build.
