# Démarrage et reprise de l'environnement laboratoire

[Accueil](../../README.md) · [Script `lab-start.sh`](../../scripts/lab-start.sh) · [Kubernetes](kubernetes.md) · [Jenkins](jenkins.md) · [Nagios](nagios.md)

## Séquence automatisée (`scripts/lab-start.sh`)

Après un redémarrage de la machine hôte ou de WSL2, exécuter depuis la racine du dépôt :

```bash
scripts/lab-start.sh
```

Le script orchestre de manière idempotente les sept étapes suivantes sans recréer les volumes persistants ni écraser le digest déployé :

| Étape | Composant | Vérification effectuée |
| --- | --- | --- |
| `1/7` | **Docker Engine** | Contexte `default` actif sur `unix:///var/run/docker.sock`. |
| `2/7` | **Registre privé TLS** | Démarrage de `infrastructure/registry/compose.yaml` et vérification `HTTP 401` sous CA `GradeFlow Lab CA` sur `https://172.17.0.1:5443/v2/`. |
| `3/7` | **Minikube** | Reprise du profil `minikube` existant (`--keep-context`) et lecture de l'adresse IP du nœud. |
| `4/7` | **Kubernetes** | `kubectl rollout status deployment/gradeflow` dans `gradeflow-university` (`2/2` réplicas `Ready`). |
| `5/7` | **Relais NodePort** | Activation ou renouvellement de l'unité `systemd --user` `gradeflow-nodeport` sur `127.0.0.1:30050`. |
| `6/7` | **Jenkins CI/CD** | Démarrage de `gradeflow-jenkins` (`http://localhost:8080/login`) et de l'agent `gradeflow-agent`, contrôle de `MINIKUBE_IP`. |
| `7/7` | **Nagios Core** | Vérification d'`apache2` et `nagios4`, lecture de `/api/v1/version` et exécution directe des 5 contrôles `check_gradeflow.py`. |

## Diagnostic après arrêt brutal : `kube-proxy`

Si `kubectl -n gradeflow-university get pods` affiche `2/2 Running` mais que `http://192.168.49.2:30050/health/ready` expire après une coupure brutale, vérifier les journaux de `kube-proxy` puis redémarrer proprement le `DaemonSet` si nécessaire :

```bash
kubectl --context minikube -n kube-system logs -l k8s-app=kube-proxy --tail=30
kubectl --context minikube -n kube-system rollout restart daemonset/kube-proxy
kubectl --context minikube -n kube-system rollout status daemonset/kube-proxy --timeout=90s
scripts/k8s-access.sh
```
