#!/usr/bin/env bash
# Transfert OCI sur TLS avec confiance limitée aux clients temporaires.
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077
[[ "$(docker context show)" == default && "$(docker context inspect default --format '{{.Endpoints.docker.Host}}')" == unix:///var/run/docker.sock ]]
registry=172.17.0.1:5443
repo=$registry/gradeflow
secrets="$PWD/infrastructure/registry/secrets"
tool=regclient/regctl:alpine@sha256:9e642a78893563b4c1d067b7bd2b633a49159811558028ac96218519eb211a24
case "${1:-}" in
  publish)
    [[ "$GRADEFLOW_IMAGE" =~ ^gradeflow:(v[0-9]+\.[0-9]+\.[0-9]+(-demo-faulty)?|ci-[a-f0-9]{12}-b[0-9]+|build-[a-f0-9]{12})$ ]]
    tag=${GRADEFLOW_IMAGE#*:}
    id=$(docker image inspect "$GRADEFLOW_IMAGE" --format '{{.Id}}')
    # Vérifier le rapport Trivy de cette image avant tout transfert.
    python3 scripts/check-trivy.py "reports/local/docker/trivy-${id#sha256:}.json" "$GRADEFLOW_IMAGE"
    ;;
  pull)
    id=${2:?Digest requis}
    [[ "$id" =~ ^sha256:[0-9a-f]{64}$ ]]
    ;;
  *) echo "Usage: $0 publish | pull sha256:..." >&2; exit 2 ;;
esac
login=$(mktemp -d "/run/user/$(id -u)/gradeflow-login.XXXXXXXX")
cleanup() {
  docker --config "$login" logout "$registry" >/dev/null
  if [[ -f "$login/config.json" ]]; then unlink "$login/config.json"; fi
  rmdir "$login"
}
trap cleanup EXIT
# Authentification côté CLI sans ajouter de CA globale au moteur Docker.
SSL_CERT_FILE="$secrets/ca.crt" DOCKER_HOST="unix://$login/local.sock" \
  docker --config "$login" login --username gradeflow-publisher --password-stdin "$registry" <"$secrets/password"
mkdir -p .tmp/docker
store=$(mktemp -d "$PWD/.tmp/docker/oci.XXXXXXXX")
regctl() {
  docker run --rm --name "gradeflow-regctl-$$" --user 1000:1000 --security-opt no-new-privileges --cap-drop ALL \
    -v "$login:/config:ro" -v "$secrets/ca.crt:/ca.crt:ro" -v "$store:/work" \
    -e DOCKER_CONFIG=/config -e SSL_CERT_FILE=/ca.crt "$tool" regctl "$@"
}
if [[ "$1" == publish ]]; then
  # Un échec de lecture ne doit jamais autoriser le remplacement d'un tag existant.
  existing=$(regctl repo ls "$registry")
  if grep -Fxq gradeflow <<< "$existing"; then
    tags=$(regctl tag ls "$repo")
    if grep -Fxq "$tag" <<< "$tags"; then
      echo "Tag déjà présent, publication refusée." >&2
      exit 1
    fi
  fi
  docker image save "$GRADEFLOW_IMAGE" | tar -C "$store" -xf -
  test "$(regctl image digest "ocidir:///work:$tag")" = "$id"
  regctl image copy "ocidir:///work:$tag" "$repo:$tag"
  test "$(regctl image digest "$repo:$tag")" = "$id"
  regctl tag ls "$repo"
else
  # Nouveau répertoire vide pour une lecture réelle des couches et du manifeste.
  regctl image copy "$repo@$id" "ocidir:///work:download"
  test "$(regctl image digest ocidir:///work:download)" = "$id"
  target="gradeflow-verified:${id:7:12}"
  regctl image export ocidir:///work:download --name "$target" | docker image load
  test "$(docker image inspect "$target" --format '{{.Id}}')" = "$id"
  echo "$target"
fi
echo "$repo@$id"
