#!/usr/bin/python3 -I
"""Écrit uniquement les champs Nagios autorisés, sans sortie du plugin."""
from datetime import datetime, timezone
import os
import sys

if len(sys.argv) != 5:
    sys.exit(3)
kind, host, service, state = sys.argv[1:]
if (host != "gradeflow-university" or kind not in {"PROBLEM", "RECOVERY"}
        or service not in {"Interface", "API", "Calcul", "Readiness", "Latence"}
        or state not in {"OK", "WARNING", "CRITICAL", "UNKNOWN"}):
    sys.exit(3)
stamp = datetime.now(timezone.utc).isoformat(timespec="milliseconds")
fd = os.open("/var/log/nagios4/gradeflow/notifications.log",
             os.O_WRONLY | os.O_APPEND | os.O_NOFOLLOW)
with os.fdopen(fd, "a", encoding="ascii") as log:
    log.write(f"{stamp} {kind} {host} {service} {state}\n")
