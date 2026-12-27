#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(docker context show)" == default && "$(kubectl config current-context)" == minikube ]]
ns=gradeflow-university
overlay=infrastructure/kubernetes/overlays/university
digest=${GRADEFLOW_DIGEST:-sha256:6b5bb66aff82711d4ffe67847119934000a36e024bcae833178723b0ec169883}
image=${GRADEFLOW_IMAGE:-gradeflow:v2.0.0}
[[ "$(docker image inspect "$image" --format '{{.Id}}')" == "$digest" ]]
manifest=$(mktemp)
trap 'unlink "$manifest"' EXIT
kubectl kustomize "$overlay" >"$manifest"
# Le JSON contrôlé provient du rendu exact qui sera soumis à l’API.
python3 - "$manifest" "$ns" "$digest" <<'PY' |
import sys, yaml
path, ns, digest = sys.argv[1:]
with open(path) as source:
    docs = list(yaml.safe_load_all(source))
if sorted(d["kind"] for d in docs) != ["ConfigMap","ConfigMap","Deployment","Namespace","Service"]:
    sys.exit("Ressources inattendues")
for obj in docs:
    meta = obj["metadata"]
    if (meta["name"] if obj["kind"] == "Namespace" else meta["namespace"]) != ns:
        sys.exit("Namespace inattendu")
pod = next(d for d in docs if d["kind"] == "Deployment")["spec"]["template"]["spec"]
if pod["containers"][0]["image"] != "172.17.0.1:5443/gradeflow@" + digest:
    sys.exit("Image différente de la candidate validée")
name = pod["volumes"][0]["configMap"]["name"]
config = next(d for d in docs if d["kind"] == "ConfigMap" and d["metadata"]["name"] == name)
sys.stdout.write(config["data"]["grading-scale.json"])
PY
docker run --rm --name gradeflow-validate-scale --pull never --network none --read-only \
  --cap-drop ALL --security-opt no-new-privileges -i "$image" node --input-type=module -e '
    import { readFileSync } from "node:fs"
    import { validateScale } from "./dist/modules/grading-scale/scale.js"
    try {
      const scale = validateScale(JSON.parse(readFileSync(0, "utf8")))
      console.log("Barème valide", scale.version)
    } catch (error) {
      console.error(error.message)
      process.exit(1)
    }'
kube() { kubectl --context minikube --namespace "$ns" "$@"; }
kube get secret gradeflow-registry -o name
kube apply --validate=strict --dry-run=server -f "$manifest"
case "${1:-}" in
  --check) exit 0 ;;
  "") ;;
  *) echo "Usage: $0 [--check]" >&2; exit 2 ;;
esac
kube apply --validate=strict -f "$manifest"
kube rollout status deployment/gradeflow --timeout=210s
kube get deployment,service,pods -o wide
