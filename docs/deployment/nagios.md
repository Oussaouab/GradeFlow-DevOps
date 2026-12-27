# Supervision continue avec Nagios Core

[Accueil](../../README.md) · [Configuration Nagios](../../infrastructure/nagios/gradeflow.cfg) · [Rolling Update et rollback](rolling-update.md)

## Architecture de supervision

La configuration dédiée `infrastructure/nagios/gradeflow.cfg` (installée dans `/etc/nagios4/conf.d/gradeflow.cfg` via `sudo infrastructure/nagios/install.sh`) déclare l'hôte `gradeflow-university` et cinq services applicatifs contrôlés toutes les `30` secondes (`check_interval 0.5` sur l'unité globale de `60 s`, `retry_interval 0.166667` soit `10 s`, `max_check_attempts 2`, délai maximal HTTP `5 s`).

## Contrôles exécutés par `check_gradeflow.py`

| Service Nagios | Requête sur `127.0.0.1:30050` | Condition `OK` |
| --- | --- | --- |
| `Interface` | `GET /` | `HTTP 200`, présence de `<title>GradeFlow`, de `id="root"` et des actifs `/assets/`. |
| `API` | `GET /api/v1/version` | `HTTP 200`, JSON valide contenant `"name": "GradeFlow"` et une version non vide. |
| `Calcul` | `POST /api/v1/calculator/calculate` | `HTTP 200`, calcul de référence `10×1 + 16×2` retournant `14.00` et la mention `Bien`. |
| `Readiness` | `GET /health/ready` | `HTTP 200` et réponse `{"status":"ready"}`. |
| `Latence` | `GET /health/ready` | Durée monotone `≤ 1 s` (`OK`), `]1 ; 3] s` (`WARNING`), `> 3 s` (`CRITICAL`). |

## Escalade `SOFT` / `HARD` et notifications

Un premier échec place le service en état `SOFT CRITICAL (1/2)` et planifie une contre-vérification `10 s` plus tard. Si l'anomalie persiste (`2/2`), le service passe en `HARD CRITICAL` et Nagios invoque `notify_gradeflow.py`, qui enregistre l'événement `PROBLEM` (puis `RECOVERY` lors du retour à la normale) dans `/var/log/nagios4/gradeflow/notifications.log` (`0640`, `nagios:adm`).

## Validation unitaire et exercice d'indisponibilité

```bash
# Exécuter les 8 tests unitaires autonomes du plugin
python3 infrastructure/nagios/test_check.py

# Vérifier l'état courant avant démonstration d'incident
infrastructure/nagios/incident.sh --preflight

# Exercice encadré de passage temporaire à 0 réplica avec minuteur systemd de secours
infrastructure/nagios/incident.sh --incident
```
