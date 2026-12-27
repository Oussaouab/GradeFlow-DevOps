#!/usr/bin/env bash
set -euo pipefail
[[ "$(kubectl config current-context)" == minikube ]]
ip=$(minikube -p minikube ip)
port=$(kubectl --context minikube -n gradeflow-university get service gradeflow -o jsonpath='{.spec.ports[0].nodePort}')
[[ "$port" == 30050 ]]
curl -fsS --max-time 5 "http://$ip:$port/health/ready" >/dev/null
unit=gradeflow-nodeport
if ! systemctl --user is-active --quiet "$unit.socket"; then
  systemd-run --user --unit="$unit" --socket-property="ListenStream=127.0.0.1:$port" \
    /usr/lib/systemd/systemd-socket-proxyd "$ip:$port"
fi
curl -fsS --retry 3 --retry-connrefused --max-time 5 "http://127.0.0.1:$port/health/ready"
printf '\nWindows et WSL http://localhost:%s/\nNodePort WSL http://%s:%s/\n' "$port" "$ip" "$port"
