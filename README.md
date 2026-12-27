# GradeFlow — Calculateur de notes et de moyennes & Chaîne DevOps complète

**Université Abdelmalek Essaâdi · Faculté Polydisciplinaire à Larache · Département Informatique**  
**Master DevOps et Cloud Computing · Module : DevOps II · Année universitaire 2026–2027**  
**Réalisé par :** Groupe 11 — Oussama SAOUABEDDINE · **Encadré par :** Pr. Mohamed NACHAT

---

## Livrables académiques inclus dans le dépôt

| Livrable | Format | Emplacement dans le dépôt | Description |
| --- | --- | --- | --- |
| **Rapport technique complet** | PDF (35 pages) | [`livrables/GradeFlow_Rapport_Academique.pdf`](livrables/GradeFlow_Rapport_Academique.pdf) | Rapport académique détaillant l'analyse, la conception UML, le développement, la chaîne DevOps, la sécurité et les campagnes de tests. |
| **Présentation de soutenance** | PowerPoint (17 diapositives) | [`livrables/GradeFlow_Presentation_Academique.pptx`](livrables/GradeFlow_Presentation_Academique.pptx) | Support officiel de présentation couvrant l'architecture, le pipeline CI/CD, la supervision, le Rolling Update et le rollback. |

---

## Sommaire

1. [Présentation de GradeFlow](#1-présentation-de-gradeflow)
2. [Contexte universitaire et objectifs](#2-contexte-universitaire-et-objectifs)
3. [Cahier des charges](#3-cahier-des-charges)
4. [Fonctionnalités](#4-fonctionnalités)
5. [Technologies utilisées](#5-technologies-utilisées)
6. [Architecture applicative](#6-architecture-applicative)
7. [Arborescence du projet](#7-arborescence-du-projet)
8. [Développement frontend et backend](#8-développement-frontend-et-backend)
9. [Gestion du code source avec Git](#9-gestion-du-code-source-avec-git)
10. [Conteneurisation Docker](#10-conteneurisation-docker)
11. [Registre Docker privé](#11-registre-docker-privé)
12. [Analyse de sécurité Trivy](#12-analyse-de-sécurité-trivy)
13. [Déploiement Kubernetes](#13-déploiement-kubernetes)
14. [Configuration dynamique du barème](#14-configuration-dynamique-du-barème)
15. [Pipeline CI/CD Jenkins](#15-pipeline-cicd-jenkins)
16. [Supervision Nagios](#16-supervision-nagios)
17. [Rolling Update](#17-rolling-update)
18. [Déploiement défectueux et rollback](#18-déploiement-défectueux-et-rollback)
19. [Tests et résultats](#19-tests-et-résultats)
20. [Installation et démarrage du projet](#20-installation-et-démarrage-du-projet)
21. [Conclusion](#21-conclusion)

---

## 1. Présentation de GradeFlow

**GradeFlow** est une application web moderne, autonome et sans base de données dédiée au calcul exact de notes et de moyennes pondérées dans un cadre universitaire. À partir d'une liste dynamique de modules renseignés par l'étudiant (intitulé facultatif, note sur 20 et coefficient de pondération), l'application calcule côté serveur chaque produit pondéré, la somme des coefficients, la somme pondérée ainsi que la moyenne générale arrondie au centième selon la règle arithmétique du demi supérieur (*half-up*). Elle détermine ensuite automatiquement la mention obtenue et l'atteinte du seuil de réussite à partir d'un **barème externe au format JSON**, modifiable en exploitation sans recompiler le code source ni reconstruire l'image Docker.

Conçue comme fil conducteur d'une industrialisation logicielle complète, l'application réunit un frontend **React / TypeScript** et un backend REST **NestJS** servis sur la même origine au sein d'une image conteneurisée minimale (`FROM scratch`, non-root), livrée et exploitée à travers une chaîne **DevOps / DevSecOps** de bout en bout : versionnement Git/GitHub, intégration et déploiement continus via **Jenkins**, registre Docker privé sécurisé par **TLS 1.3**, analyse bloquante de vulnérabilités et de secrets avec **Trivy**, orchestration haute disponibilité sur **Kubernetes (Minikube & Kustomize)** avec deux réplicas et `ConfigMap`, supervision active par **Nagios Core**, mise à jour progressive (**Rolling Update**) sans interruption de service et restauration contrôlée (**Rollback**) après simulation d'une défaillance métier HTTP 503.

---

## 2. Contexte universitaire et objectifs

### Contexte académique

Ce mini-projet est réalisé par le **Groupe 11** dans le cadre du module **DevOps II** du **Master DevOps et Cloud Computing** à la Faculté Polydisciplinaire de Larache (Université Abdelmalek Essaâdi), au titre de l'année universitaire **2026–2027**. L'ensemble de l'infrastructure d'intégration, de conteneurisation, d'orchestration et de supervision est déployé et validé sur un environnement Linux local reproductible (**Ubuntu 24.04.5 LTS**, architecture `linux/amd64` sous WSL2).

### Problématique d'ingénierie

L'industrialisation d'une application métier légère pose cinq défis techniques concrets :

1. **Exactitude arithmétique sans base de données** : éliminer toute erreur d'arrondi liée aux nombres flottants binaires IEEE 754 tout en conservant une architecture sans état (*stateless*).
2. **Externalisation dynamique des règles métier** : permettre la modification des seuils de mentions et du seuil de réussite en exploitation sans modifier le code ni reconstruire l'image Docker.
3. **Automatisation sécurisée de la livraison** : enchaîner contrôle statique, tests automatisés, compilation, construction d'image, scan de sécurité bloquant, publication par digest immuable et déploiement Kubernetes sans intervention manuelle.
4. **Continuité de service lors des évolutions** : livrer une nouvelle version applicative (`v1.0.0` → `v2.0.0`) sans aucune requête en échec pour les utilisateurs actifs.
5. **Détection d'incident métier et résilience** : détecter par la supervision externe une panne fonctionnelle (`HTTP 503`) que les sondes techniques internes des conteneurs (`/health/live`, `/health/ready`) ne suffisent pas à signaler, puis restaurer rapidement la révision stable précédente.

### Objectifs opérationnels

- Développer une application full-stack typée de bout en bout (**React 19 + NestJS 12**) distribuée par un serveur unique et couverte par une suite complète de tests unitaires et d'intégration.
- Externaliser et valider strictement au démarrage le fichier JSON de barème des six mentions universitaires.
- Mettre en œuvre une chaîne CI/CD et d'orchestration durcie selon les principes du moindre privilège (conteneurs non-root en lecture seule, registre TLS authentifié, RBAC Kubernetes minimal, scan Trivy bloquant).
- Démontrer par des campagnes de mesures réelles le **Rolling Update sans coupure**, la **détection ciblée d'une version défectueuse par Nagios** et le **rollback Kubernetes** avec conservation de l'historique des révisions.

---

## 3. Cahier des charges

Le tableau ci-dessous synthétise l'ensemble des exigences fonctionnelles et techniques du cahier des charges officiel du module DevOps II ainsi que leur couverture dans le projet :

| Domaine | Exigences du cahier des charges | Réalisation dans GradeFlow |
| --- | --- | --- |
| **Application métier** | Calculateur de notes et de moyennes pondérées, attribution des mentions, validation du seuil de réussite, fonctionnement autonome sans base de données. | Moteur `BigInt` exact dans `CalculatorService`, 1 à 100 modules, notes `[0 ; 20]`, coefficients `[0,01 ; 100]`, 6 mentions, export PDF A4 local, brouillon `localStorage`. |
| **Frontend & Backend** | Interface React ergonomique et API REST NestJS structurée et validée. | Frontend React 19 / Vite / Tailwind CSS / shadcn/ui servi en même origine par NestJS 12 (`ValidationPipe` strict, Helmet, Throttler, Swagger). |
| **Barème dynamique** | Configuration externe du barème modifiable sans reconstruire l'image Docker. | Fichier `grading-scale.json` monté en lecture seule sous Docker Compose et injecté par `ConfigMap` Kustomize hachée sous Kubernetes ; validation bloquante au démarrage. |
| **Git & Versionnement** | Gestion propre du code source, branches structurées, tags de versions et historique maîtrisé. | Dépôt GitHub `Oussaouab/GradeFlow-DevOps`, Conventional Commits, branche `main`, branche isolée `demo/faulty`, tags annotés `v1.0.0`, `v2.0.0` et `v2.0.1-demo-faulty`. |
| **Docker & Registre privé** | `Dockerfile` optimisé, Docker Compose, Buildx et stockage dans un registre privé sécurisé. | `Dockerfile` multi-stage `FROM scratch` (`UID 1000:1000`), Buildx `linux/amd64`, `compose.yaml` en lecture seule, registre `registry:3.1.4` en TLS 1.3 (`172.17.0.1:5443`) authentifié par `htpasswd`. |
| **Analyse Trivy** | Contrôle des vulnérabilités et des secrets sur les images construites. | Scan Trivy `0.77.0` sur archive OCI hors socket Docker, politique bloquante `scripts/check-trivy.py` (**0 CVE, 0 secret**). |
| **Kubernetes** | Déploiement sur Minikube avec Kustomize, `Deployment` à 2 réplicas, `Service` et `ConfigMap`. | Namespace `gradeflow-university` (`PodSecurity: restricted`), `replicas: 2`, `NodePort 30050`, sondes `startup`/`liveness`/`readiness`, `ConfigMaps` hachées. |
| **Pipeline CI/CD Jenkins** | Automatisation complète des tests, du build, du scan, du push et du déploiement. | Contrôleur dédié + agent `gradeflow-amd64`, `Jenkinsfile` déclaratif en 12 étapes déclenché par Poll SCM, rapports JUnit et artefacts archivés. |
| **Supervision Nagios** | Surveillance continue de la disponibilité et du bon fonctionnement applicatif. | Nagios Core `4.4.6` exécutant 5 contrôles toutes les 30 s (`Interface`, `API`, `Calcul`, `Readiness`, `Latence`), transitions `SOFT`/`HARD` et journalisation des alertes. |
| **Rolling Update & Rollback** | Mise à jour progressive V1 → V2 sans coupure, déploiement défectueux, détection et retour arrière. | Transition `v1.0.0` → `v2.0.0` (`3 258 / 3 258` HTTP 200), version `v2.0.1-demo-faulty` (`HTTP 503`), alertes Nagios `CRITICAL`, `kubectl rollout undo` en `27,37 s` et historique des révisions. |

---

## 4. Fonctionnalités

### Fonctionnalités destinées à l'utilisateur

- **Gestion dynamique des modules (`1` à `100` lignes)** : ajout, modification et suppression de modules avec intitulé optionnel (jusqu'à 100 caractères), note sur 20 et coefficient de pondération.
- **Saisie souple et validation immédiate** : prise en charge indifférente de la virgule (`,`) ou du point (`.`) comme séparateur décimal, contrôle instantané des plages (`0` à `20` pour la note, `0,01` à `100` pour le coefficient, deux décimales au maximum) et signalement accessible champ par champ (`aria-invalid`, `aria-describedby`).
- **Calcul pondéré exact en temps réel** : déclenchement temporisé (*debounce* de `380 ms`) avec annulation automatique des requêtes obsolètes (`AbortController`), affichage du produit pondéré de chaque module à quatre décimales, de la somme des coefficients, de la somme pondérée et de la moyenne générale arrondie à deux décimales.
- **Attribution de la mention et évaluation du seuil** : mise en évidence visuelle dans une jauge dédiée et dans le panneau du barème de la mention obtenue ainsi que de l'état d'atteinte du seuil de réussite.
- **Persistance locale du brouillon et réinitialisation sécurisée** : sauvegarde automatique des saisies dans le `localStorage` du navigateur (`gradeflow.draft`) survivant au rechargement de la page, et remise à zéro protégée par une boîte de dialogue de confirmation.
- **Thèmes clair, sombre et système** : bascule instantanée sans scintillement au chargement grâce au script d'amorçage `public/theme.js`.
- **Exportation locale d'un relevé PDF A4** : génération autonome côté navigateur d'un document PDF 1.4 multi-pages structuré (en-tête, synthèse de la moyenne et de la mention, tableau paginé des modules, totaux et mention légale indicative) sans dépendance réseau externe.

### Fonctionnalités d'exploitation et d'observabilité

- **Barème JSON externe validé au démarrage** : lecture du fichier désigné par `GRADING_SCALE_PATH`, vérification de la contiguïté et de la croissance stricte des bornes, gel en mémoire (`Object.freeze`) et arrêt immédiat (`exit 1`) en cas de configuration corrompue.
- **Traçabilité de version** : exposition du numéro de version et du commit Git sur `GET /api/v1/version`, complétée à partir de `v2.0.0` par l'en-tête HTTP `X-GradeFlow-Version` sur toutes les réponses.
- **Sondes de santé découplées** : `GET /health/live` (vivacité du processus Node.js) et `GET /health/ready` (disponibilité effective d'un barème valide), exemptées de limitation de débit pour Kubernetes et Nagios.
- **Documentation OpenAPI 3 / Swagger UI** : disponible sur `/api/docs` et `/api/docs-json` lorsque `SWAGGER_ENABLED=true`, désactivable en un paramètre (`404`).

---

## 5. Technologies utilisées

Toutes les versions d'outils et de bibliothèques sont verrouillées via `.node-version`, `package-lock.json` et des digests d'images OCI SHA-256 afin d'assurer une reproductibilité stricte entre développement, intégration continue et cluster Kubernetes :

| Couche | Technologies et versions | Rôle dans le projet |
| --- | --- | --- |
| **Système & Runtime** | Ubuntu `24.04.5 LTS` (`linux/amd64`), Node.js `24.24.0` (ESM), npm `11.21.3`, TypeScript `6.0.3` | Exécution serveur moderne, typage statique strict et résolution déterministe des paquets. |
| **Backend API** | NestJS `12.7.0`, Express, `class-validator` `0.15.1`, `class-transformer` `0.5.1`, Helmet `9.0.0`, `@nestjs/throttler` `6.8.0`, `@nestjs/swagger` `12.1.3` | API REST modulaire, validation DTO, protection des en-têtes HTTP, limitation de débit (`300 req/min`), OpenAPI 3 et distribution statique du frontend. |
| **Frontend Web** | React `19.3.1`, Vite `8.4.4`, Tailwind CSS `4.3.5`, shadcn/ui (Radix UI `1.8.4`), Lucide React `1.92.0`, `@fontsource-variable/inter` `5.3.2` | Interface réactive accessible, thème clair/sombre, polices embarquées localement et génération PDF A4 sur canvas. |
| **Qualité & Tests** | Jest `30.5.2`, Supertest `7.3.2`, Swagger Parser `13.1.0`, Vitest `5.1.2`, Testing Library `16.3.3`, ESLint `10.17.0` (`--max-warnings 0`), Python `unittest` | `146` tests backend (`153` sur `demo/faulty`), `56` tests frontend, validation du schéma OpenAPI et `8` tests du plugin Nagios. |
| **Conteneurisation & Registre** | Docker Engine `29.10.2`, Docker Compose `5.8.1`, Docker Buildx `0.39.1`, Distribution Registry `3.1.4`, OpenSSL `3.0.13`, `regctl` `0.12.0` | Build multi-stage `FROM scratch` non-root, registre privé TLS 1.3 (`172.17.0.1:5443`) avec authentification `bcrypt` et transfert d'index OCI par digest. |
| **Sécurité DevSecOps** | Aqua Trivy `0.77.0`, `npm audit`, Kubernetes RBAC, PodSecurity `restricted`, `seccomp` `RuntimeDefault` | Analyse bloquante des paquets système Alpine, des dépendances Node.js et des secrets ; confinement strict des conteneurs et des permissions CI. |
| **Orchestration** | Kubernetes `1.37.0` (Minikube, runtime `containerd`), `kubectl` `1.37.4`, Kustomize `5.8.1` | Déploiement déclaratif à 2 réplicas, `Service` `NodePort 30050`, `ConfigMaps` hachées, `RollingUpdate` sans coupure et `rollout undo`. |
| **CI/CD & Supervision** | Jenkins `2.541.3` (Java Temurin `17`), Nagios Core `4.4.6`, Apache `2.4.58`, Python `3.12` | Pipeline déclaratif en 12 étapes (Poll SCM `H/2 * * * *`) et supervision active de 5 services applicatifs toutes les 30 s avec notifications journalisées. |

---

## 6. Architecture applicative

### Architecture fonctionnelle en trois couches

L'application adopte une architecture monolithique modulaire sans état où un unique processus NestJS sert à la fois les actifs compilés du frontend React et les routes REST `/api/v1/*` sur la même origine HTTP :

```mermaid
flowchart TB
    subgraph Presentation["1. Couche Présentation — Navigateur Web (React 19, TypeScript, Tailwind CSS, shadcn/ui)"]
        UI1["Saisie dynamique (1 à 100 modules)\nValidation locale virgule / point"]
        UI2["Jauge de résultat & Mention\nPanneau des 6 tranches du barème"]
        UI3["Brouillon localStorage\nThèmes clair/sombre & Export PDF A4"]
    end

    subgraph Exposition["2. Couche Exposition — Serveur Unique NestJS 12 (Même origine HTTP :3000)"]
        API1["POST /api/v1/calculator/calculate\nValidationPipe strict & Anti-pollution JSON"]
        API2["GET /api/v1/grading-scale\nGET /api/v1/config & /api/v1/version"]
        API3["GET /health/live & /health/ready\nSwagger /api/docs & Fichiers statiques"]
    end

    subgraph Metier["3. Couche Métier & Configuration — Sans base de données"]
        CORE1["CalculatorService (BigInt)\nProduits à 4 décimales & arrondi half-up"]
        CORE2["GradingScaleService\nValidation et gel du barème JSON externe"]
    end

    SCALE[("grading-scale.json\nVolume RO / ConfigMap")]

    Presentation -->|"Requêtes HTTP même origine (0 CORS)"| Exposition
    API1 --> CORE1
    API2 --> CORE2
    API3 --> CORE2
    CORE1 --> CORE2
    SCALE -.->|"Lecture au démarrage"| CORE2
```

### Architecture technique de la chaîne DevOps et du déploiement Kubernetes

L'ensemble de la chaîne relie le dépôt GitHub, l'instance Jenkins dédiée (contrôleur sans exécuteur et agent `gradeflow-amd64`), l'analyse Trivy hors socket, le registre privé TLS 1.3, le cluster Minikube (`namespace gradeflow-university`) et Nagios Core :

```mermaid
flowchart LR
    DEV["Développeur\nGit / Conventional Commits"] -->|"git push"| GH["Dépôt GitHub\nOussaouab/GradeFlow-DevOps"]
    GH -->|"Poll SCM (2 min)\nDeploy Key SSH RO"| JK["Jenkins Contrôleur\n127.0.0.1:8080 (0 exécuteur)"]
    JK <-->|"WebSocket"| AG["Agent gradeflow-amd64\nQuality, 202 Tests, Buildx"]
    AG -->|"Archive OCI .tar"| TR["Trivy 0.77.0\n0 CVE / 0 Secret"]
    TR -->|"regctl HTTPS"| REG["Registre Privé TLS 1.3\n172.17.0.1:5443 (htpasswd)"]

    subgraph K8S["Cluster Kubernetes Minikube (namespace: gradeflow-university)"]
        SVC["Service NodePort\ngradeflow (:30050 -> :3000)"]
        POD1["Pod gradeflow #1\nUID 1000 · RO FS · preStop 5s"]
        POD2["Pod gradeflow #2\nUID 1000 · RO FS · preStop 5s"]
        CM["ConfigMaps hachées\ngradeflow-scale-<hash>"]
        SVC --> POD1
        SVC --> POD2
        CM -.->|"/etc/gradeflow (RO)"| POD1
        CM -.->|"/etc/gradeflow (RO)"| POD2
    end

    REG -->|"Pull par digest SHA-256"| K8S
    AG -->|"kubectl apply (RBAC minimal)"| K8S
    RELAY["Relais local TCP\n127.0.0.1:30050"] --> SVC
    USER["Navigateur Utilisateur"] --> RELAY
    NAG["Nagios Core 4.4.6\n5 contrôles / 30 s + Alertes"] -->|"HTTP GET / POST"| RELAY
```

---

## 7. Arborescence du projet

Le dépôt sépare rigoureusement le code applicatif (`frontend/`, `backend/`), les définitions d'infrastructure (`infrastructure/`), les outils d'exploitation et de mesure (`scripts/`), la documentation technique illustrée (`docs/`) et les livrables académiques finaux (`livrables/`) :

```text
GradeFlow-DevOps/
├── .dockerignore                  # Liste blanche stricte du contexte de build Docker
├── .editorconfig                  # Normalisation UTF-8, LF et indentation
├── .env.example                   # Modèle documenté des variables d'environnement (sans secret)
├── .gitattributes                 # Normalisation LF et déclaration des fichiers binaires
├── .gitignore                     # Exclusion stricte des secrets, dépendances, caches et états locaux
├── .node-version                  # Verrouillage de Node.js 24.24.0
├── Dockerfile                     # Construction multi-stage durcie aboutissant à FROM scratch
├── Jenkinsfile                    # Pipeline CI/CD déclaratif en 12 étapes (branche main)
├── RELEASE                        # Version sémantique courante (v1.0.0, v2.0.0)
├── compose.yaml                   # Exécution locale durcie du conteneur applicatif
├── livrables/                     # Livrables académiques finaux (non modifiés)
│   ├── GradeFlow_Rapport_Academique.pdf
│   └── GradeFlow_Presentation_Academique.pptx
├── backend/                       # API REST NestJS 12 et serveur de fichiers statiques
│   ├── config/grading-scale.json  # Barème universitaire de référence (version 1.0, seuil 10/20)
│   ├── src/
│   │   ├── app.module.ts          # Assemblage modulaire et limitation de débit (300 req/min)
│   │   ├── application.ts         # Fabrique NestJS, Helmet, X-GradeFlow-Version, ValidationPipe, Swagger
│   │   ├── frontend.ts            # Distribution sécurisée sur liste blanche de frontend/dist/
│   │   ├── main.ts                # Démarrage HTTP et arrêt gracieux sur SIGTERM
│   │   ├── common/errors.ts       # Filtre global de normalisation d'erreurs HTTP
│   │   ├── config/settings.ts     # Lecture et validation stricte de l'environnement
│   │   └── modules/               # Modules métier : calculator, grading-scale, configuration, health, version
│   └── test/                      # 146 tests Jest/Supertest + verify-runtime.mjs + fixtures JSON
├── frontend/                      # Interface React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui
│   ├── public/                    # favicon.svg, script anti-scintillement theme.js, illustration et licences
│   └── src/
│       ├── App.tsx & App.test.tsx # Composant racine et tests d'intégration d'interface
│       ├── calculator/            # Modèle, client API, hook useCalculator, tableau Modules, jauge, barème, export PDF
│       └── components/            # En-tête de navigation et primitives accessibles shadcn/ui
├── infrastructure/                # Configurations reproductibles de la chaîne DevOps
│   ├── jenkins/                   # Scripts d'étapes CI, publication OCI, déploiement K8s, rapport JUnit et RBAC
│   ├── kubernetes/                # Base Kustomize (Deployment 2 réplicas, Service NodePort) et overlay university
│   ├── nagios/                    # gradeflow.cfg, plugin check_gradeflow.py, notifications, tests et installation
│   └── registry/                  # Compose du registre privé TLS 1.3 (:5443), init PKI/htpasswd et transferts regctl
├── scripts/                       # Scripts d'exploitation, de validation et de mesures continues
│   ├── check-container.mjs        # Vérification fonctionnelle HTTP complète d'un conteneur ou NodePort
│   ├── check-scale.sh             # Démonstration automatisée du barème dynamique sans rebuild sous Compose
│   ├── check-trivy.py             # Politique bloquante d'évaluation des rapports JSON Trivy
│   ├── k8s-access.sh              # Relais TCP local 127.0.0.1:30050 vers le NodePort Minikube
│   ├── k8s-check.sh               # Inspection des 2 pods, des EndpointSlices, des sondes et du calcul
│   ├── k8s-continuity.py          # Mesure de continuité lors d'un déploiement ou de la perte d'un pod
│   ├── k8s-deploy.sh              # Validation du barème Kustomize et déploiement Kubernetes contrôlé
│   ├── k8s-registry.sh            # Confiance TLS containerd et Secret gradeflow-registry dans Minikube
│   ├── lab-start.sh               # Démarrage ordonné et vérification en 7 étapes de tout l'environnement
│   ├── scan-image.sh              # Analyse Trivy hors socket Docker sur archive OCI locale
│   └── rollout/                   # Outils de mesure du Rolling Update V1→V2, panne 503 et rollback
└── docs/                          # Documentation technique détaillée et captures d'écran authentiques
    ├── architecture/              # Guides d'architecture globale, backend, frontend et sécurité
    ├── assets/                    # Captures réelles organisées (application, cicd, kubernetes, monitoring)
    ├── deployment/                # Guides Docker, Kubernetes, Jenkins, Nagios, Rolling Update et démarrage
    └── installation/              # Guide d'installation et de développement local
```

---

## 8. Développement frontend et backend

### Règles métier et arithmétique exacte en `BigInt`

Soit $n$ modules ($1 \le n \le 100$) caractérisés chacun par une note $g_i \in [0 ; 20]$ et un coefficient $c_i \in [0{,}01 ; 100]$ comportant au plus deux décimales. Afin d'éviter toute imprécision binaire (telle que `0.1 + 0.2 !== 0.3` en virgule flottante), l'API reçoit des chaînes décimales vérifiées par expressions régulières et convertit chaque valeur en centièmes entiers `BigInt` :

$$p_i = g_i \times c_i, \qquad C = \sum_{i=1}^{n} c_i, \qquad S = \sum_{i=1}^{n} p_i, \qquad M = \frac{S}{C}$$

L'arrondi au centième selon la règle du demi supérieur (*half-up*) est exécuté en une unique division entière dans `backend/src/modules/calculator/calculator.service.ts` :

```typescript
function hundredths(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(2, '0'));
}

// Le quotient est exprimé en centièmes ; le double du reste tranche exactement le demi supérieur.
const rounded = sum / total + (2n * (sum % total) >= total ? 1n : 0n);
const weightedAverage = format(rounded, 2);
```

Les cas limites d'arrondi sont ainsi garantis mathématiquement : `9,994` s'arrondit à `9,99` (*Insuffisant*, seuil `10,00` non atteint), `9,995` s'arrondit à `10,00` (*Passable*, seuil atteint) et `14,125` s'arrondit à `14,13` (*Bien*).

Le barème universitaire initial (`backend/config/grading-scale.json`, version `1.0`, seuil de réussite `10,00 / 20`) définit six intervalles contigus :

| Intervalle de moyenne ($M_{\text{arrondie}}$) | Mention attribuée | Seuil de réussite (`10,00 / 20`) |
| --- | --- | --- |
| `[0,00 ; 10,00[` | **Insuffisant** | Non atteint |
| `[10,00 ; 12,00[` | **Passable** | Atteint |
| `[12,00 ; 14,00[` | **Assez bien** | Atteint |
| `[14,00 ; 16,00[` | **Bien** | Atteint |
| `[16,00 ; 18,00[` | **Très bien** | Atteint |
| `[18,00 ; 20,00]` | **Excellent** | Atteint |

### Contrat API REST NestJS et défense en profondeur

Le serveur NestJS expose les points d'entrée suivants, protégés par Helmet, une limite JSON de `128 Kio`, un `reviver` bloquant `__proto__` / `prototype` / `constructor`, un `ValidationPipe` strict (`whitelist: true`, `forbidNonWhitelisted: true`), un filtre d'erreurs normalisé (`ErrorFilter`) et une limitation de débit à `300` requêtes/minute/IP :

| Méthode et route | Codes HTTP | Description |
| --- | --- | --- |
| `POST /api/v1/calculator/calculate` | `200`, `400`, `413`, `415`, `429` | Valide la liste de 1 à 100 modules et retourne les produits pondérés, les totaux, la moyenne arrondie, la mention et l'état du seuil. |
| `GET /api/v1/grading-scale` | `200`, `429` | Retourne la version, le seuil numérique de réussite et les tranches de mentions du barème actif. |
| `GET /api/v1/config` | `200`, `429` | Retourne le nom du service (`GradeFlow`), le mode `university` et les fonctionnalités actives (`calculator`, `gradingScale`). |
| `GET /api/v1/version` | `200`, `429` | Retourne le nom de l'application, la version (`APP_VERSION`) et le commit Git (`APP_COMMIT`). |
| `GET /health/live` | `200` | Sonde de vivacité (`{"status":"alive"}`), exemptée de limitation de débit. |
| `GET /health/ready` | `200`, `503` | Sonde de disponibilité vérifiant qu'un barème valide est chargé (`{"status":"ready"}`). |
| `GET /api/docs` & `/api/docs-json` | `200`, `404` | Documentation interactive Swagger UI et schéma OpenAPI 3 (contrôlés par `SWAGGER_ENABLED`). |

### Interface React, thèmes, validation et export PDF

L'interface utilisateur offre une mise en page responsive de `320 px` à `1 440 px` avec police locale `Inter Variable`, thèmes clair/sombre/système, contrôle en direct des erreurs et export PDF A4 autonome :

![Interface GradeFlow en thème clair](docs/assets/application/ui-clair.png)
*Figure 1 — Interface du calculateur GradeFlow en thème clair : calcul de référence (DevOps II : 12 × 2 = 24,0000 ; DevSecOps : 16 × 3 = 48,0000), moyenne pondérée de 14,40/20, mention Bien et seuil 10,00/20 atteint.*

![Interface GradeFlow en thème sombre](docs/assets/application/ui-sombre.png)
*Figure 2 — Interface du calculateur GradeFlow en thème sombre restituant le même calcul de référence avec synchronisation de la jauge et de la tranche active du barème.*

![Validation des saisies et messages d'erreur](docs/assets/application/ui-validation-erreurs.png)
*Figure 3 — Contrôle de validité en temps réel : signalement localisé d'une note hors bornes (21/20) et d'un coefficient dépassant deux décimales (0,001), avec blocage préventif de l'envoi API et de l'export PDF.*

![Affichage responsive mobile et relevé PDF A4](docs/assets/application/releve-pdf-a4.png)
*Figure 4 — Relevé de moyenne pondérée généré localement au format PDF A4 (spécification PDF 1.4, synthèse, tableau des modules et totaux pondérés).*

![Affichage responsive sur smartphone 390 px](docs/assets/application/ui-responsive-mobile.png)
*Figure 5 — Adaptation responsive de l'interface sur écran mobile (largeur 390 px) sans débordement horizontal.*

---

## 9. Gestion du code source avec Git

### Organisation des branches et des versions

Le versionnement Git suit une organisation claire articulée autour de deux branches permanentes et de trois tags annotés correspondant exactement aux jalons opérationnels du cahier des charges :

```mermaid
flowchart LR
    V1["Commit v1.0.0\ntag: v1.0.0\nVersion stable initiale"] -->|"main (Rolling Update)"| V2["Commit v2.0.0\ntag: v2.0.0 (HEAD main)\nEn-tête X-GradeFlow-Version"]
    V2 -.->|"Branche isolée demo/faulty\n(jamais fusionnée dans main)"| FAULTY["Commit v2.0.1-demo-faulty\ntag: v2.0.1-demo-faulty\nSimulation HTTP 503"]
```

- **`main`** : branche stable principale surveillée par Jenkins (`Poll SCM`), portant la livraison initiale **`v1.0.0`** puis son évolution rétrocompatible **`v2.0.0`** (ajout de l'en-tête HTTP `X-GradeFlow-Version` sur toutes les réponses).
- **`demo/faulty`** : branche strictement isolée dérivée de `v2.0.0`, dédiée au scénario de déploiement volontairement défectueux (**`v2.0.1-demo-faulty`**). Elle n'est jamais fusionnée dans `main` afin d'interdire toute livraison accidentelle par scrutation SCM.
- **Tags annotés** : `v1.0.0`, `v2.0.0` et `v2.0.1-demo-faulty` identifient de manière immuable chaque version utilisée lors des démonstrations.

### Discipline de versionnement et hygiène `.gitignore`

- **Conventional Commits** : messages structurés (`feat`, `fix`, `test`, `docs`, `chore`) facilitant l'auditabilité des changements.
- **Résolution déterministe de version (`infrastructure/jenkins/version.sh`)** : le fichier racine `RELEASE` déclare la version sémantique ; seul le commit modifiant `RELEASE` sur `main` produit un tag stable `vMAJEURE.MINEURE.CORRECTIF`, tandis que toute exécution intermédiaire reçoit un identifiant `ci-<sha12>-b<build>`.
- **Protection contre la fuite de secrets** : `.gitignore` et `.dockerignore` excluent systématiquement les fichiers `.env*`, répertoires `secrets/`, clés privées (`*.key`, `*.pem`, `id_ed25519*`), fichiers `htpasswd`, `kubeconfig`, manifestes `*secret*.yaml`, dépendances `node_modules/` et artefacts locaux.

Commandes Git de consultation des branches, tags et écarts entre versions :

```bash
git branch -a
git tag -l -n1
git diff v1.0.0..v2.0.0
git diff v2.0.0..demo/faulty
```

---

## 10. Conteneurisation Docker

### `Dockerfile` multi-stage durci (`FROM scratch`)

L'image applicative unique est construite pour l'architecture `linux/amd64` avec **Docker Buildx** (`v0.39.1`) en cinq étapes isolées :

1. **`frontend`** : installation reproductible (`npm ci --prefer-offline`) et compilation du bundle React/Vite (`frontend/dist/`) sur `node:24.24.0-alpine3.25` épinglé par digest SHA-256.
2. **`backend`** : installation et compilation TypeScript stricte de l'API NestJS (`backend/dist/`).
3. **`dependencies`** : installation exclusive des dépendances d'exécution (`npm ci --omit=dev --omit=optional`) avec vérification explicite de l'absence du compilateur `typescript`.
4. **`runtime-files`** : mise à jour ciblée des paquets Alpine `busybox`, `busybox-binsh` et `ssl_client` en `1.38.0-r13` (correction de `CVE-2026-38753`) et suppression complète de `npm`, `npx`, `yarn`, `corepack` et des en-têtes C/C++.
5. **Étape finale `FROM scratch`** : copie des seuls binaires/bibliothèques nécessaires, des artefacts compilés et du barème par défaut, injection des métadonnées OCI (`VERSION`, `REVISION`), exécution sous l'utilisateur non-root **`1000:1000`** et lancement direct de `node dist/main.js` en PID 1 (`STOPSIGNAL SIGTERM`).

Extrait de l'étape finale du [`Dockerfile`](Dockerfile) :

```dockerfile
FROM scratch
COPY --from=runtime-files / /
WORKDIR /app/backend
COPY --from=dependencies /build/backend/package.json ./
COPY --from=dependencies /build/backend/node_modules ./node_modules
COPY --from=backend /build/backend/dist ./dist
COPY --from=frontend /build/frontend/dist /app/frontend/dist
COPY backend/config/grading-scale.json ./config/grading-scale.json
ARG VERSION
ARG REVISION
LABEL org.opencontainers.image.title="GradeFlow" \
      org.opencontainers.image.source="https://github.com/Oussaouab/GradeFlow-DevOps" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.revision="${REVISION}"
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 FRONTEND_ENABLED=true \
    APP_VERSION=${VERSION} APP_COMMIT=${REVISION}
USER 1000:1000
EXPOSE 3000
STOPSIGNAL SIGTERM
CMD ["node", "dist/main.js"]
```

### Exécution locale durcie avec Docker Compose

Le fichier [`compose.yaml`](compose.yaml) exécute le conteneur sur `127.0.0.1:3000` avec système de fichiers racine en lecture seule (`read_only: true`), suppression de toutes les capacités Linux (`cap_drop: [ALL]`), interdiction d'élévation de privilèges (`no-new-privileges:true`), plafonds de ressources (`384m` RAM, `1.0` CPU, `128` PIDs), montage en lecture seule du fichier `grading-scale.json` et `healthcheck` intégré sur `/health/ready` :

```bash
# Construction reproductible avec Docker Buildx
docker buildx build --builder default --load --platform linux/amd64 \
  --build-arg VERSION="$(cat RELEASE)" \
  --build-arg REVISION="$(git rev-parse HEAD)" \
  --build-arg SOURCE_DATE_EPOCH="$(git log -1 --format=%ct)" \
  -t "gradeflow:$(cat RELEASE)" .

# Démarrage sous Docker Compose et validation fonctionnelle complète
export GRADEFLOW_IMAGE="gradeflow:$(cat RELEASE)"
docker compose up -d --wait --pull never
VERSION="$(cat RELEASE)" node scripts/check-container.mjs
```

---

## 11. Registre Docker privé

### Architecture TLS 1.3 et authentification `htpasswd`

Un registre privé dédié (`registry:3.1.4`, défini dans [`infrastructure/registry/compose.yaml`](infrastructure/registry/compose.yaml) et [`infrastructure/registry/registry.yml`](infrastructure/registry/registry.yml)) est déployé sur la passerelle du bridge Docker local **`172.17.0.1:5443`**, en non-root (`1000:1000`, `read_only: true`, `cap_drop: [ALL]`, suppression par API désactivée).

- **PKI dédiée (`infrastructure/registry/init.sh`)** : génération d'une autorité locale ECDSA P-256 (`GradeFlow Lab CA`) et d'un certificat serveur X.509 contraint à `subjectAltName=IP:172.17.0.1` imposant TLS 1.2+ (négocié en **TLS 1.3**).
- **Séparation des comptes (`bcrypt` coût 12)** : trois identifiants distincts isolent les accès de publication manuelle (`gradeflow-publisher`), du pipeline CI/CD (`gradeflow-jenkins`) et du tirage Kubernetes (`gradeflow-university`).
- **Immuabilité et transfert hors socket (`publish.py` & `transfer.sh`)** : avant toute publication, une requête `HEAD` HTTPS vérifie que le tag cible renvoie `HTTP 404` afin d'interdire tout écrasement d'image existante. L'archive OCI analysée par Trivy est ensuite transférée par `regctl` (conteneur non-root sans socket Docker) et l'en-tête `Docker-Content-Digest` retourné par le registre est comparé à l'empreinte locale Buildx.

### Digests immuables des trois versions de référence

| Version applicative | Référence dans le registre privé TLS (`172.17.0.1:5443/gradeflow`) | Digest immuable de l'index OCI | Taille de l'image |
| --- | --- | --- | --- |
| **`v1.0.0`** | `172.17.0.1:5443/gradeflow:v1.0.0` | `sha256:865d65c396c1f86586c2aa57ea75b5014255271c55b9184fb735df7345ac9074` | ~327 Mo |
| **`v2.0.0`** | `172.17.0.1:5443/gradeflow:v2.0.0` | `sha256:6b5bb66aff82711d4ffe67847119934000a36e024bcae833178723b0ec169883` | ~327 Mo |
| **`v2.0.1-demo-faulty`** | `172.17.0.1:5443/gradeflow:v2.0.1-demo-faulty` | `sha256:bab26046b4f75e70260cac4bca8a883d3ddf0e6fe2664307ae7ce5072f5343e0` | ~327 Mo |

Commandes de vérification TLS et de transfert :

```bash
# Contrôle du certificat TLS et du refus d'accès anonyme (attendu : 401 TLS=0)
curl --cacert infrastructure/registry/secrets/ca.crt -sS -o /dev/null \
  -w '%{http_code} TLS=%{ssl_verify_result}\n' https://172.17.0.1:5443/v2/

# Récupération vérifiée d'une image par son digest SHA-256
infrastructure/registry/transfer.sh pull \
  sha256:6b5bb66aff82711d4ffe67847119934000a36e024bcae833178723b0ec169883
```

---

## 12. Analyse de sécurité Trivy

### Scan hors socket Docker et politique bloquante

Chaque image candidate est exportée sous forme d'archive OCI (`docker image save`) puis inspectée par **Aqua Trivy `0.77.0`** exécuté dans un conteneur éphémère non-root (`--cap-drop ALL`, `--security-opt no-new-privileges`, sans montage de `/var/run/docker.sock`) avec les deux moteurs `--scanners vuln,secret` ([`scripts/scan-image.sh`](scripts/scan-image.sh)).

Le validateur [`scripts/check-trivy.py`](scripts/check-trivy.py) applique une politique stricte avant d'autoriser toute publication dans le registre :

1. **Correspondance exacte du tag** dans `Metadata.RepoTags` du rapport JSON.
2. **Couverture obligatoire** des deux classes d'inventaire : paquets système Alpine (`os-pkgs`) et bibliothèques Node.js (`lang-pkgs`).
3. **Tolérance zéro sur les secrets et vulnérabilités critiques/hautes** : toute vulnérabilité `CRITICAL` ou `HIGH` (avec ou sans correctif disponible) ainsi que tout secret détecté interrompent immédiatement le pipeline avec un code de retour non nul.

### Remédiation effectuée et résultats mesurés

Lors de la première analyse de l'image Alpine de base, Trivy a identifié la vulnérabilité système **`CVE-2026-38753`** affectant BusyBox. L'épinglage explicite des trois paquets corrigés dans l'étape `runtime-files` du `Dockerfile` (`apk add --no-cache busybox=1.38.0-r13 busybox-binsh=1.38.0-r13 ssl_client=1.38.0-r13`) suivi de la suppression des gestionnaires `npm`/`yarn`/`corepack` a éliminé l'intégralité des vulnérabilités :

| Cible analysée | Outil | `CRITICAL` | `HIGH` | `MEDIUM` | `LOW` | Secrets | Statut |
| --- | --- | :---: | :---: | :---: | :---: | :---: | --- |
| `gradeflow:v1.0.0` | Trivy `0.77.0` (`os-pkgs` + `lang-pkgs` + `secret`) | **0** | **0** | **0** | **0** | **0** | Validé |
| `gradeflow:v2.0.0` | Trivy `0.77.0` (`os-pkgs` + `lang-pkgs` + `secret`) | **0** | **0** | **0** | **0** | **0** | Validé |
| `gradeflow:v2.0.1-demo-faulty` | Trivy `0.77.0` (`os-pkgs` + `lang-pkgs` + `secret`) | **0** | **0** | **0** | **0** | **0** | Validé |
| Dépendances `backend/` & `frontend/` | `npm audit` | **0** | **0** | **0** | **0** | — | Validé |

---

## 13. Déploiement Kubernetes

### Structure Kustomize et namespace sécurisé

L'orchestration s'appuie sur **Minikube (`v1.37.0`, runtime `containerd`)** et **Kustomize (`v5.8.1`)**, organisée entre une base commune ([`infrastructure/kubernetes/base/`](infrastructure/kubernetes/base/)) et l'overlay [`infrastructure/kubernetes/overlays/university/`](infrastructure/kubernetes/overlays/university/) :

- **Namespace `gradeflow-university`** : étiqueté `pod-security.kubernetes.io/enforce: restricted`, imposant au niveau de l'admission Kubernetes l'exécution non-root, l'absence d'élévation de privilèges, le retrait de toutes les capacités Linux et un profil `seccomp` `RuntimeDefault`.
- **Confiance TLS ciblée (`scripts/k8s-registry.sh`)** : configuration de `containerd` limitée à `/etc/containerd/certs.d/172.17.0.1:5443/` (`capabilities = ["pull", "resolve"]`) et création du `Secret` `gradeflow-registry` (`kubernetes.io/dockerconfigjson`) dans le seul namespace `gradeflow-university`.
- **`Deployment gradeflow` à 2 réplicas** :
  - `replicas: 2`, `revisionHistoryLimit: 10`, `minReadySeconds: 5`, `progressDeadlineSeconds: 180` ;
  - stratégie `RollingUpdate` avec **`maxSurge: 1`** et **`maxUnavailable: 0`** garantissant au moins deux pods prêts à tout instant ;
  - `terminationGracePeriodSeconds: 30` combiné à un hook **`lifecycle.preStop.sleep.seconds: 5`** assurant le retrait complet de l'adresse du pod des `EndpointSlices` et règles `kube-proxy` avant l'envoi de `SIGTERM` au serveur NestJS ;
  - sécurité conteneur : `runAsUser: 1000`, `runAsGroup: 1000`, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, `capabilities.drop: ["ALL"]`, `automountServiceAccountToken: false` ;
  - ressources : `requests` `100m` CPU / `128Mi` RAM, `limits` `500m` CPU / `512Mi` RAM ;
  - trois sondes HTTP : `startupProbe` (`/health/live`, délai initial `8 s`), `livenessProbe` (`/health/live`, période `10 s`) et `readinessProbe` (`/health/ready`, période `3 s`).
- **`Service gradeflow` (`NodePort 30050`)** : expose le port `3000` des deux pods sur le port `30050` du nœud Minikube (`192.168.49.2:30050`), relayé localement sur `127.0.0.1:30050` par une unité socket `systemd --user` ([`scripts/k8s-access.sh`](scripts/k8s-access.sh)).

Extrait du manifeste [`infrastructure/kubernetes/base/deployment.yaml`](infrastructure/kubernetes/base/deployment.yaml) :

```yaml
spec:
  replicas: 2
  revisionHistoryLimit: 10
  minReadySeconds: 5
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    spec:
      automountServiceAccountToken: false
      terminationGracePeriodSeconds: 30
      imagePullSecrets:
        - name: gradeflow-registry
      securityContext:
        runAsNonRoot: true
        runAsUser: 1000
        runAsGroup: 1000
        seccompProfile:
          type: RuntimeDefault
```

![Déploiement Kubernetes v1.0.0 sur 2 réplicas](docs/assets/kubernetes/k8s-deploiement-v1.png)
*Figure 6 — État du déploiement Kubernetes de GradeFlow v1.0.0 dans le namespace gradeflow-university : 2/2 réplicas Ready pointant vers le digest sha256:865d65c3..., Service NodePort 30050, EndpointSlice actif sur les deux adresses de pods et temps de réponse HTTP compris entre 1,4 ms et 2,3 ms.*

Lors du test de résilience par suppression volontaire d'un pod actif (`python3 scripts/k8s-continuity.py replace-one`), le second réplica a absorbé l'intégralité des calculs sans aucune erreur (`23 / 23` réponses `HTTP 200`, moyenne `14,00/20 Bien`) jusqu'à la convergence complète d'un nouveau pod en **`13,76 s`**.

---

## 14. Configuration dynamique du barème

### Mécanisme d'externalisation sans reconstruction d'image

Le barème des mentions n'est jamais figé dans le code TypeScript. Le chemin du fichier JSON est injecté par la variable d'environnement `GRADING_SCALE_PATH` :

1. **Sous Docker Compose** : `compose.yaml` monte `${GRADEFLOW_SCALE:-./backend/config/grading-scale.json}` en lecture seule sur `/app/backend/config/grading-scale.json`. Remplacer ce fichier puis redémarrer le conteneur (`docker compose restart`) applique immédiatement le nouveau barème avec **exactement le même identifiant d'image et de conteneur** (`scripts/check-scale.sh`).
2. **Sous Kubernetes avec Kustomize** : [`infrastructure/kubernetes/overlays/university/kustomization.yaml`](infrastructure/kubernetes/overlays/university/kustomization.yaml) utilise `configMapGenerator` pour produire une `ConfigMap` suffixée par empreinte de contenu (`gradeflow-scale-<hash>`) montée en lecture seule sur `/etc/gradeflow/grading-scale.json` :

```yaml
configMapGenerator:
  - name: gradeflow-public
    literals:
      - APP_MODE=university
      - NODE_ENV=production
      - HOST=0.0.0.0
      - PORT=3000
      - FRONTEND_ENABLED=true
      - SWAGGER_ENABLED=true
      - GRADING_SCALE_PATH=/etc/gradeflow/grading-scale.json
  - name: gradeflow-scale
    files:
      - grading-scale.json
```

Lorsqu'un opérateur modifie `infrastructure/kubernetes/overlays/university/grading-scale.json` et réapplique l'overlay Kustomize :
- Kustomize calcule un nouveau suffixe de hachage et génère une nouvelle `ConfigMap` immuable tout en préservant l'ancienne `ConfigMap` dans le cluster pour d'éventuels retours arrière ;
- la référence du volume dans le `Deployment` change automatiquement, déclenchant un `RollingUpdate` progressif des deux pods **sans recompiler le code ni reconstruire l'image Docker** (même digest SHA-256) ;
- avant toute écriture dans le cluster, `scripts/k8s-deploy.sh` exécute le validateur `validateScale()` de l'image existante dans un conteneur isolé (`--network none --read-only`) : un barème JSON invalide (par exemple `passingThreshold: 21`) est rejeté en amont avec `exit 1`, laissant les pods en service intacts.

### Démonstration réelle avec le barème alternatif (`test-2`)

En appliquant un barème alternatif à deux tranches (`À consolider` de `0` à `< 14,25` ; `Solide` de `14,25` à `20`) doté d'un seuil de réussite relevé à **`15,00 / 20`**, le même calcul de référence (`14,40 / 20`) change automatiquement de mention et d'état de réussite sans toucher à l'image Docker :

![Application dynamique du barème alternatif sans rebuild](docs/assets/application/ui-bareme-dynamique.png)
*Figure 7 — Application dynamique du barème alternatif (Version test-2, seuil de réussite 15,00/20) via ConfigMap Kustomize sans reconstruction de l'image : pour les mêmes notes (moyenne 14,40/20), l'application attribue désormais la mention « Solide » et signale « Seuil de réussite non atteint ».*

---

## 15. Pipeline CI/CD Jenkins

### Architecture dédiée et moindre privilège

L'automatisation CI/CD repose sur une séparation stricte entre l'ordonnancement et l'exécution :

- **Contrôleur `gradeflow-jenkins`** (Jenkins `2.541.3`, lié à `127.0.0.1:8080`) : `0` exécuteur, port TCP agent désactivé, **aucun accès au socket Docker**.
- **Agent `gradeflow-amd64`** : `1` exécuteur exclusif connecté par WebSocket (`3 CPU`, `4 Gio` RAM), disposant de Node.js `24.24.0`, Docker Buildx, `kubectl` et de l'autorité TLS du registre privé.
- **Trois Credentials isolés dans le dossier Jenkins `GradeFlow`** :
  1. `gradeflow-github` : clé SSH de déploiement GitHub en lecture seule ;
  2. `gradeflow-registry` : identifiants `htpasswd` du compte `gradeflow-jenkins` ;
  3. `gradeflow-kubernetes` : `kubeconfig` associé au `ServiceAccount` `gradeflow-jenkins`, limité par le rôle RBAC [`infrastructure/jenkins/rbac.yaml`](infrastructure/jenkins/rbac.yaml) au seul `Deployment` `gradeflow` et aux `ConfigMaps` du namespace `gradeflow-university` (`kubectl auth can-i` retourne `no` sur `secrets`, `delete pods`, `pods/exec` et le namespace `default`).

### Enchaînement des douze étapes du `Jenkinsfile`

Le job `GradeFlow/GradeFlow-CI-CD` scrute la branche `main` toutes les deux minutes (`pollSCM('H/2 * * * *')`) sans builds concurrents (`disableConcurrentBuilds()`) :

```mermaid
flowchart LR
    S1["1. Checkout\nGit SSH RO"] --> S2["2. Install\nnpm ci"]
    S2 --> S3["3. Quality\ntsc & ESLint"]
    S3 --> S4["4. Tests\n202 JUnit"]
    S4 --> S5["5. Build\nVite + Nest + Runtime"]
    S5 --> S6["6. Docker Build\nBuildx linux/amd64"]
    S6 --> S7["7. Security Scan\nTrivy 0 CVE / 0 Secret"]
    S7 --> S8["8. Registry Push\nregctl TLS + Digest"]
    S8 --> S9["9. Validation\nKustomize + dry-run"]
    S9 --> S10["10. Deploy\nKubernetes RBAC"]
    S10 --> S11["11. Verify\n2/2 Pods + HTTP E2E"]
    S11 --> S12["12. Reports\nArtefacts & Cleanup"]
```

Un **contrôle négatif dédié** (build n° 3 sur branche isolée avec `NEGATIVE_TEST=true`) a validé le caractère bloquant des portes de qualité : l'échec provoqué d'une assertion Vitest a interrompu immédiatement le pipeline à l'étape 4 (`Automated Tests`), publiant le rapport JUnit de l'échec et annulant toute construction Docker, publication au registre ou modification du déploiement Kubernetes actif.

![Build Jenkins v1.0.0 réussi](docs/assets/cicd/jenkins-build-v1.png)
*Figure 8 — Capture réelle du build Jenkins n° 6 livrant GradeFlow v1.0.0 (révision 7fd75a52d0ee) déclenché automatiquement par changement SCM sur main : 0 échec de test et 10 artefacts d'audit archivés.*

![Build Jenkins v2.0.0 réussi](docs/assets/cicd/jenkins-build-v2.png)
*Figure 9 — Capture réelle du build Jenkins n° 7 livrant GradeFlow v2.0.0 (révision 7109b9c45d7b) en 3 min 38 s : validation des 202 tests JUnit, scan Trivy vierge, publication par digest et vérification HTTP complète.*

---

## 16. Supervision Nagios

### Cinq contrôles applicatifs et métier toutes les 30 secondes

La supervision continue est assurée par **Nagios Core `4.4.6`** via le fichier dédié [`infrastructure/nagios/gradeflow.cfg`](infrastructure/nagios/gradeflow.cfg) et le plugin Python autonome [`infrastructure/nagios/check_gradeflow.py`](infrastructure/nagios/check_gradeflow.py) (bibliothèque standard uniquement, délai d'expiration strict de `5 s` par signal `SIGALRM`).

Chaque service est vérifié toutes les **`30 s`** (`check_interval 0.5`), avec contre-vérification à **`10 s`** (`retry_interval 0.166667`) et passage de l'état `SOFT` à l'état `HARD` au bout de **`2` tentatives consécutives** (`max_check_attempts 2`) :

| Service supervisé | Requête HTTP (`127.0.0.1:30050`) | Critère de validation `OK` |
| --- | --- | --- |
| **`Interface`** | `GET /` | `HTTP 200`, présence de `<title>GradeFlow`, de `id="root"` et des références `/assets/`. |
| **`API`** | `GET /api/v1/version` | `HTTP 200`, JSON valide exposant `"name": "GradeFlow"` et une clé `"version"` renseignée. |
| **`Calcul`** | `POST /api/v1/calculator/calculate` | `HTTP 200`, calcul de référence `10×1 + 16×2` retournant exactement `"weightedAverage": "14.00"` et `"mention": "Bien"`. |
| **`Readiness`** | `GET /health/ready` | `HTTP 200` et charge utile JSON `{"status":"ready"}`. |
| **`Latence`** | `GET /health/ready` | Temps de réponse monotone : `OK ≤ 1,000 s`, `WARNING ]1,000 ; 3,000] s`, `CRITICAL > 3,000 s` (avec métrique perfdata `|time=...`). |

À chaque transition d'état `HARD`, le contact dédié `gradeflow` (sans permission de soumission de commandes CGI) exécute [`infrastructure/nagios/notify_gradeflow.py`](infrastructure/nagios/notify_gradeflow.py), qui consigne l'événement horodaté en UTC (`PROBLEM` ou `RECOVERY`) dans `/var/log/nagios4/gradeflow/notifications.log` (`0640`, `nagios:adm`).

![Interface Nagios Core avec les 5 services OK](docs/assets/monitoring/nagios-services-ok.png)
*Figure 10 — Interface web Nagios Core 4.4.6 affichant l'hôte gradeflow-university Up et les cinq services applicatifs (API, Calcul, Interface, Latence, Readiness) à l'état OK avec des temps de réponse compris entre 4 ms et 8 ms.*

![Détection Nagios lors d'une mise à l'échelle temporaire à 0 réplica](docs/assets/monitoring/nagios-panne-totale-0-replica.png)
*Figure 11 — Validation de la chaîne d'alerte Nagios lors de l'exercice contrôlé à zéro réplica (infrastructure/nagios/incident.sh) : escalade SOFT (1/2) → HARD CRITICAL (2/2) sur les cinq services et émission de cinq notifications PROBLEM avant restauration automatique.*

---

## 17. Rolling Update

### Protocole de mise à jour progressive `v1.0.0` → `v2.0.0`

Afin de démontrer et mesurer objectivement l'absence d'interruption de service lors d'une évolution applicative :

1. La version **`v1.0.0`** (`sha256:865d65c3...`, révision Kubernetes `9`) est déployée et stabilisée sur `2/2` réplicas avec les cinq services Nagios en `HARD OK`.
2. Le collecteur continu [`scripts/rollout/observe.py`](scripts/rollout/observe.py) (piloté par [`scripts/rollout/rolling.sh`](scripts/rollout/rolling.sh)) est démarré **avant** la publication de `v2.0.0`. Toutes les `600 ms`, il ouvre des connexions HTTP indépendantes sur `127.0.0.1:30050` pour contrôler `/api/v1/version`, un calcul `POST /api/v1/calculator/calculate` (`14,00/20 Bien`), la page HTML `/` et l'intégrité SHA-256 de tous les bundles JS/CSS, tout en relevant toutes les `800 ms` l'état des pods dans Kubernetes.
3. Le commit **`v2.0.0`** (ajoutant l'en-tête HTTP `X-GradeFlow-Version: v2.0.0` sur toutes les réponses) est poussé sur `main`. Par scrutation SCM, Jenkins lance automatiquement le build n° 7, publie le nouveau digest `sha256:6b5bb66a...` et met à jour le `Deployment` `gradeflow` en révision `10`.
4. Grâce à `maxSurge: 1`, `maxUnavailable: 0`, `minReadySeconds: 5` et `preStop: sleep 5`, Kubernetes démarre d'abord un troisième pod en `v2.0.0`, attend la validation de sa `readinessProbe`, puis draine et retire progressivement les pods `v1.0.0` un par un.

### Résultats mesurés durant le Rolling Update

| Indicateur mesuré (`observe.py` & `summary.py`) | Résultat observé |
| --- | --- |
| **Durée totale de l'observation continue** | `327,046 s` (`543` cycles complets) |
| **Requêtes HTTP totales exécutées** | **`3 258 / 3 258` réponses `HTTP 200` (`0` erreur HTTP, réseau ou de contenu)** |
| **Répartition des versions observées (`/api/v1/version`)** | `496` réponses `v1.0.0` puis `47` réponses `v2.0.0` (avec `X-GradeFlow-Version: v2.0.0`) |
| **Calculs pondérés de contrôle** | `543 / 543` calculs exacts (`14,00 / 20`, mention `Bien`, barème `1.0`) |
| **Intégrité des actifs statiques (`HTML`, `theme.js`, `JS`, `CSS`)** | `543` vérifications par ressource, empreintes SHA-256 constantes et sans corruption |
| **Durée de la fenêtre de transition Kubernetes (rév. `9` → rév. `10`)** | `35,418 s` (`17:02:06` à `17:02:41` UTC) — `354 / 354` requêtes HTTP 200 pendant la transition |
| **Coexistence simultanée de pods `v1.0.0` et `v2.0.0` prêts** | `20` relevés consécutifs (`3/2` pods `Ready`, disponibilité minimale maintenue à `2` pods) |
| **Validation complémentaire avec drainage `preStop: sleep 5`** | `1 415 / 1 415` requêtes HTTP 200 consécutives sans aucune réinitialisation TCP |

![Preuve Kubernetes de coexistence V1 et V2 durant le Rolling Update](docs/assets/kubernetes/k8s-rolling-update-coexistence.png)
*Figure 12 — Capture prise en cours de Rolling Update (17:02:23 UTC) : le Deployment affiche 3/2 réplicas prêts et l'EndpointSlice route simultanément vers les deux pods v1.0.0 (sha256:865d65c3...) et le nouveau pod v2.0.0 (sha256:6b5bb66a...), assurant zéro interruption de service.*

---

## 18. Déploiement défectueux et rollback

### Scénario complet d'incident métier et de restauration

```mermaid
sequenceDiagram
    participant J as Jenkins (Demo-Faulty)
    participant K as Kubernetes (gradeflow-university)
    participant N as Nagios Core (check_gradeflow.py)
    participant O as Opérateur DevOps (kubectl)

    J->>K: Déploie v2.0.1-demo-faulty (sha256:bab26046, révision 11)
    Note over K: /health/live & /health/ready = 200 (2/2 pods Ready)\nmais GET / et POST /calculate = HTTP 503
    N->>K: Contrôle 30 s sur 127.0.0.1:30050
    K-->>N: HTTP 503 sur Interface et Calcul (200 sur API/Readiness)
    Note over N: 17:15:22 UTC — SOFT CRITICAL (1/2)\n17:15:33 UTC — HARD CRITICAL (2/2) + 2 PROBLEM
    O->>K: 17:15:43 UTC — kubectl rollout undo deployment/gradeflow
    Note over K: Bascule vers le ReplicaSet v2.0.0 (révision 12) en 27,37 s
    N->>K: Contrôles suivants (17:16:03 & 17:16:33 UTC)
    K-->>N: HTTP 200 (14,00/20 Bien, version v2.0.0)
    Note over N: 2 notifications RECOVERY — 5/5 services HARD OK
```

### 1. Déploiement isolé de `v2.0.1-demo-faulty` (`HTTP 503`)

Sur la branche isolée **`demo/faulty`** (tag **`v2.0.1-demo-faulty`**), un middleware ciblé simule une panne fonctionnelle sévère : les sondes techniques `/health/live`, `/health/ready` et l'endpoint `/api/v1/version` continuent de répondre `HTTP 200` (de sorte que Kubernetes considère les conteneurs sains et achève le remplacement des deux réplicas), tandis que l'interface `/` et le moteur `POST /api/v1/calculator/calculate` renvoient **`HTTP 503 Service Unavailable`** (`Cache-Control: no-store`).

Le déploiement est déclenché manuellement via le job dédié `GradeFlow/GradeFlow-Demo-Faulty` (`Jenkinsfile.demo`, sans Poll SCM) après suspension temporaire du job standard et armement d'un minuteur `systemd` de secours (`scripts/rollout/window.sh`) :

![Build Jenkins manuel de la version défectueuse](docs/assets/cicd/jenkins-build-demo-faulty.png)
*Figure 13 — Build Jenkins manuel n° 2 du job isolé GradeFlow-Demo-Faulty livrant la version v2.0.1-demo-faulty (commit f69bf097cd8c) depuis la branche demo/faulty après réussite des 153 tests backend (incluant les 7 tests de comportement HTTP 503).*

![État Kubernetes pendant la panne HTTP 503](docs/assets/kubernetes/k8s-deploiement-faulty-503.png)
*Figure 14 — État du cluster en révision 11 (17:15:07 UTC) : les deux pods v2.0.1-demo-faulty (sha256:bab26046...) sont marqués Ready 1/1 car /health/live et /health/ready renvoient HTTP 200, alors que / et /api/v1/calculator/calculate répondent HTTP 503.*

### 2. Détection ciblée de l'anomalie par Nagios Core

Cet exercice met en évidence la complémentarité indispensable entre les sondes Kubernetes et la supervision fonctionnelle externe : bien que `2/2` pods soient `Ready`, Nagios Core isole immédiatement les deux services métier défaillants (**`Interface`** et **`Calcul`**) :
- passage en `SOFT CRITICAL (1/2)` à `17:15:22 UTC` ;
- confirmation en **`HARD CRITICAL (2/2)` à `17:15:33 UTC`** après la contre-vérification à `10 s`, avec écriture de deux notifications `PROBLEM` dans `/var/log/nagios4/gradeflow/notifications.log`, tandis que `API`, `Latence` et `Readiness` demeurent `OK`.

![Alerte ciblée Nagios Core sur Interface et Calcul en HTTP 503](docs/assets/monitoring/nagios-alerte-ciblee-503.png)
*Figure 15 — Détection ciblée dans Nagios Core (17:15:42 UTC) : Calcul et Interface apparaissent en CRITICAL (attempt 2/2 : HTTP 503) tandis que API, Latence et Readiness restent en OK.*

### 3. Rollback Kubernetes, historique des révisions et rétablissement

Dès confirmation de l'alerte `HARD CRITICAL`, le retour arrière est exécuté à `17:15:43 UTC` via [`scripts/rollout/rollback.sh`](scripts/rollout/rollback.sh) :

```bash
kubectl -n gradeflow-university rollout history deployment/gradeflow
kubectl -n gradeflow-university rollout undo deployment/gradeflow
kubectl -n gradeflow-university rollout status deployment/gradeflow --timeout=210s
kubectl -n gradeflow-university rollout history deployment/gradeflow
```

Kubernetes réactive immédiatement le `ReplicaSet` existant de `v2.0.0` (`sha256:6b5bb66a...`), promouvant l'ancienne révision `10` au rang de **révision `12`** tout en conservant la révision `9` (`v1.0.0`) et la révision `11` (`v2.0.1-demo-faulty`) dans l'historique (`revisionHistoryLimit: 10`). Le service complet et le calcul `14,00/20 Bien` sont rétablis en **`27,374 secondes`** (`17:16:11 UTC`), suivis des notifications Nagios `RECOVERY` à `17:16:03 UTC` (`Interface`) et `17:16:33 UTC` (`Calcul`).

![Exécution de kubectl rollout undo et historique des révisions](docs/assets/kubernetes/k8s-rollback-history.png)
*Figure 16 — Trace d'exécution réelle du rollback : consultation de l'historique (révisions 1 à 11), exécution de kubectl rollout undo deployment/gradeflow, suivi rollout status achevé en 27,37 s, passage à la révision 12 et validation immédiate du retour à v2.0.0 (calcul 14,00/20 Bien).*

![Rétablissement des 5 services Nagios en état OK après rollback](docs/assets/monitoring/nagios-retablissement-ok.png)
*Figure 17 — Interface Nagios Core après le rollback (17:16:42 UTC) : retour confirmé des cinq services supervisés à l'état OK.*

---

## 19. Tests et résultats

Le projet totalise **210 tests automatisés** (`100 %` de réussite) complétés par des vérifications de compilation, d'exécution runtime, de sécurité, de conteneurisation, d'orchestration et de continuité HTTP :

| Catégorie de validation | Outils et périmètre vérifié | Résultat obtenu |
| --- | --- | --- |
| **Tests unitaires backend** | Jest (`calculator.spec.ts`, `config.spec.ts`) : précision `BigInt`, cas limites d'arrondi (`9,994`, `9,995`, `14,125`), 100 modules, 6 mentions, validation et rejet de 19 barèmes invalides et 13 configurations erronées. | **`65 / 65` réussis** |
| **Tests d'intégration backend** | Jest + Supertest + Swagger Parser (`api.e2e-spec.ts`, `frontend.e2e-spec.ts`) : contrat REST, 45 cas de rejet DTO/JSON, anti-pollution `__proto__`, limite `128 Kio` (`413`), rate limiting (`429`), Helmet, conformité OpenAPI 3, cache statique et en-tête `X-GradeFlow-Version`. | **`81 / 81` réussis** (`146 / 146` au total sur `main`, et **`153 / 153`** sur `demo/faulty` avec `faulty.e2e-spec.ts`) |
| **Tests frontend** | Vitest + Testing Library (`model.test.ts`, `App.test.tsx`) : normalisation virgule/point, formatage français, limite à 100 lignes, `localStorage`, debounce `380 ms`, annulation `AbortController`, thèmes, export PDF et gestion des erreurs HTTP. | **`56 / 56` réussis** |
| **Contrôle statique & Runtime** | TypeScript (`tsc --noEmit` / `tsc -b`), ESLint (`--max-warnings 0`), builds Vite & NestJS, `verify-runtime.mjs` (3 démarrages avec barèmes distincts + 3 rejets contrôlés sans modification de `dist/`). | **`0` erreur, `0` avertissement**, empreinte SHA-256 de `dist/` intacte |
| **Tests du plugin Nagios** | `unittest` (`infrastructure/nagios/test_check.py`) : erreurs HTTP 503, coupure réseau, JSON corrompu, exactitude du calcul, seuils de latence (`1 s` / `3 s`), expiration à `5 s` et commande inconnue (`UNKNOWN`). | **`8 / 8` réussis** |
| **Sécurité DevSecOps** | Trivy `0.77.0` (`vuln` + `secret`) sur archives OCI, `npm audit`, contrôle RBAC `kubectl auth can-i`, audit des fichiers et de l'historique Git. | **`0` CVE, `0` secret**, refus RBAC vérifié hors périmètre |
| **Conteneur & Barème dynamique** | `scripts/check-container.mjs`, `scripts/check-scale.sh` (Compose) et `ConfigMap` Kustomize (`1.0` → `test-2` → invalide rejeté → `1.0`). | Même ID d'image/conteneur sous Compose, rollout sans rebuild sous K8s |
| **Haute disponibilité & Rollback** | `scripts/k8s-continuity.py replace-one`, suivi Rolling Update `v1.0.0` → `v2.0.0` (`observe.py`), panne `v2.0.1-demo-faulty` et `kubectl rollout undo`. | `replace-one` rétabli en `13,76 s` ; **`3 258 / 3 258` HTTP 200** en Rolling Update ; rollback en **`27,37 s`** |

---

## 20. Installation et démarrage du projet

### A. Prérequis

- Environnement Linux `x86_64` (Ubuntu `24.04 LTS` ou distribution équivalente / WSL2)
- **Node.js `24.24.0`** et **npm `11.21.3`** (déclarés dans [`.node-version`](.node-version))
- **Docker Engine**, **Docker Compose** et **Docker Buildx**
- **Minikube**, **`kubectl`** et **Kustomize** (pour le déploiement Kubernetes)
- **Python 3.10+** (pour les scripts de vérification, le pipeline et le plugin Nagios)

### B. Clonage et installation locale (développement et tests)

```bash
git clone https://github.com/Oussaouab/GradeFlow-DevOps.git
cd GradeFlow-DevOps

# Si Node.js 24.24.0 est installé dans ~/.local/opt :
export PATH="$HOME/.local/opt/node-v$(cat .node-version)-linux-x64/bin:$PATH"

# Installation déterministe des dépendances
(cd backend && npm ci)
(cd frontend && npm ci)

# Exécution de l'ensemble des contrôles de qualité et des 210 tests automatisés
(cd backend && npm run typecheck && npm run lint && npm test && npm run test:e2e && npm run build && npm run test:runtime)
(cd frontend && npm run typecheck && npm run lint && npm test && npm run build)
python3 infrastructure/nagios/test_check.py
```

Pour lancer l'application complète localement sur un processus unique (`http://127.0.0.1:3000`, Swagger UI sur `http://127.0.0.1:3000/api/docs`) :

```bash
FRONTEND_ENABLED=true SWAGGER_ENABLED=true node backend/dist/main.js
```

### C. Exécution conteneurisée avec Docker et Docker Compose

```bash
# 1. Construire l'image multi-stage linux/amd64
docker buildx build --builder default --load --platform linux/amd64 \
  --build-arg VERSION="$(cat RELEASE)" \
  --build-arg REVISION="$(git rev-parse HEAD)" \
  -t "gradeflow:$(cat RELEASE)" .

# 2. Analyser l'image avec Trivy (vulnérabilités + secrets)
GRADEFLOW_IMAGE="gradeflow:$(cat RELEASE)" scripts/scan-image.sh

# 3. Démarrer avec Docker Compose sur http://127.0.0.1:3000 et valider l'API + l'interface
export GRADEFLOW_IMAGE="gradeflow:$(cat RELEASE)"
docker compose up -d --wait --pull never
VERSION="$(cat RELEASE)" node scripts/check-container.mjs

# 4. Tester le changement dynamique de barème sans reconstruire l'image
GRADEFLOW_IMAGE="gradeflow:$(cat RELEASE)" scripts/check-scale.sh
```

### D. Déploiement complet sur registre privé TLS et Kubernetes (Minikube)

```bash
# 1. Initialiser (première fois uniquement) et démarrer le registre privé TLS sur 172.17.0.1:5443
test -d infrastructure/registry/secrets || infrastructure/registry/init.sh
docker compose -f infrastructure/registry/compose.yaml up -d

# 2. Publier l'image analysée dans le registre privé TLS et relever son digest SHA-256
GRADEFLOW_IMAGE="gradeflow:$(cat RELEASE)" infrastructure/registry/transfer.sh publish

# 3. Configurer la confiance TLS containerd et le Secret de tirage dans Minikube
scripts/k8s-registry.sh

# 4. Valider le barème Kustomize et déployer les 2 réplicas dans gradeflow-university
scripts/k8s-deploy.sh

# 5. Activer le relais local 127.0.0.1:30050 et vérifier les deux réplicas
scripts/k8s-access.sh
VERSION="$(cat RELEASE)" scripts/k8s-check.sh
```

### E. Reprise rapide de l'ensemble du laboratoire

Sur un laboratoire déjà initialisé (Docker, registre TLS, Minikube, Jenkins, Apache et Nagios Core), une seule commande idempotente démarre et contrôle les sept briques dans l'ordre requis :

```bash
scripts/lab-start.sh
```

Guides opérationnels détaillés disponibles dans [`docs/`](docs/) :
- Architecture : [Vue d'ensemble](docs/architecture/overview.md) · [Backend NestJS](docs/architecture/backend.md) · [Frontend React](docs/architecture/frontend.md) · [Sécurité DevSecOps](docs/architecture/security.md)
- Installation & Exploitation : [Environnement local](docs/installation/setup.md) · [Docker & Trivy](docs/deployment/docker.md) · [Registre privé TLS](infrastructure/registry/README.md) · [Kubernetes & ConfigMap](docs/deployment/kubernetes.md) · [Jenkins CI/CD](docs/deployment/jenkins.md) · [RBAC Jenkins](infrastructure/jenkins/README.md) · [Supervision Nagios](docs/deployment/nagios.md) · [Rolling Update & Rollback](docs/deployment/rolling-update.md) · [Reprise du laboratoire](docs/deployment/lab-startup.md)

---

## 21. Conclusion

La réalisation de **GradeFlow** démontre comment une application métier sobre et rigoureusement conçue — un calculateur universitaire de moyennes pondérées exact en `BigInt`, sans base de données et piloté par un barème JSON externe — s'intègre dans une chaîne **DevOps et DevSecOps** complète, reproductible et mesurable.

L'articulation entre **Git/GitHub**, **Jenkins** (pipeline déclaratif en 12 étapes et contrôles bloquants), **Docker Buildx** (image multi-stage `FROM scratch` non-root en lecture seule), **Trivy** (`0` vulnérabilité, `0` secret), le **registre privé TLS 1.3** (référencement exclusif par digest SHA-256), **Kubernetes / Kustomize** (`2` réplicas durcis, `ConfigMaps` hachées permettant la mise à jour du barème sans rebuild, RBAC minimal) et **Nagios Core** (`5` contrôles applicatifs toutes les `30 s`) a permis de valider par l'expérience les exigences clés d'une mise en production moderne : **zéro erreur HTTP sur `3 258` requêtes** lors du Rolling Update `v1.0.0` → `v2.0.0`, **détection ciblée en moins de 30 secondes** d'une panne fonctionnelle `HTTP 503` masquée aux sondes techniques des conteneurs, et **restauration complète du service en `27,37` secondes** par `kubectl rollout undo` avec préservation intégrale de l'historique des révisions.

Les éléments complets d'analyse, de modélisation UML et de synthèse académique figurent dans le [rapport PDF](livrables/GradeFlow_Rapport_Academique.pdf) et la [présentation PowerPoint](livrables/GradeFlow_Presentation_Academique.pptx) joints au dossier [`livrables/`](livrables/).
