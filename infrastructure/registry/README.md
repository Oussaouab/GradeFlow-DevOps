# Registre Docker privé TLS de GradeFlow

[Accueil](../../README.md) · [Guide Docker](../../docs/deployment/docker.md) · [Guide Kubernetes](../../docs/deployment/kubernetes.md)

L'instance dédiée `registry:3.1.4` de GradeFlow s'exécute dans un projet Docker Compose séparé sur la passerelle du bridge Docker local (`172.17.0.1:5443`). Le certificat serveur X.509 couvre exactement l'extension `subjectAltName=IP:172.17.0.1` et est signé par l'autorité locale dédiée `GradeFlow Lab CA`.

## Initialisation unique

Depuis la racine du projet sous `devops2` (UID/GID `1000`), vérifier le contexte Docker local, la passerelle réseau et la disponibilité du port `5443` avant la première installation. Le script `init.sh` échoue volontairement si le répertoire `secrets/` existe déjà afin de ne jamais écraser les clés ni le stockage existant.

```bash
docker context show
docker network inspect bridge --format '{{json .IPAM.Config}}'
ss -lnt | grep ':5443 '
infrastructure/registry/init.sh
docker compose -f infrastructure/registry/compose.yaml up -d
```

Sans authentification HTTP Basic, l'API v2 du registre doit répondre `HTTP 401` avec validation stricte de la chaîne TLS (`TLS=0`) :

```bash
curl --cacert infrastructure/registry/secrets/ca.crt -sS -o /dev/null \
  -w '%{http_code} TLS=%{ssl_verify_result}\n' https://172.17.0.1:5443/v2/
```

Le répertoire `infrastructure/registry/secrets/`, exclu de Git et du contexte de build Docker, n'est accessible qu'au propriétaire (`umask 077`). Il contient l'autorité locale (`ca.crt`, `ca.key`), le certificat et la clé privée du serveur (`server.crt`, `server.key`), les mots de passe générés aléatoirement, le fichier `htpasswd` chiffré en `bcrypt` (coût 12) ainsi que le volume persistant `data/`. Le conteneur non-root du registre ne monte que `server.crt`, `server.key`, `htpasswd` (en lecture seule) et `data/`, avec suppression par API désactivée (`delete.enabled: false`).

## Publication et récupération par digest

Après validation des tests automatisés et de l'analyse Trivy sur **la même image**, publier un nouveau tag via :

```bash
export GRADEFLOW_IMAGE=gradeflow:v2.0.0
scripts/scan-image.sh
infrastructure/registry/transfer.sh publish
```

Pour récupérer une image de référence par son digest SHA-256 immuable et la démarrer localement via Docker Compose :

```bash
digest=sha256:6b5bb66aff82711d4ffe67847119934000a36e024bcae833178723b0ec169883
infrastructure/registry/transfer.sh pull "$digest"
export GRADEFLOW_IMAGE="gradeflow-verified:${digest:7:12}"
docker compose up -d --wait --pull never
node scripts/check-container.mjs
```

Le transfert s'effectue via `regctl` exécuté dans un conteneur non-root (`1000:1000`, `cap-drop ALL`, `no-new-privileges`) sans accès au socket Docker et avec une session temporaire en mémoire sous `/run/user/1000`, automatiquement nettoyée en fin d'exécution.

## Comptes séparés et consommateurs

Trois comptes `htpasswd` distincts séparent les rôles :
- `gradeflow-publisher` : publication manuelle opérateur via `transfer.sh` ;
- `gradeflow-jenkins` : publication automatisée depuis le pipeline CI/CD via `infrastructure/jenkins/publish.py` ;
- `gradeflow-university` : tirage d'images par digest depuis `containerd` dans Minikube (`Secret` Kubernetes `gradeflow-registry`).
