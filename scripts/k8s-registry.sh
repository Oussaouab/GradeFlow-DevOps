#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
[[ "$(docker context show)" == default && "$(kubectl config current-context)" == minikube ]]
[[ "$(docker context inspect default --format '{{.Endpoints.docker.Host}}')" == unix:///var/run/docker.sock ]]
kubectl --context minikube wait --for=condition=Ready node/minikube --timeout=30s
registry=172.17.0.1:5443
dir="infrastructure/registry/secrets"
account=gradeflow-university
target="/etc/containerd/certs.d/$registry"
docker exec minikube containerd config dump | grep -F "config_path = '/etc/containerd/certs.d'" >/dev/null
openssl verify -verify_ip 172.17.0.1 -CAfile "$dir/ca.crt" "$dir/server.crt"
# Ne jamais remplacer une configuration déjà utilisée pour cette adresse.
docker exec minikube mkdir -p "$target"
install_registry_file() {
  docker exec -i minikube sh -ec '
    if test -e "$1"; then cmp - "$1"
    else install -m 0644 /dev/stdin "$1"; fi
  ' sh "$target/$1"
}
install_registry_file ca.crt < "$dir/ca.crt"
install_registry_file hosts.toml <<TOML
server = "https://$registry"
[host."https://$registry"]
  capabilities = ["pull", "resolve"]
  ca = "$target/ca.crt"
TOML
code=$(docker exec minikube curl --connect-timeout 5 --cacert "$target/ca.crt" -sS -o /dev/null -w '%{http_code}' "https://$registry/v2/")
[[ "$code" == 401 ]]
echo "TLS vérifié depuis le nœud, accès anonyme refusé ($code)."
kubectl --context minikube apply -f infrastructure/kubernetes/overlays/university/namespace.yaml
# Un compte distinct du compte de publication. Conserver le fichier monté en place.
if ! grep -q "^$account:" "$dir/htpasswd"; then
  if [[ ! -e "$dir/university-password" ]]; then
    openssl rand -hex 32 > "$dir/university-password"
  fi
  htpasswd -niB -C 12 "$account" < "$dir/university-password" >> "$dir/htpasswd"
fi
# Les identifiants transitent uniquement par des tubes et le Secret Kubernetes.
python3 - "$dir" "$registry" "$account" <<'PY' |
import base64, json, pathlib, ssl, sys, urllib.request
directory, host, user = sys.argv[1:]
secrets = pathlib.Path(directory)
password = (secrets / "university-password").read_text().strip()
auth = base64.b64encode((user + ":" + password).encode()).decode()
request = urllib.request.Request("https://" + host + "/v2/", headers={"Authorization": "Basic " + auth})
with urllib.request.urlopen(request, context=ssl.create_default_context(cafile=secrets / "ca.crt"), timeout=10) as response:
    if response.status != 200:
        sys.exit("Authentification refusée")
json.dump({"auths": {host: {"auth": auth}}}, sys.stdout)
PY
kubectl --context minikube -n gradeflow-university create secret generic gradeflow-registry \
  --type=kubernetes.io/dockerconfigjson --from-file=.dockerconfigjson=/dev/stdin --dry-run=client -o json |
kubectl --context minikube -n gradeflow-university apply --server-side --field-manager=gradeflow-registry -f -
