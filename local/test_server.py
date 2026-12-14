"""Run with python local/test_server.py. Uses only loopback and temporary keys."""

import base64
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import socket
import ssl
import tempfile
import threading
import unittest
from unittest.mock import patch

import server


class StubOllama(BaseHTTPRequestHandler):
    def do_POST(self):
        self.server.received = (self.path, json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self.send_response(self.server.status)
        self.end_headers()
        self.wfile.write(self.server.payload)

    def log_message(self, *args):
        pass


def serve_in_thread(srv):
    thread = threading.Thread(target=srv.serve_forever, kwargs={"poll_interval": 0.04}, daemon=True)
    thread.start()
    return thread


class Integration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory(dir=Path(__file__).parent)
        cls.addClassCleanup(tmp.cleanup)
        cls.state = Path(tmp.name) / "study-test"
        server.initialize(cls.state)
        cls.jpeg = server.sample_jpeg()
        cls.stub = ThreadingHTTPServer(("127.0.0.1", 0), StubOllama)
        cls.srv = server.CameraServer(("127.0.0.1", 0), cls.state, ollama_port=cls.stub.server_port)
        for srv in (cls.stub, cls.srv):
            thread = serve_in_thread(srv)
            cls.addClassCleanup(srv.server_close)
            cls.addClassCleanup(thread.join)
            cls.addClassCleanup(srv.shutdown)
        cls.port = cls.srv.server_port
        cls.ctx = ssl.create_default_context(cafile=str(cls.state / "ca.pem"))
        cls.ctx.maximum_version = ssl.TLSVersion.TLSv1_2
        cls.ctx.set_ciphers("ECDHE-ECDSA-AES128-GCM-SHA256")
        cls.ctx.set_ecdh_curve("prime256v1")

    def setUp(self):
        self.stub.status = 200
        self.stub.payload = json.dumps({"message": {"content": "  **Вычти** 3.  "}}).encode()
        self.stub.received = None
        self.srv.demo = False

    def post(self, mode="hint"):
        return server.submit("127.0.0.1", self.port, self.state, self.jpeg, mode, tls_context=self.ctx)

    def raw(self, path="/ask", body=None, **replace):
        request_headers = {"Content-Type": "image/jpeg", "Authorization": "Bearer " + server.read_token(self.state)}
        request_headers.update(replace)
        conn = http.client.HTTPConnection(server.TLS_NAME, self.port, timeout=5)
        with socket.create_connection(("127.0.0.1", self.port), timeout=5) as sock:
            conn.sock = self.ctx.wrap_socket(sock, server_hostname=server.TLS_NAME)
            try:
                conn.request("POST", path, body if body is not None else self.jpeg, request_headers)
                response = conn.getresponse()
                data = response.read()
                self.assertEqual(response.getheader("Content-Type"), "text/plain; charset=utf-8")
                self.assertEqual(int(response.getheader("Content-Length")), len(data))
                self.assertEqual(response.getheader("Cache-Control"), "no-store")
                self.assertLessEqual(len(data), 1800)
                self.assertLessEqual(len(data.decode()), 600)
                return response.status
            finally:
                conn.close()

    def test_identity(self):
        token = server.read_token(self.state)
        self.assertRegex(token, r"^[a-f0-9]{48}$")
        with self.assertRaises(FileExistsError):
            server.initialize(self.state)
        self.assertEqual(server.read_token(self.state), token)
        self.assertEqual({p.name for p in self.state.iterdir()}, {"server.pem", "server.key", "token.txt", "ca.pem"})

    def test_default_hint(self):
        self.assertEqual(self.raw(), 200)
        path, data = self.stub.received
        self.assertEqual(path, "/api/chat")
        self.assertEqual(data["model"], "qwen3-vl:2b-instruct")
        self.assertFalse(data["stream"])
        user = data["messages"][-1]
        self.assertEqual(user["content"], server.PROMPTS["hint"])
        self.assertEqual(base64.b64decode(user["images"][0]), self.jpeg)

    def test_solve(self):
        self.assertEqual(self.post("solve"), (200, "Вычти 3."))
        self.assertEqual(self.stub.received[1]["messages"][-1]["content"], server.PROMPTS["solve"])

    def test_wrong_tls_name(self):
        with socket.create_connection(("127.0.0.1", self.port), timeout=5) as sock:
            with self.assertRaises(ssl.SSLCertVerificationError):
                self.ctx.wrap_socket(sock, server_hostname="other.local")
        self.assertIsNone(self.stub.received)

    def test_demo(self):
        self.srv.demo = True
        status, text = self.post()
        self.assertEqual(status, 200)
        self.assertIn("800x360", text)
        self.assertIn("ДЕМО", text)
        self.assertIsNone(self.stub.received)

    def test_bad_input(self):
        self.assertEqual(self.raw(path="/other"), 404)
        self.assertEqual(self.raw(Authorization="Bearer invalid"), 401)
        self.assertEqual(self.raw(**{"Content-Type": "image/png"}), 415)
        self.assertEqual(self.raw(**{"X-Study-Mode": "other"}), 400)
        self.assertEqual(self.raw(**{"Content-Length": str(server.MAX_JPEG + 1)}), 413)
        self.assertEqual(self.raw(**{"Content-Length": "-1"}), 400)
        self.assertEqual(self.raw(body=b""), 422)
        self.assertEqual(self.raw(body=b"\xff\xd8broken\xff\xd9"), 422)
        self.assertEqual(self.raw(body=self.jpeg[:-4]), 422)
        self.assertIsNone(self.stub.received)

    def test_busy(self):
        with self.srv.lock:
            self.assertEqual(self.raw(), 429)
        self.assertIsNone(self.stub.received)

    def test_frame_size_boundary(self):
        # Add legal JPEG comments to test the exact byte limit with a valid frame.
        padding = server.MAX_JPEG - len(self.jpeg)
        parts = []
        while padding:
            n = min(65000, padding)
            parts.append(b"\xff\xfe" + (n - 2).to_bytes(2, "big") + b" " * (n - 4))
            padding -= n
        full = self.jpeg[:2] + b"".join(parts) + self.jpeg[2:]
        self.assertEqual(len(full), server.MAX_JPEG)
        self.assertEqual(self.raw(body=full, Authorization="Bearer invalid"), 401)
        self.assertEqual(self.raw(body=full + b"!"), 413)
        self.assertIsNone(self.stub.received)
        self.assertEqual(self.raw(body=full), 200)

    def test_model_errors(self):
        self.stub.status = 404
        self.assertEqual(self.raw(), 503)
        self.stub.status = 500
        self.assertEqual(self.raw(), 502)
        self.stub.status = 200
        for data in (b'{}', b'nothing', b'{"message":{"content":""}}'):
            self.stub.payload = data
            self.assertEqual(self.raw(), 502)
        for error, code in ((TimeoutError, 504), (ConnectionRefusedError, 503)):
            with patch.object(http.client.HTTPConnection, "request", side_effect=error):
                self.assertEqual(server.ask_ollama(self.jpeg, "hint", server.MODELS[0], 1)[0], code)

    def test_screen_text(self):
        self.assertEqual(server.screen_text(r"\(\frac{4}{2}\) × 3"), "(4)/(2) * 3")
        self.assertEqual(server.screen_text("<think>x\ny</think>2\x00+ 2"), "2 + 2")
        self.assertEqual(server.screen_text(r"\boxed{\sqrt{4}}"), "sqrt(4)")
        for ch in ("Я", "A", "🦔"):
            text = server.screen_text(ch * 999)
            self.assertLessEqual(len(text), 600)
            self.assertLessEqual(len(text.encode()), 1800)
            self.assertTrue(text.endswith("..."))


if __name__ == "__main__":
    unittest.main(verbosity=2)
