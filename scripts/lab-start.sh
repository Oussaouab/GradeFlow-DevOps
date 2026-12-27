#!/usr/bin/env bash
# Reprise ordonnée et idempotente de l'environnement GradeFlow dans Lab-DevOps2.
set -euo pipefail

cd "$(dirname "$0")/.."
export PATH="$HOME/.local/opt/node-v$(cat .node-version)-linux-x64/bin:$PATH"

step() { printf '\n=== [%s/7] %s ===\n' "$1" "$2"; }

step 1 "Moteur Docker local"
[[ "$(docker context show)" == default ]] || { echo "Contexte Docker inattendu (attendu: default)." >&2; exit 1; }
[[ "$(docker context inspect default --format '{{.Endpoints.docker.Host}}')" == unix:///var/run/docker.sock ]]
docker info --format 'Moteur: {{.Name}} · {{.OperatingSystem}} · {{.Architecture}}'

step 2 "Registre Docker privé TLS (172.17.0.1:5443)"
docker compose -f infrastructure/registry/compose.yaml up -d --pull never
reg_code=$(curl -sS --max-time 5 --cacert infrastructure/registry/secrets/ca.crt -o /dev/null -w '%{http_code}' https://172.17.0.1:5443/v2/)
[[ "$reg_code" == 401 ]] || { echo "Registre HTTPS inattendu (HTTP $reg_code, attendu 401)." >&2; exit 1; }
echo "Registre HTTPS vérifié (HTTP 401 avant authentification)"

step 3 "Cluster Kubernetes Minikube"
if ! minikube -p minikube status >/dev/null 2>&1; then
  minikube start -p minikube --keep-context --delete-on-failure=false --auto-update-drivers=false
fi
[[ "$(kubectl config current-context)" == minikube ]] || { echo "Contexte kubectl inattendu." >&2; exit 1; }
minikube_ip=$(minikube -p minikube ip)
echo "Minikube IP: $minikube_ip"

step 4 "Déploiement Kubernetes (gradeflow-university)"
kubectl --context minikube -n gradeflow-university rollout status deployment/gradeflow --timeout=210s

step 5 "Relais NodePort local (127.0.0.1:30050)"
unit=gradeflow-nodeport
if systemctl --user is-active --quiet "$unit.service" 2>/dev/null; then
  exec_line=$(systemctl --user show "$unit.service" -p ExecStart --value)
  if [[ "$exec_line" != *"$minikube_ip:"* ]]; then
    echo "IP Minikube modifiée, renouvellement du relais $unit..."
    systemctl --user stop "$unit.socket" "$unit.service"
  fi
fi
scripts/k8s-access.sh

step 6 "Jenkins CI/CD (contrôleur gradeflow-jenkins et agent gradeflow-amd64)"
if [[ "$(docker inspect -f '{{.State.Running}}' gradeflow-jenkins)" != true ]]; then
  docker start gradeflow-jenkins >/dev/null
fi
curl -fsS --retry 30 --retry-all-errors --retry-delay 3 http://localhost:8080/login -o /dev/null
echo "Jenkins HTTP 200 sur http://localhost:8080/"
if [[ "$(docker inspect -f '{{.State.Running}}' gradeflow-agent)" != true ]]; then
  docker start gradeflow-agent >/dev/null
  sleep 5
fi
agent_ip=$(docker exec gradeflow-agent printenv MINIKUBE_IP || true)
echo "Agent gradeflow-amd64 actif (MINIKUBE_IP=$agent_ip)"
if [[ "$agent_ip" != "$minikube_ip" ]]; then
  echo "ATTENTION: MINIKUBE_IP de l'agent ($agent_ip) diffère de Minikube ($minikube_ip). Voir docs/deployment/lab-startup.md." >&2
fi

step 7 "Supervision Apache / Nagios Core et vérifications finales"
for svc in apache2 nagios4; do
  state=$(systemctl is-active "$svc" 2>/dev/null || true)
  printf '  %-10s %s\n' "$svc" "$state"
done
if ! systemctl is-active --quiet apache2 || ! systemctl is-active --quiet nagios4; then
  echo "Démarrez les services système manquants : sudo systemctl start apache2 nagios4" >&2
fi

active_img=$(kubectl --context minikube -n gradeflow-university get deploy gradeflow -o jsonpath='{.spec.template.spec.containers[0].image}')
echo "Image déployée  : $active_img"
printf 'Version active  : '; curl -fsS http://localhost:30050/api/v1/version; echo

plugin=/usr/local/lib/gradeflow-nagios/check_gradeflow.py
if [[ -x "$plugin" ]]; then
  for c in interface api calcul readiness latence; do
    printf '  %-10s ' "$c"; "$plugin" "$c"
  done
fi

echo
echo "Environnement GradeFlow opérationnel :"
echo "  Application : http://localhost:30050/"
echo "  Jenkins     : http://localhost:8080/job/GradeFlow/"
echo "  Nagios      : http://localhost/nagios4/"
