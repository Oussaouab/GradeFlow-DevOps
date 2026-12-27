"""Convertir le résultat Jest en JUnit sans dépendance additionnelle."""
import json
import pathlib
import sys
import xml.etree.ElementTree as xml

data = json.loads(pathlib.Path(sys.argv[1]).read_text())
suite = xml.Element("testsuite", name="backend", tests=str(data["numTotalTests"]),
                    failures=str(data["numFailedTests"]))
for file in data["testResults"]:
    for test in file["assertionResults"]:
        case = xml.SubElement(suite, "testcase", name=test["title"],
                              classname=".".join(test["ancestorTitles"]) or pathlib.Path(file["name"]).stem,
                              time=str((test.get("duration") or 0) / 1000))
        if test["status"] == "failed":
            xml.SubElement(case, "failure").text = "\n".join(test["failureMessages"])
        elif test["status"] != "passed":
            xml.SubElement(case, "skipped")
xml.ElementTree(suite).write(sys.argv[2], encoding="utf-8", xml_declaration=True)
if not data["success"] or not data["numPassedTests"]:
    sys.exit(1)
