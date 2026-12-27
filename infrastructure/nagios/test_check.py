"""Tests du plugin avec serveur éphémère sur boucle locale, sans Nagios."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import pathlib
import sys
import threading
import time
import unittest

plugin = pathlib.Path(sys.argv.pop(1)) if len(sys.argv) > 1 else pathlib.Path(__file__).with_name("check_gradeflow.py")
spec = importlib.util.spec_from_file_location("check", plugin)
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)


class Endpoint(BaseHTTPRequestHandler):
    def do_GET(self):
        time.sleep(self.server.delay)
        self.send_response(self.server.status)
        self.end_headers()
        try:
            self.wfile.write(self.server.content)
        except BrokenPipeError:
            pass

    def log_message(self, *args):
        pass


class Tests(unittest.TestCase):
    def setUp(self):
        self.old_port = check.PORT
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Endpoint)
        self.server.delay = 0
        self.server.status = 200
        self.server.content = b'{"status":"ready"}'
        check.PORT = self.server.server_port
        threading.Thread(target=self.server.serve_forever, args=(0.02,), daemon=True).start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        check.PORT = self.old_port

    def test_http_error(self):
        self.server.status = 503
        self.assertEqual(check.check("readiness"), (2, "HTTP 503"))

    def test_network_error(self):
        self.server.shutdown()
        self.server.server_close()
        self.assertEqual(check.main(["readiness"]), 2)

    def test_invalid_response(self):
        self.server.content = b'not json'
        self.assertEqual(check.main(["readiness"]), 2)

    def test_calculation(self):
        self.assertTrue(check.validate("calcul", b'{"weightedAverage":"14.00","mention":"Bien"}'))
        self.assertFalse(check.validate("calcul", b'{"weightedAverage":"13.00","mention":"Bien"}'))
        self.assertFalse(check.validate("calcul", b'{"weightedAverage":"14.00","mention":"Passable"}'))

    def test_boundaries(self):
        self.assertEqual([check.latency(x) for x in (1, 1.001, 3, 3.001)], [0, 1, 1, 2])

    def test_latency(self):
        for delay, result in ((0, 0), (1.1, 1), (3.1, 2)):
            self.server.delay = delay
            self.assertEqual(check.main(["latence"]), result)

    def test_timeout(self):
        self.server.delay = 6
        start = time.monotonic()
        self.assertEqual(check.check("latence"), (2, "delai de 5 s depasse"))
        self.assertLess(time.monotonic() - start, 5.8)

    def test_unknown(self):
        self.assertEqual(check.main(["invalide"]), 3)


unittest.main(verbosity=2)
