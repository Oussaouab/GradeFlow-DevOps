#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${GRADEFLOW_IMAGE:?Référence locale obligatoire}"
[[ "$(docker context show)" == default && "$(docker context inspect default --format '{{.Endpoints.docker.Host}}')" == unix:///var/run/docker.sock ]]
trivy=aquasec/trivy@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
mkdir -p .tmp/docker/trivy reports/local/docker
id=$(docker image inspect "$GRADEFLOW_IMAGE" --format '{{.Id}}')
report="reports/local/docker/trivy-${id#sha256:}.json"
archive=$(mktemp "$PWD/.tmp/docker/scan.XXXXXXXX")
trap 'unlink "$archive"' EXIT
docker image save "$GRADEFLOW_IMAGE" -o "$archive"
docker run --rm --user "$(id -u):$(id -g)" --cap-drop ALL --security-opt no-new-privileges \
  --name gradeflow-trivy -v "$PWD/.tmp/docker/trivy:/cache" -v "$archive:/input.tar:ro" \
  "$trivy" image --input /input.tar --cache-dir /cache --timeout 30m --no-progress \
  --scanners vuln,secret --format json > "$report"
echo "$id  $report"
python3 scripts/check-trivy.py "$report" "$GRADEFLOW_IMAGE"
