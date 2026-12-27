#!/usr/bin/env bash
# Retour arrière contrôlé vers le digest immuable V2 enregistré avant l'exercice.
set -euo pipefail
export PATH="$HOME/.local/bin:/usr/local/bin:/usr/bin:/bin"
[[ $(kubectl config current-context) == minikube && $(docker context show) == default ]]
stable=${1:?Référence immuable V2 requise}
[[ $stable =~ ^172\.17\.0\.1:5443/gradeflow@sha256:[0-9a-f]{64}$ ]]
exec 9>"${XDG_RUNTIME_DIR:?}/gradeflow-rollback.lock"
flock -w 180 9
rm -f "$HOME/.local/share/gradeflow-jenkins/agent/demo-window"
live=$(kubectl -n gradeflow-university get deploy gradeflow -o jsonpath='{.spec.template.spec.containers[0].image}')
if [[ $live != "$stable" ]]; then
    candidate=$(docker image inspect gradeflow:v2.0.1-demo-faulty --format '{{.Id}}')
    [[ $live == "172.17.0.1:5443/gradeflow@$candidate" ]]
    # Le précédent ReplicaSet doit être précisément celui de V2.
    kubectl -n gradeflow-university get rs -l app.kubernetes.io/name=gradeflow -o json |
        python3 -c 'import json,sys
rs = sorted(json.load(sys.stdin)["items"], key=lambda r: int(r["metadata"]["annotations"]["deployment.kubernetes.io/revision"]))
if [r["spec"]["template"]["spec"]["containers"][0]["image"] for r in rs[-2:]] != sys.argv[1:]:
    sys.exit("Historique inattendu, aucune modification")' "$stable" "$live"
    date -u +%FT%T.%3NZ
    set -x
    kubectl -n gradeflow-university rollout history deployment/gradeflow
    kubectl -n gradeflow-university rollout undo deployment/gradeflow
    kubectl -n gradeflow-university rollout status deployment/gradeflow --timeout=210s
    kubectl -n gradeflow-university rollout history deployment/gradeflow
    set +x
else
    kubectl -n gradeflow-university rollout status deployment/gradeflow --timeout=210s
fi
date -u +%FT%T.%3NZ
[[ $(kubectl -n gradeflow-university get deploy gradeflow -o jsonpath='{.spec.template.spec.containers[0].image}') == "$stable" ]]
curl -fsS --max-time 5 http://127.0.0.1:30050/api/v1/version | python3 -c 'import json,sys
data=json.load(sys.stdin)
print(data)
if data["version"]!="v2.0.0": sys.exit(1)'
/usr/local/lib/gradeflow-nagios/check_gradeflow.py calcul
