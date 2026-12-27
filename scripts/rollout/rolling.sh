#!/usr/bin/env bash
# Démarrer lorsque V1 est active, avant la publication de V2 sur main. Données hors de Git.
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ $(kubectl config current-context) == minikube ]]
out=${1:-reports/local/rollout/rolling-$(date -u +%Y%m%dT%H%M%S)}
[[ ! -e $out ]]
mkdir -p "$out"
echo "Mesures dans $out"
python3 scripts/rollout/observe.py "$out" &
pid=$!
trap 'touch "$out/stop"; wait "$pid" || true' EXIT
sleep 2
grep -q ',v1.0.0,' "$out/http.csv"
echo 'Mesure active sur V1. La livraison V2 peut démarrer.'
for i in {1..1600}; do
    kill -0 "$pid"
    if grep -q ',v2.0.0,' "$out/http.csv"; then
        kubectl -n gradeflow-university rollout status deployment/gradeflow --timeout=210s
        sleep 15
        touch "$out/stop"
        wait "$pid"
        trap - EXIT
        python3 scripts/rollout/summary.py "$out" | tee "$out/summary.txt"
        exit 0
    fi
    sleep 1
done
exit 1
