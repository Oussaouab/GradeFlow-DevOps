"""Vérifier le rapport privé de la candidate avant publication."""

import collections
import json
import sys
from pathlib import Path

report = json.loads(Path(sys.argv[1]).read_text())
if sys.argv[2] not in report["Metadata"]["RepoTags"]:
    sys.exit("Le rapport ne correspond pas au tag.")
results = report["Results"]
for category in ("os-pkgs", "lang-pkgs"):
    if not any(r.get("Class") == category for r in results):
        sys.exit(f"Analyse absente pour {category}.")
issues = [v for r in results for v in r.get("Vulnerabilities", [])]
print(dict(collections.Counter(v["Severity"] for v in issues)))
blocked = any(r.get("Secrets") for r in results)
for v in issues:
    print(v["Severity"], v["VulnerabilityID"], v["PkgName"],
          v["InstalledVersion"], v.get("FixedVersion") or "sans correctif")
    # Une HIGH non corrigée requiert aussi une décision explicite.
    if v["Severity"] in ("CRITICAL", "HIGH"):
        blocked = True
if blocked:
    sys.exit("Livraison bloquée. Examiner le rapport privé.")
