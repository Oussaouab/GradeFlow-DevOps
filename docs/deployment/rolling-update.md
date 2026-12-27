# Rolling Update, déploiement défectueux et rollback

[Accueil](../../README.md) · [Kubernetes](kubernetes.md) · [Jenkins](jenkins.md) · [Nagios](nagios.md)

## Versions du scénario d'exploitation

| Version | Tag / Branche | Digest OCI SHA-256 | Comportement |
| --- | --- | --- | --- |
| `v1.0.0` | `v1.0.0` (`main`) | `sha256:865d65c396c1f86586c2aa57ea75b5014255271c55b9184fb735df7345ac9074` | Version stable initiale sur 2 réplicas. |
| `v2.0.0` | `v2.0.0` (`main`) | `sha256:6b5bb66aff82711d4ffe67847119934000a36e024bcae833178723b0ec169883` | Émet l'en-tête HTTP `X-GradeFlow-Version: v2.0.0` sur toutes les réponses. |
| `v2.0.1-demo-faulty` | `v2.0.1-demo-faulty` (`demo/faulty`) | `sha256:bab26046b4f75e70260cac4bca8a883d3ddf0e6fe2664307ae7ce5072f5343e0` | Simulation isolée de régression métier : `HTTP 503` sur `/` et `/api/v1/calculator/calculate`, tandis que `/health/live`, `/health/ready` et `/api/v1/version` répondent `HTTP 200`. |

## 1. Suivi continu d'un Rolling Update `v1.0.0` → `v2.0.0`

Lorsque `v1.0.0` est active sur le cluster, lancer le collecteur d'observations avant la livraison de `v2.0.0` :

```bash
scripts/rollout/rolling.sh
```

`observe.py` interroge `127.0.0.1:30050` toutes les `600 ms` en connexions HTTP indépendantes (`/api/v1/version`, `POST /api/v1/calculator/calculate`, `/` et actifs statiques) tout en échantillonnant en parallèle les révisions et les pods Kubernetes (`pods.jsonl`). `summary.py` consolide les métriques (codes HTTP, latence maximale, coexistence des deux images prêtes, nombre minimal de réplicas disponibles).

Lors de la campagne mesurée (`327,046 s`, `543` cycles), **`3 258 / 3 258` requêtes HTTP ont répondu `200 OK` (`0` erreur)** avec coexistence observée des pods `v1.0.0` et `v2.0.0` sur `20` relevés consécutifs (`3/2` pods prêts, minimum `2` disponibles).

## 2. Déploiement volontairement défectueux (`demo/faulty`)

La branche `demo/faulty` ne doit jamais être fusionnée dans `main`. La livraison contrôlée par le job manuel `GradeFlow-Demo-Faulty` (`Jenkinsfile.demo`) est encadrée par une fenêtre temporaire armant un minuteur `systemd --user` de restauration automatique :

```bash
stable="172.17.0.1:5443/gradeflow@sha256:6b5bb66aff82711d4ffe67847119934000a36e024bcae833178723b0ec169883"
commit="$(git rev-parse demo/faulty)"

scripts/rollout/job.sh prepare
scripts/rollout/window.sh arm "$stable" "$commit"
scripts/rollout/job.sh run

# Une fois le rollout achevé, vérifier l'état de chaque pod et du Service
python3 scripts/rollout/check-fault.py
scripts/rollout/evidence.sh
```

Les sondes `/health/live` et `/health/ready` restant à `200`, Kubernetes déclare les deux pods `Ready`, mais Nagios Core détecte immédiatement la défaillance métier : `Interface` et `Calcul` passent en `SOFT CRITICAL (1/2)` puis `HARD CRITICAL (2/2)` (`HTTP 503`) tandis que `API`, `Readiness` et `Latence` restent `OK`.

## 3. Rollback Kubernetes et restauration

```bash
# Séquence automatisée avec contrôle du ReplicaSet précédent
scripts/rollout/rollback.sh "$stable"
scripts/rollout/job.sh resume
```

Ou directement via `kubectl` :

```bash
kubectl -n gradeflow-university rollout history deployment/gradeflow
kubectl -n gradeflow-university rollout undo deployment/gradeflow
kubectl -n gradeflow-university rollout status deployment/gradeflow --timeout=210s
kubectl -n gradeflow-university rollout history deployment/gradeflow
```

Kubernetes bascule vers le `ReplicaSet` existant de `v2.0.0` en incrémentant le numéro de révision, rétablit le calcul `14,00/20 Bien` en `27,37 s` et Nagios journalise les deux notifications `RECOVERY` ramenant les cinq services à `HARD OK`.
