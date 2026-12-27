"""Échantillons directs du NodePort et de l'état Kubernetes jusqu'au fichier stop."""
import csv
import datetime
import hashlib
import http.client
import json
import pathlib
import re
import subprocess
import sys
import threading
import time

root = pathlib.Path(sys.argv[1])
root.mkdir(parents=True, exist_ok=True)
stop = root / "stop"
deadline = time.monotonic() + 1800
ref = json.dumps({"items": [{"grade": "10.00", "coefficient": "1.00"},
                            {"grade": "16.00", "coefficient": "2.00"}]})
version_path = "/api/v1/version"
calc_path = "/api/v1/calculator/calculate"


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="milliseconds")


def active():
    return not stop.exists() and time.monotonic() < deadline


def watch():
    with (root / "pods.jsonl").open("x", buffering=1) as log:
        while active():
            row = {"utc": now()}
            try:
                items = json.loads(subprocess.check_output([
                    "kubectl", "--context", "minikube", "--request-timeout=4s", "-n",
                    "gradeflow-university", "get", "deployment,pods",
                    "-o", "json"]))["items"]
                row["pods"] = {}
                for obj in items:
                    meta, status = obj["metadata"], obj["status"]
                    if obj["kind"] == "Deployment":
                        row["revision"] = meta["annotations"]["deployment.kubernetes.io/revision"]
                        row["available"] = status.get("availableReplicas", 0)
                        row["strategy"] = obj["spec"]["strategy"]
                    else:
                        row["pods"][meta["name"]] = {
                            "image": obj["spec"]["containers"][0]["image"],
                            "terminating": bool(meta.get("deletionTimestamp")),
                            "ready": any(c["type"] == "Ready" and c["status"] == "True"
                                         for c in status.get("conditions", []))}
            except (KeyError, ValueError, subprocess.CalledProcessError) as error:
                row["error"] = type(error).__name__
            print(json.dumps(row), file=log)
            time.sleep(0.8)


def sample(path, cycle):
    row = {"utc": now(), "cycle": cycle, "path": path, "http": 0, "error": ""}
    conn = http.client.HTTPConnection("127.0.0.1", 30050, timeout=4)
    start = time.monotonic()
    try:
        if path == calc_path:
            conn.request("POST", path, ref, {"Content-Type": "application/json"})
        else:
            conn.request("GET", path)
        response = conn.getresponse()
        row["http"] = response.status
        body = response.read()
        header = response.getheader("X-GradeFlow-Version")
        if response.status != 200:
            row["error"] = "http"
            return row
        # V1 n'émet pas l'en-tête. Seul /version permet alors une identification explicite.
        row["header"] = header or ""
        if path == version_path:
            data = json.loads(body)
            row.update(version=data["version"], commit=data["commit"])
            if data["version"] not in ("v1.0.0", "v2.0.0") or (header or "v1.0.0") != data["version"]:
                row["error"] = "version"
        elif path == calc_path:
            result = json.loads(body)
            row.update(average=result["weightedAverage"], mention=result["mention"])
            if (row["average"], row["mention"], result["gradingScaleVersion"]) != ("14.00", "Bien", "1.0"):
                row["error"] = "calculation"
        else:
            sha = hashlib.sha256(body).hexdigest()
            row["sha256"] = sha
            if path == "/":
                refs = re.findall(r'(?:src|href)="(/[^"]+\.(?:js|css))"', body.decode())
                if not all(any(r.endswith(ext) for r in refs) for ext in (".js", ".css")):
                    row["error"] = "assets"
                for asset in refs:
                    if asset not in paths:
                        paths.append(asset)
            if not body or hashes.setdefault(path, sha) != sha:
                row["error"] = "content"
    except (http.client.HTTPException, OSError) as exc:
        row["error"] = "network-" + type(exc).__name__
    except (KeyError, TypeError, ValueError):
        row["error"] = "content"
    finally:
        row["ms"] = round(1000 * (time.monotonic() - start), 3)
        conn.close()
    return row


paths = [version_path, calc_path, "/"]
hashes = {}
if stop.exists():
    sys.exit("Choisir un nouveau dossier de mesures")
thread = threading.Thread(target=watch)
with (root / "http.csv").open("x", buffering=1) as log:
    fields = "utc cycle path http ms version commit header average mention sha256 error".split()
    writer = csv.DictWriter(log, fields)
    writer.writeheader()
    thread.start()
    cycle = 0
    while active():
        cycle += 1
        start = time.monotonic()
        for path in paths:
            writer.writerow(sample(path, cycle))
        time.sleep(max(0, 0.6 - (time.monotonic() - start)))
thread.join()
