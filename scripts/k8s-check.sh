#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(kubectl config current-context)" == minikube && "$(docker context show)" == default ]]
export GRADEFLOW_TEST_HOST=$(minikube -p minikube ip)
export GRADEFLOW_PORT=30050 GRADEFLOW_SWAGGER=true
export GRADEFLOW_SCALE=infrastructure/kubernetes/overlays/university/grading-scale.json
expected=${1:-Bien}
python3 - "$expected" <<'PY'
import json, os, re, subprocess, sys

def kube(*args):
    return json.loads(subprocess.check_output([
        "kubectl", "--context", "minikube", "-n", "gradeflow-university", "get", *args, "-o", "json"
    ]))

def require(ok, message):
    if not ok:
        sys.exit(message)

with open(os.environ["GRADEFLOW_SCALE"]) as src:
    scale = json.load(src)
deploy = kube("deployment", "gradeflow")
digest = deploy["spec"]["template"]["spec"]["containers"][0]["image"]
require(re.fullmatch(r"172\.17\.0\.1:5443/gradeflow@sha256:[0-9a-f]{64}", digest), "Image non épinglée")
if os.environ.get("GRADEFLOW_EXPECT_IMAGE"):
    require(digest == os.environ["GRADEFLOW_EXPECT_IMAGE"], "Digest inattendu")
status = deploy["status"]
require(status["observedGeneration"] == deploy["metadata"]["generation"] and
        all(status.get(field) == 2 for field in ("availableReplicas", "readyReplicas", "updatedReplicas")),
        "Déploiement non stabilisé")
svc = kube("service", "gradeflow")["spec"]
require(svc["type"] == "NodePort" and svc["ports"][0]["nodePort"] == 30050, "NodePort inattendu")
slices = kube("endpointslice", "-l", "kubernetes.io/service-name=gradeflow")["items"]
addresses = {ip for s in slices for e in s["endpoints"] if e["conditions"]["ready"] for ip in e["addresses"]}
pods = [p for p in kube("pod", "-l", "app.kubernetes.io/name=gradeflow")["items"]
        if not p["metadata"].get("deletionTimestamp")]
require(len(pods) == len(addresses) == 2 and addresses == {p["status"]["podIP"] for p in pods},
        "Les deux pods doivent être les destinations du Service")
for pod in pods:
    name, state = pod["metadata"]["name"], pod["status"]
    c = state["containerStatuses"][0]
    require(state["phase"] == "Running" and c["ready"] and c["started"] and c["imageID"] == digest, name)
    def api(path, body=None):
        cmd = ["docker", "exec", "-i", "minikube", "curl", "-fsS", "--max-time", "5"]
        if body:
            cmd.extend(["-H", "Content-Type: application/json", "--data-binary", "@-"])
        cmd.append("http://" + state["podIP"] + ":3000" + path)
        return json.loads(subprocess.check_output(cmd, input=json.dumps(body).encode() if body else None))
    health = [api("/health/" + key)["status"] for key in ("live", "ready")]
    require(health == ["alive", "ready"], "Sondes " + name)
    require(api("/api/v1/grading-scale") == scale, "Barème " + name)
    result = api("/api/v1/calculator/calculate", {"items": [
        {"grade": "10.00", "coefficient": "1.00"}, {"grade": "16.00", "coefficient": "2.00"}]})
    require(result["weightedAverage"] == "14.00" and result["mention"] == sys.argv[1]
            and result["gradingScaleVersion"] == scale["version"], "Calcul " + name)
    print(name, state["podIP"], "Ready", c["imageID"], health, "restarts", c["restartCount"])
    print(pod["spec"]["volumes"][0]["configMap"]["name"], json.dumps(result, ensure_ascii=False))
PY
node scripts/check-container.mjs "$expected"
