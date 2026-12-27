#!/usr/bin/env bash
set -euo pipefail
umask 077
ci=infrastructure/jenkins
out="$PWD/$REPORTS"
tmp="$PWD/.tmp/jenkins-$BUILD_NUMBER"
trivy=aquasec/trivy@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
[[ "$MODE" == university && "$NAMESPACE" == gradeflow-university ]]
[[ "$REGISTRY" == 172.17.0.1:5443 && "$VERSION" == "$("$ci/version.sh")" ]]
[[ "$GRADEFLOW_IMAGE" == "gradeflow:$VERSION" ]]
[[ "$(docker context show)" == default && "$(docker context inspect default --format '{{.Endpoints.docker.Host}}')" == unix:///var/run/docker.sock ]]
case "$1" in
  checkout)
    [[ "$(git rev-parse HEAD)" == "$GIT_COMMIT" ]]
    [[ "$GIT_BRANCH" == origin/demo/faulty ]]
    if [[ "${NEGATIVE_TEST:-false}" == true && "$GIT_BRANCH" != origin/feature/jenkins-cicd ]]; then
      echo "Le contrôle négatif est réservé à la branche isolée." >&2
      exit 1
    fi
    mkdir -p "$out" "$tmp"
    {
      printf 'commit=%s\nbranch=%s\nbuild=%s\nimage=%s\n' "$GIT_COMMIT" "$GIT_BRANCH" "$BUILD_NUMBER" "$GRADEFLOW_IMAGE"
      git --version
      node -v
      npm -v
      docker version --format '{{.Client.Version}} / {{.Server.Version}}'
      docker buildx version
      docker run --network none --rm --name "gradeflow-trivy-version-$BUILD_NUMBER" "$trivy" --version
      kubectl version --client
    } | tee "$out/agent.txt"
    [[ "$(node -p process.versions.node)" == "$(cat .node-version)" ]]
    [[ "$(npm -v)" == 11.21.3 ]]
    ;;
  install)
    for app in frontend backend; do
      (cd "$app" && npm ci --prefer-offline)
    done
    ;;
  quality)
    for app in frontend backend; do
      (cd "$app" && npm run typecheck && npm run lint)
    done
    ;;
  test)
    result=0
    (cd backend && node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand \
      --json --outputFile="$tmp/jest.json") || result=$?
    python3 "$ci/jest-report.py" "$tmp/jest.json" "$out/backend.xml"
    [[ "$result" == 0 ]]
    if [[ "${NEGATIVE_TEST:-false}" == true ]]; then
      [[ "$GIT_BRANCH" == origin/feature/jenkins-cicd ]]
      probe=$(mktemp --suffix=.test.ts frontend/src/gradeflow-negative-XXXXXXXX)
      trap 'unlink "$probe"' EXIT
      echo "import { expect, test } from 'vitest'; test('Contrôle négatif isolé CI', () => expect(1).toBe(2))" >"$probe"
    fi
    (cd frontend && npm test -- --reporter=default --reporter=junit --outputFile.junit="$out/frontend.xml")
    [[ "${NEGATIVE_TEST:-false}" == false ]]
    ;;
  build)
    (cd frontend && npm run build)
    (cd backend && npm run build && npm run test:runtime)
    test -s frontend/dist/index.html && test -s backend/dist/main.js
    ;;
  image)
    if docker image inspect "$GRADEFLOW_IMAGE" >/dev/null 2>&1; then
      echo "Tag local déjà présent, arrêt." >&2
      exit 1
    fi
    docker buildx build --builder default --load --platform linux/amd64 \
      --build-arg VERSION="$VERSION" --build-arg REVISION="$GIT_COMMIT" \
      --build-arg SOURCE_DATE_EPOCH="$(git log -1 --format=%ct)" -t "$GRADEFLOW_IMAGE" .
    docker image inspect "$GRADEFLOW_IMAGE" --format '{{.Id}}' > "$tmp/id"
    docker image inspect "$GRADEFLOW_IMAGE" --format '{{.Os}}/{{.Architecture}} {{.Size}} {{.Config.User}} {{json .Config.Labels}}' | tee "$out/image.txt"
    docker image save -o "$tmp/image.tar" "$GRADEFLOW_IMAGE"
    ;;
  scan)
    docker run --rm --name "gradeflow-ci-trivy-$BUILD_NUMBER" --user "$(id -u):$(id -g)" \
      --cap-drop ALL --security-opt no-new-privileges -v "$HOME/cache/trivy:/cache" \
      -v "$tmp/image.tar:/input.tar:ro" "$trivy" image --cache-dir /cache --input /input.tar \
      --scanners vuln,secret --timeout 25m --no-progress --format json >"$tmp/trivy.json"
    python3 - "$tmp/trivy.json" "$out/trivy.json" <<'PY'
import json, sys
with open(sys.argv[1]) as f:
    report = json.load(f)
for result in report["Results"]:
    for finding in result.get("Secrets", []):
        finding.clear()
        finding["redacted"] = True
with open(sys.argv[2], "w") as f:
    json.dump(report, f)
PY
    python3 scripts/check-trivy.py "$tmp/trivy.json" "$GRADEFLOW_IMAGE" | tee "$out/security.txt"
    ;;
  publish)
    python3 "$ci/publish.py" "$tmp" "$out"
    ;;
  validate|deploy|verify)
    if [[ "$1" == deploy ]]; then
      # Autorisation éphémère limitée à ce commit et au digest stable observé.
      read -r commit expected expiry < "$HOME/demo-window"
      [[ "$commit" == "$GIT_COMMIT" && $(date +%s) -lt "$expiry" ]]
      actual=$(kubectl -n gradeflow-university get deployment gradeflow -o jsonpath='{.spec.template.spec.containers[0].image}')
      [[ "$actual" == "$expected" ]]
    fi
    python3 "$ci/delivery.py" "$1" "$tmp" "$out"
    if [[ "$1" == verify ]]; then
      node scripts/rollout/verify-demo.mjs | tee "$out/demo.json"
    fi
    ;;
  summary)
    cat "$out/agent.txt" "$out/security.txt" "$out/digest.txt" "$out/deployment.json"
    ;;
  *) exit 2 ;;
esac
