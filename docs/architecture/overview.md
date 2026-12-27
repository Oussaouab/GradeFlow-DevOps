# Vue d'ensemble de l'architecture GradeFlow

[Accueil](../../README.md) · [Backend NestJS](backend.md) · [Frontend React](frontend.md) · [Sécurité](security.md)

## Architecture applicative en trois couches

GradeFlow réunit une interface web React/TypeScript et une API REST NestJS au sein d'un processus serveur unique et autonome, sans base de données :

1. **Couche de présentation (React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui)** : saisie dynamique de 1 à 100 modules, validation locale immédiate, brouillon local dans `localStorage`, thèmes clair/sombre/système, affichage de la jauge et du barème, génération locale d'un relevé PDF A4.
2. **Couche d'exposition (NestJS 12, Express, Helmet, Throttler, Swagger)** : validation stricte des DTO, protection contre la pollution de prototype JSON, normalisation des erreurs HTTP, documentation OpenAPI conditionnelle et distribution sur la même origine des fichiers statiques compilés (`frontend/dist/`).
3. **Couche métier et configuration** : calcul arithmétique exact en entiers `BigInt` avec arrondi unique au demi supérieur et évaluation des mentions à partir d'un fichier JSON externe chargé et validé au démarrage (`GRADING_SCALE_PATH`).

## Chaîne DevOps et déploiement cible

- **Versionnement** : dépôt GitHub `Oussaouab/GradeFlow-DevOps`, branche principale `main`, branche isolée `demo/faulty` et tags annotés `v1.0.0`, `v2.0.0`, `v2.0.1-demo-faulty`.
- **Intégration et livraison continues** : contrôleur dédié `gradeflow-jenkins` (zéro exécuteur, sans socket Docker) et agent `gradeflow-amd64` exécutant les 12 étapes du `Jenkinsfile`.
- **Conteneurisation et sécurité** : construction `linux/amd64` multi-stage avec Docker Buildx aboutissant à une image minimale `FROM scratch` exécutée sous l'UID `1000:1000`, contrôlée hors socket par Trivy (vulnérabilités et secrets).
- **Registre privé TLS** : instance `registry:3.1.4` sur `172.17.0.1:5443` chiffrée en TLS 1.3 (`GradeFlow Lab CA`), protégée par `htpasswd` (`bcrypt`) et exploitée exclusivement par digest OCI SHA-256.
- **Orchestration Kubernetes** : déploiement Kustomize dans le namespace `gradeflow-university` (profil `PodSecurity: restricted`) sur Minikube avec 2 réplicas, stratégie `RollingUpdate` (`maxSurge: 1`, `maxUnavailable: 0`, `preStop: sleep 5`), `Service` `NodePort 30050` et `ConfigMaps` hachées pour le barème dynamique sans reconstruction d'image.
- **Supervision** : Nagios Core 4.4.6 exécutant 5 contrôles applicatifs toutes les 30 secondes (`Interface`, `API`, `Calcul`, `Readiness`, `Latence`) avec escalade `SOFT`/`HARD` et journalisation des notifications.
