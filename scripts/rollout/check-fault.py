"""Confirmer les sondes, les routes et la version sur chacun des deux pods."""
import json
import subprocess

if subprocess.check_output(["kubectl", "config", "current-context"], text=True).strip() != "minikube":
    raise SystemExit("Contexte minikube requis")
if subprocess.check_output(["docker", "context", "show"], text=True).strip() != "default":
    raise SystemExit("Contexte Docker default requis")


def run(*cmd):
    return subprocess.check_output(cmd, text=True)


pods = json.loads(run("kubectl", "-n", "gradeflow-university", "get", "pods", "-l", "app.kubernetes.io/name=gradeflow", "-o", "json"))["items"]
active = [p for p in pods if not p["metadata"].get("deletionTimestamp")]
assert len(active) == 2
for p in active:
    assert p["status"]["containerStatuses"][0]["ready"]
    print(p["metadata"]["name"], p["status"]["containerStatuses"][0]["imageID"], "Ready")
    ip = p["status"]["podIP"]
    for path, code in [("/health/live", "200"), ("/health/ready", "200"), ("/api/v1/version", "200"), ("/", "503"), ("/api/v1/calculator/calculate", "503")]:
        cmd = ["docker", "exec", "minikube", "curl", "--max-time", "5", "-sS", "-w", "\n%{http_code}"]
        if path.endswith("/calculate"):
            cmd += ["-H", "Content-Type: application/json", "-d", '{"items":[{"grade":"10.00","coefficient":"1.00"},{"grade":"16.00","coefficient":"2.00"}]}']
        body, result = run(*cmd, "http://" + ip + ":3000" + path).rsplit("\n", 1)
        print(path, result, body[:160])
        assert result == code
        if path.endswith("/version"):
            assert json.loads(body)["version"] == "v2.0.1-demo-faulty"
