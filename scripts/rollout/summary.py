"""Résumer les requêtes et l'état des réplicas sans masquer les erreurs."""
import collections
import csv
import json
import pathlib
import sys

base = pathlib.Path(sys.argv[1])
with (base / "http.csv").open() as f:
    rows = list(csv.DictReader(f))
pods = [json.loads(line) for line in (base / "pods.jsonl").read_text().splitlines()]
valid = [p for p in pods if "revision" in p]
start = valid[0]["revision"]
end = valid[-1]["revision"]
times = [p["utc"] for p in valid if p["revision"] == end]
coexist = []
for p in valid:
    images = {x["image"] for x in p["pods"].values() if x["ready"] and not x["terminating"]}
    if len(images) > 1:
        coexist.append(p["utc"])
versions = [x for x in rows if x["version"]]
print("Intervalle UTC", rows[0]["utc"], rows[-1]["utc"])
print("Requêtes", len(rows), "réussies", sum(not x["error"] and x["http"] == "200" for x in rows))
print("Codes HTTP", dict(collections.Counter(x["http"] for x in rows)))
print("Erreurs", dict(collections.Counter(x["error"] for x in rows if x["error"])))
print("Répartition", dict(collections.Counter(x["path"] for x in rows)))
print("Versions explicites", dict(collections.Counter(x["version"] for x in versions)))
print("Calculs", dict(collections.Counter((x["average"], x["mention"]) for x in rows if x["average"])))
print("Latence maximale (ms)", max(float(r["ms"]) for r in rows))
print("Révisions", start, end, "première observation de la nouvelle révision", times[0])
print("Échantillons Kubernetes", len(valid), "invalides", len(pods) - len(valid))
print("Disponibilité minimale", min(r["available"] for r in valid))
print("Coexistence de deux images prêtes", len(coexist), coexist[:1], coexist[-1:])
if coexist:
    print("Versions vues pendant la coexistence", dict(collections.Counter(
        x["version"] for x in versions if coexist[0] <= x["utc"] <= coexist[-1])))
print("Ressources", {x["path"]: x["sha256"] for x in rows if x["sha256"]})
if (any(x["error"] for x in rows) or not coexist or len(valid) != len(pods)
        or {x["version"] for x in versions} != {"v1.0.0", "v2.0.0"}
        or min(p["available"] for p in valid) < 2):
    sys.exit(1)
