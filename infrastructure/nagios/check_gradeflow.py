#!/usr/bin/python3 -I
"""Contrôles HTTP du NodePort universitaire via le relais local WSL."""
import http.client
import json
import signal
import sys
import time

PORT = 30050
TIMEOUT = 5
PATHS = {
    "interface": "/",
    "api": "/api/v1/version",
    "calcul": "/api/v1/calculator/calculate",
    "readiness": "/health/ready",
    "latence": "/health/ready",
}
REFERENCE = json.dumps({"items": [
    {"grade": "10.00", "coefficient": "1.00"},
    {"grade": "16.00", "coefficient": "2.00"},
]})
STATES = ("OK", "WARNING", "CRITICAL", "UNKNOWN")


def validate(mode, body):
    if mode == "interface":
        return b"<title>GradeFlow" in body and b'id="root"' in body and b"/assets/" in body
    data = json.loads(body)
    if not isinstance(data, dict):
        return False
    if mode == "api":
        return data.get("name") == "GradeFlow" and bool(data.get("version"))
    if mode == "calcul":
        return data.get("weightedAverage") == "14.00" and data.get("mention") == "Bien"
    return data.get("status") == "ready"


def latency(seconds):
    return 2 if seconds > 3 else 1 if seconds > 1 else 0


def expired(*_):
    raise TimeoutError


def check(mode):
    start = time.monotonic()
    conn = http.client.HTTPConnection("127.0.0.1", PORT, timeout=TIMEOUT)
    signal.signal(signal.SIGALRM, expired)
    signal.alarm(TIMEOUT)
    try:
        if mode == "calcul":
            conn.request("POST", PATHS[mode], REFERENCE, {"Content-Type": "application/json"})
        else:
            conn.request("GET", PATHS[mode])
        response = conn.getresponse()
        if response.status != 200:
            return 2, f"HTTP {response.status}"
        body = response.read(65537)
        if len(body) > 65536 or not validate(mode, body):
            return 2, "reponse inattendue"
        elapsed = time.monotonic() - start
        message = "14,00/20 Bien" if mode == "calcul" else "HTTP 200"
        code = latency(elapsed) if mode == "latence" else 0
        limits = "1;3" if mode == "latence" else ";"
        return code, f"{message} en {elapsed:.3f}s |time={elapsed:.6f}s;{limits};0;5"
    except TimeoutError:
        return 2, "delai de 5 s depasse"
    except (OSError, http.client.HTTPException):
        return 2, "connexion au Service impossible"
    except (ValueError, RecursionError):
        return 2, "JSON invalide"
    finally:
        signal.alarm(0)
        conn.close()


def main(args):
    if len(args) != 1 or args[0] not in PATHS:
        print("UNKNOWN - controle invalide")
        return 3
    mode = args[0]
    try:
        code, details = check(mode)
    except Exception:
        code, details = 3, "erreur interne du plugin"
    print(f"{STATES[code]} - {mode} {details}")
    return code


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
