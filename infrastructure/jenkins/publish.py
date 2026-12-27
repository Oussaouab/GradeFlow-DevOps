"""Copier l’archive analysée et comparer le digest retourné par le registre TLS."""
import base64
import json
import os
import pathlib
import ssl
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request

tmp, out = map(pathlib.Path, sys.argv[1:])
host = os.environ["REGISTRY"]
tag = os.environ["VERSION"]
ca = os.environ["REGISTRY_CA"]
repo = host + "/gradeflow"
digest = (tmp / "id").read_text().strip()
tool = "regclient/regctl:alpine@sha256:9e642a78893563b4c1d067b7bd2b633a49159811558028ac96218519eb211a24"
auth = base64.b64encode((os.environ.pop("REG_USER") + ":" + os.environ.pop("REG_PASSWORD")).encode()).decode()
tls = ssl.create_default_context(cafile=ca)
request = urllib.request.Request(f"https://{host}/v2/gradeflow/manifests/{tag}", method="HEAD",
    headers={"Authorization": "Basic " + auth, "Accept": "application/vnd.oci.image.index.v1+json"})


def head():
    with urllib.request.urlopen(request, context=tls, timeout=15) as response:
        return response.headers["Docker-Content-Digest"]


try:
    head()
except urllib.error.HTTPError as error:
    if error.code != 404:
        raise
else:
    sys.exit("Tag déjà publié, aucun remplacement autorisé")
with tempfile.TemporaryDirectory(dir=tmp) as working:
    directory = pathlib.Path(working)
    local_ca = directory / "ca.crt"
    local_ca.write_bytes(pathlib.Path(ca).read_bytes())
    config = directory / "config.json"
    config.write_text(json.dumps({"auths": {host: {"auth": auth}}}))
    archive = directory / "oci"
    archive.mkdir()
    subprocess.run(["tar", "-C", archive, "-xf", tmp / "image.tar"], check=True)
    if json.loads((archive / "index.json").read_text())["manifests"][0]["digest"] != digest:
        sys.exit("L’archive diffère du résultat Buildx")
    subprocess.run(["docker", "run", "--rm", "--name", "gradeflow-ci-publish-" + os.environ["BUILD_NUMBER"],
                    "--user", "1000:1000", "--cap-drop", "ALL", "--security-opt", "no-new-privileges",
                    "-v", f"{config}:/config/config.json:ro", "-v", f"{local_ca}:/ca.crt:ro",
                    "-v", f"{archive}:/work:ro", "-e", "DOCKER_CONFIG=/config", "-e", "SSL_CERT_FILE=/ca.crt",
                    tool, "regctl", "image", "copy", "ocidir:///work:" + tag, repo + ":" + tag], check=True)
if head() != digest:
    sys.exit("Le digest publié diffère de l’index analysé")
(out / "digest.txt").write_text(repo + "@" + digest + "\n")
print(repo + ":" + tag, repo + "@" + digest)
