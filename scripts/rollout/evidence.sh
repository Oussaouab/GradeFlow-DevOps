#!/usr/bin/env bash
set -euo pipefail
[[ $(kubectl config current-context) == minikube ]]
echo "GradeFlow   /   minikube   /   gradeflow-university     $(date -u +%FT%T.%3NZ)"
k(){ kubectl --context minikube -n gradeflow-university "$@"; }
echo
echo '$ kubectl -n gradeflow-university get deployment,service,pod,endpointslice'
k get deployment,service,pod,endpointslice
echo
echo '$ kubectl -n gradeflow-university get pods -o custom-columns=...'
k get pods -o custom-columns='POD:.metadata.name,READY:.status.containerStatuses[0].ready,IMAGE:.status.containerStatuses[0].imageID'
echo
echo '$ kubectl -n gradeflow-university rollout history deployment/gradeflow'
k rollout history deployment/gradeflow
for route in /api/v1/version /health/live /health/ready / /api/v1/calculator/calculate; do
    args=()
    if [[ "$route" == */calculate ]]; then
        args=(-H 'Content-Type: application/json' -d '{"items":[{"grade":"10.00","coefficient":"1.00"},{"grade":"16.00","coefficient":"2.00"}]}')
    fi
    curl -sS --max-time 5 "${args[@]}" -o /dev/null -w "$route    HTTP %{http_code}   %{time_total} s\n" "http://127.0.0.1:30050$route"
done
curl -fsS http://127.0.0.1:30050/api/v1/version
echo
