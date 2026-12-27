#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${GRADEFLOW_IMAGE:?Référence locale obligatoire}"
[[ "$(docker context show)" == default && "$(docker context inspect default --format '{{.Endpoints.docker.Host}}')" == unix:///var/run/docker.sock ]]
mkdir -p reports/local/docker
out=$(mktemp -d "$PWD/reports/local/docker/scale-XXXXXXXX")
echo "$out"
export GRADEFLOW_PORT=${CHECK_PORT:-13004} GRADEFLOW_SWAGGER=true
export GRADEFLOW_SCALE="$out/scale.json"
initial=backend/config/grading-scale.json
cp "$initial" "$GRADEFLOW_SCALE"
# Projet Compose temporaire isolé pour la vérification du barème dynamique.
project="gradeflow-${out##*/}"
project=${project,,}
compose() { docker compose -p "$project" "$@"; }
[[ -z "$(compose ps -aq)" ]]
trap 'compose down' EXIT
compose up -d --wait --pull never --wait-timeout 30
cid=$(compose ps -q gradeflow)
image=$(docker image inspect "$GRADEFLOW_IMAGE" --format '{{.Id}}')
record() {
  test "$(docker inspect "$cid" --format '{{.Image}}')" = "$image"
  docker inspect "$cid" --format '{{.Id}} {{.Image}} {{.State.Status}} {{.State.ExitCode}} {{.State.StartedAt}}' | tee -a "$out/states.txt"
}
check() {
  for attempt in {1..30}; do
    if curl -fs "http://127.0.0.1:$GRADEFLOW_PORT/health/ready" >/dev/null; then break; fi
    sleep 0.5
  done
  record
  node scripts/check-container.mjs "$2" > "$out/$1.json"
  grep -E '"weightedAverage"|"mention"|"gradingScaleVersion"' "$out/$1.json"
}
check initial Bien
compose stop
record
# Écriture en place pour conserver le fichier monté, jamais le fichier source.
cat backend/test/fixtures/alternative.json > "$GRADEFLOW_SCALE"
compose start
check alternative 'À consolider'
compose stop
printf '%s\n' '{"version":"invalide","passingThreshold":21,"mentions":[]}' > "$GRADEFLOW_SCALE"
docker start "$cid" >/dev/null
test "$(timeout 20 docker wait "$cid")" = 1
record
docker logs "$cid" > "$out/startup.log" 2>&1
grep 'Barème invalide' "$out/startup.log"
cat "$initial" > "$GRADEFLOW_SCALE"
compose start
check restored Bien
cmp "$out/initial.json" "$out/restored.json"
cmp "$initial" "$GRADEFLOW_SCALE"
