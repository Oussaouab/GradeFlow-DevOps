"""Livrer la configuration validée dans le namespace universitaire existant."""
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import time

action, work, reports = sys.argv[1:]
tmp, out = pathlib.Path(work), pathlib.Path(reports)
ns = "gradeflow-university"
image = (out / "digest.txt").read_text().strip()
if not re.fullmatch(r"172\.17\.0\.1:5443/gradeflow@sha256:[a-f0-9]{64}", image):
    sys.exit("Référence immuable requise")


def kube(*args, data=None):
    return subprocess.check_output(["kubectl", "--request-timeout=20s", "-n", ns, *args],
                                   text=True, input=data)


def require(condition, message):
    if not condition:
        sys.exit(message)


def get(resource, *args):
    return json.loads(kube("get", resource, *args, "-o", "json"))


def render():
    root = tmp / "kubernetes"
    shutil.copytree("infrastructure/kubernetes", root)
    overlay = root / "overlays/university"
    with (overlay / "kustomization.yaml").open("a") as config:
        config.write("\nimages:\n  - name: 172.17.0.1:5443/gradeflow\n    digest: " + image.split("@")[1] + "\n")
    raw = subprocess.check_output(["kubectl", "kustomize", overlay], text=True)
    content = kube("create", "--dry-run=client", "--validate=false", "-f", "-", "-o", "json", data=raw)
    docs = []
    while content.strip():
        content = content.lstrip()
        doc, end = json.JSONDecoder().raw_decode(content)
        content = content[end:]
        docs.append(doc)
    require(sorted(d["kind"] for d in docs) == ["ConfigMap", "ConfigMap", "Deployment", "Namespace", "Service"],
            "Objets inattendus")
    for doc in docs:
        meta = doc["metadata"]
        require((meta["name"] if doc["kind"] == "Namespace" else meta["namespace"]) == ns, "Namespace interdit")
    deploy = next(d for d in docs if d["kind"] == "Deployment")
    pod = deploy["spec"]["template"]["spec"]
    require(deploy["metadata"]["name"] == "gradeflow" and deploy["spec"]["replicas"] == 2, "Deployment inattendu")
    require(len(pod["containers"]) == 1 and pod["containers"][0]["image"] == image, "Digest non conforme")
    configs = {d["metadata"]["name"]: d["data"] for d in docs if d["kind"] == "ConfigMap"}
    public = configs[pod["containers"][0]["envFrom"][0]["configMapRef"]["name"]]
    require(public["APP_MODE"] == "university" and public["FRONTEND_ENABLED"] == "true", "Mode interdit")
    scale = configs[pod["volumes"][0]["configMap"]["name"]]["grading-scale.json"]
    subprocess.run(["docker", "run", "--rm", "--name", "gradeflow-ci-validate-" + os.environ["BUILD_NUMBER"],
                    "--pull", "never", "--read-only", "--network", "none", "--cap-drop", "ALL",
                    "--security-opt", "no-new-privileges", "-i", os.environ["GRADEFLOW_IMAGE"],
                    "node", "--input-type=module", "-e",
                    'import {validateScale} from "./dist/modules/grading-scale/scale.js";'
                    'import {readFileSync} from "node:fs";'
                    'console.log("Barème",validateScale(JSON.parse(readFileSync(0,"utf8"))).version)'],
                   input=scale, text=True, check=True)
    require(json.loads(scale) == json.loads(pathlib.Path("backend/config/grading-scale.json").read_text()),
            "La livraison standard doit conserver le barème initial")
    service = next(d for d in docs if d["kind"] == "Service")
    live = get("service", "gradeflow")["spec"]
    require(service["metadata"]["name"] == "gradeflow" and live["type"] == service["spec"]["type"] == "NodePort"
            and live["selector"] == service["spec"]["selector"] and
            live["ports"][0]["nodePort"] == service["spec"]["ports"][0]["nodePort"] == 30050,
            "Service universitaire incompatible")
    (tmp / "delivery.json").write_text(json.dumps([d for d in docs if d["kind"] in ("Deployment", "ConfigMap")]))
    (out / "configuration.json").write_text(json.dumps({"namespace": ns, "configs": list(configs), "image": image}))


def apply(dry_run):
    objects = json.loads((tmp / "delivery.json").read_text())
    for obj in sorted(objects, key=lambda item: item["kind"]):
        method = "apply"
        if obj["kind"] == "ConfigMap":
            name = obj["metadata"]["name"]
            require(name.startswith(("gradeflow-public-", "gradeflow-scale-")), "ConfigMap inattendue")
            current = kube("get", "configmap", name, "--ignore-not-found", "-o", "json")
            if current:
                require(json.loads(current)["data"] == obj["data"], "Collision de ConfigMap")
                print(name, "conservée")
                continue
            method = "create"
        print(kube(method, "--dry-run=" + ("server" if dry_run else "none"),
                   "--validate=strict", "-f", "-", data=json.dumps(obj)).strip())


def verify():
    until = time.monotonic() + 205
    while time.monotonic() < until:
        dep = get("deployment", "gradeflow")
        s = dep["status"]
        require(dep["spec"]["template"]["spec"]["containers"][0]["image"] == image, "Image remplacée")
        if (s["observedGeneration"] == dep["metadata"]["generation"] and
                all(s.get(field) == 2 for field in ("replicas", "availableReplicas", "readyReplicas", "updatedReplicas"))):
            break
        time.sleep(3)
    else:
        sys.exit("Délai de déploiement dépassé")
    pods = get("pods", "-l", "app.kubernetes.io/name=gradeflow")["items"]
    active = {}
    for pod in pods:
        if pod["metadata"].get("deletionTimestamp"):
            continue
        status = pod["status"]
        container = status["containerStatuses"][0]
        require(container["imageID"] == image and container["ready"] and container["started"]
                and status["phase"] == "Running", "Réplique non conforme")
        active[status["podIP"]] = {"pod": pod["metadata"]["name"], "imageID": container["imageID"],
                                   "ready": True, "restarts": container["restartCount"]}
    slices = get("endpointslices", "-l", "kubernetes.io/service-name=gradeflow")["items"]
    addresses = {ip for item in slices for e in item["endpoints"] if e["conditions"]["ready"] for ip in e["addresses"]}
    require(len(active) == 2 and set(active) == addresses, "Destinations du Service non conformes")
    (out / "deployment.json").write_text(json.dumps({"namespace": ns, "revision": int(dep["metadata"]["annotations"]["deployment.kubernetes.io/revision"]),
                                                     "available": s["availableReplicas"], "pods": active}, indent=2))


if action == "validate":
    render()
    apply(True)
elif action == "deploy":
    apply(False)
elif action == "verify":
    verify()
else:
    sys.exit("Action inconnue")
