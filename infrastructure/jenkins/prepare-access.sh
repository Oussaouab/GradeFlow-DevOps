#!/usr/bin/env bash
# Poste d’administration uniquement. Aucun identifiant administrateur transmis au job.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
[[ "$(kubectl config current-context)" == minikube && "$(docker context show)" == default ]]
mkdir -p secrets
kubectl --context minikube apply -f rbac.yaml
ns=gradeflow-university
kubectl --context minikube -n "$ns" apply -f - <<'TOKEN'
apiVersion: v1
kind: Secret
metadata:
  name: gradeflow-jenkins-token
  annotations:
    kubernetes.io/service-account.name: gradeflow-jenkins
type: kubernetes.io/service-account-token
TOKEN
python3 - <<'PY'
import base64, json, pathlib, subprocess, time
ns="gradeflow-university"
def kubectl(*args):
    return subprocess.check_output(["kubectl","--context","minikube",*args], text=True)
cluster=json.loads(kubectl("config","view","--minify","-o","json"))["clusters"][0]["cluster"]
for _ in range(20):
    data=json.loads(kubectl("-n",ns,"get","secret","gradeflow-jenkins-token","-o","json")).get("data",{})
    if data.get("token") and data.get("ca.crt"):
        break
    time.sleep(1)
else:
    raise SystemExit("Token indisponible")
cfg={"apiVersion":"v1","kind":"Config","current-context":"gradeflow",
     "contexts":[{"name":"gradeflow","context":{"cluster":"minikube","namespace":ns,"user":"delivery"}}],
     "clusters":[{"name":"minikube","cluster":{"server":cluster["server"],"certificate-authority-data":data["ca.crt"]}}],
     "users":[{"name":"delivery","user":{"token":base64.b64decode(data["token"]).decode()}}]}
pathlib.Path("secrets/kubeconfig").write_text(json.dumps(cfg))
PY
export KUBECONFIG="$PWD/secrets/kubeconfig"
kubectl -n "$ns" get deployment gradeflow
for entry in 'get secrets' 'list secrets' 'delete pods' 'create deployments' 'patch deployments/other'; do
  read -r verb resource <<< "$entry"
  [[ "$(kubectl auth can-i -n "$ns" "$verb" "$resource")" == no ]]
done
[[ "$(kubectl auth can-i list pods -n default)" == no ]]
account=gradeflow-jenkins
file=../registry/secrets/htpasswd
if ! grep -q "^$account:" "$file"; then
  [[ -e secrets/registry-password ]] || openssl rand -hex 32 >secrets/registry-password
  htpasswd -niB -C 12 "$account" <secrets/registry-password >>"$file"
fi
test -s secrets/registry-password
