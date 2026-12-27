# Architecture et sécurité de Jenkins CI/CD

[Accueil](../../README.md) · [Exploitation du pipeline](../../docs/deployment/jenkins.md) · [Jenkinsfile](../../Jenkinsfile)

## Contrôleur dédié et isolation

Le contrôleur `gradeflow-jenkins` (Jenkins 2.541.3, Java 17) s'exécute sous l'UID `1000:1000` dans un réseau Docker dédié, exposé uniquement sur la boucle locale `127.0.0.1:8080`. Il est configuré avec `2 CPU`, `2 Gio` de RAM, **zéro exécuteur** sur le contrôleur, port TCP JNLP désactivé et **aucun montage du socket Docker**. Le contrôleur se limite à l'ordonnancement, à la lecture du `Jenkinsfile` par Git SSH en lecture seule et à l'archivage des rapports.

## Identifiants isolés (Jenkins Credentials)

Le dossier Jenkins `GradeFlow` regroupe trois Credentials transmis uniquement aux étapes qui en ont besoin. Les fichiers sources locaux résident dans `infrastructure/jenkins/secrets/`, hors Git et hors contexte Docker.

| Identifiant Jenkins | Type | Périmètre |
| --- | --- | --- |
| `gradeflow-github` | Clé privée SSH (`git`) | Deploy key GitHub en lecture seule pour `Oussaouab/GradeFlow-DevOps` |
| `gradeflow-registry` | Utilisateur / mot de passe | Compte `gradeflow-jenkins` sur le registre TLS `172.17.0.1:5443` |
| `gradeflow-kubernetes` | Fichier secret | `kubeconfig` du `ServiceAccount` `gradeflow-jenkins` (`gradeflow-university`) |

La clé publique de `github.com` est vérifiée strictement via `known_hosts` sur le contrôleur et sur l'agent. La publication au registre (`publish.py`) exige un code `HTTP 404` préalable sur le tag cible afin d'interdire tout écrasement silencieux, pousse l'archive OCI scannée via `regctl` non-root et contrôle la correspondance exacte de l'en-tête `Docker-Content-Digest`.

## Moindre privilège Kubernetes (RBAC)

Le manifeste [rbac.yaml](rbac.yaml) limite le `ServiceAccount` `gradeflow-jenkins` au seul namespace `gradeflow-university` :
- `get` et `patch` sur l'unique `Deployment` nommé `gradeflow` ;
- `get` et `create` sur les `ConfigMaps` du namespace ;
- `get` sur le `Service` `gradeflow` ;
- `list` sur les `pods` et `endpointslices`.

Le pipeline ne possède aucun droit sur les `Secrets`, aucune permission `delete` ou `pods/exec`, et aucun accès aux autres namespaces (`kubectl auth can-i` vérifié dans `prepare-access.sh`).

## Agent dédié `gradeflow-amd64`

L'agent `gradeflow-amd64` (`1` exécuteur exclusif, `3 CPU`, `4 Gio` de RAM) se connecte au contrôleur en WebSocket local (`start-agent.sh`). Son espace de travail réside dans `~/.local/share/gradeflow-jenkins/agent`, avec identité de chemin hôte/conteneur pour permettre le montage des archives temporaires lors des analyses Trivy et des transferts `regctl`.

## Initialisation hors pipeline

Le script `bootstrap.groovy` documente la création initiale du dossier `GradeFlow`, des trois Credentials, du nœud `gradeflow-amd64` et du job `GradeFlow/GradeFlow-CI-CD`. Une fois l'environnement initialisé, les reprises courantes du laboratoire utilisent simplement `docker start gradeflow-jenkins` et `docker start gradeflow-agent` (ou `scripts/lab-start.sh`).
