#!/usr/bin/env python3
"""Mesurer le calcul public durant un déploiement ou le remplacement d'un pod."""
import argparse
import json
import pathlib
import subprocess
import time
import urllib.request

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("action", choices=["deploy", "replace-one"])
args = parser.parse_args()
root = pathlib.Path(__file__).resolve().parents[1]
kube = ["kubectl", "--context", "minikube", "-n", "gradeflow-university"]


def get(resource, *options):
    return json.loads(subprocess.check_output([*kube, "get", resource, *options, "-o", "json"]))


def ready_pods():
    pods = get("pod", "-l", "app.kubernetes.io/name=gradeflow")["items"]
    return sorted(p["metadata"]["name"] for p in pods if not p["metadata"].get("deletionTimestamp")
                  and p["status"].get("containerStatuses", [{}])[0].get("ready"))


if subprocess.check_output(["kubectl", "config", "current-context"], text=True).strip() != "minikube":
    raise SystemExit("Contexte inattendu")
host = subprocess.check_output(["minikube", "-p", "minikube", "ip"], text=True).strip()
url = f"http://{host}:30050/api/v1/calculator/calculate"
body = json.dumps({"items": [{"grade": "10.00", "coefficient": "1.00"},
                             {"grade": "16.00", "coefficient": "2.00"}]}).encode()
start = time.monotonic()


def sample():
    data = {"seconds": round(time.monotonic() - start, 2)}
    try:
        with urllib.request.urlopen(urllib.request.Request(url, body, {"Content-Type": "application/json"}),
                                    timeout=3) as response:
            result = json.load(response)
            data.update(http=response.status, average=result["weightedAverage"],
                        version=result["gradingScaleVersion"], mention=result["mention"])
    except (OSError, ValueError, KeyError) as exc:
        data["error"] = str(exc)
    data["available"] = get("deployment", "gradeflow")["status"].get("availableReplicas", 0)
    data["ready"] = ready_pods()
    print(json.dumps(data, ensure_ascii=False), flush=True)
    return data


first = sample()
if first.get("average") != "14.00" or first["available"] != 2 or len(first["ready"]) != 2:
    raise SystemExit("Les deux réplicas doivent être disponibles avant l’opération.")
if args.action == "deploy":
    command = [str(root / "scripts/k8s-deploy.sh")]
else:
    command = [*kube, "delete", "pod", first["ready"][0], "--wait=true", "--timeout=60s"]
failed = False
with subprocess.Popen(command, stdout=subprocess.DEVNULL, cwd=root) as process:
    while time.monotonic() - start < 240:
        point = sample()
        if point.get("average") != "14.00" or (args.action == "deploy" and point["available"] < 2):
            failed = True
        if process.poll() is not None:
            if process.returncode:
                raise SystemExit(process.returncode)
            if point["available"] == 2 and len(point["ready"]) == 2:
                if args.action == "deploy" or first["ready"][0] not in point["ready"]:
                    break
        time.sleep(0.45)
    else:
        raise SystemExit("Convergence non observée dans le délai prévu.")
if failed:
    raise SystemExit("Interruption du calcul ou disponibilité insuffisante pendant le déploiement.")
