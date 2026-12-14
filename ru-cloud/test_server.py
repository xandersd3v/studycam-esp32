"""All network traffic remains on loopback. No external keys required."""
import asyncio
import base64
from contextlib import redirect_stdout
from io import StringIO
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestClient, TestServer

import devices
from probe import sample
import server


class Registry(unittest.TestCase):
    def test_cli(self):
        with tempfile.TemporaryDirectory(dir=devices.ROOT) as folder, redirect_stdout(StringIO()) as out:
            path = Path(folder) / "state/devices.json"
            devices.main(["add", "cam01"], path)
            initial = devices.read(path)["cam01"]
            self.assertRegex(initial, r"^[0-9a-f]{48}$")
            with self.assertRaises(ValueError):
                devices.main(["add", "cam01"], path)
            devices.main(["rotate", "cam01"], path)
            new = devices.read(path)["cam01"]
            self.assertNotEqual(initial, new)
            devices.main(["list"], path)
            with patch.object(devices.subprocess, "run") as ssh:
                devices.main(["push", "admin@server.example.ru"], path)
                self.assertNotIn(new, str(ssh.call_args.args))
                self.assertEqual(json.loads(ssh.call_args.kwargs["input"]), {"cam01": new})
            devices.main(["revoke", "cam01"], path)
            self.assertEqual(devices.read(path), {})
            self.assertFalse(any(k in out.getvalue() for k in (initial, new)))

    def test_reject_invalid(self):
        for raw in ("[]", "null", '{"a":1}', '{"x":"' + "B" * 48 + '"}',
                    json.dumps({"a": "f"*48, "b": "f"*48}), '{"a":1, "a":2}'):
            with self.assertRaises(ValueError):
                devices.parse(raw)
        with self.assertRaises(ValueError):
            server.create_app()

    def test_text(self):
        self.assertEqual(server.screen_text("<think>skip</think>**Отв.** \n 3"), "Отв. 3")
        for s in ("😀"*900, "я"*601, "z"*600):
            out = server.screen_text(s)
            self.assertLessEqual(len(out), 600)
            self.assertLessEqual(len(out.encode()), 1800)


class Protocol(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        folder = tempfile.TemporaryDirectory(dir=devices.ROOT)
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "devices.json"
        self.data = sample()
        self.items = {"cam01": "1"*48, "cam02": "2"*48}
        devices.save(self.path, self.items)
        self.received = []
        self.status, self.delay = 200, 0
        self.result = {"choices": [{"message": {"content": "<think>Текст</think> x = 4"}}]}
        async def fake(r):
            self.received.append((r.headers, await r.json()))
            await asyncio.sleep(self.delay)
            return web.json_response(self.result, status=self.status)
        app = web.Application()
        app.router.add_post("/v1/chat/completions", fake)
        target = TestServer(app)
        await target.start_server()
        self.addAsyncCleanup(target.close)
        self.url = str(target.make_url("/v1/chat/completions"))

    async def start(self, mock=True, **options):
        app = server.create_app(self.path, mock=mock, key="test-only", folder="fake-folder",
                                upstream=self.url, **options)
        self.client = TestClient(TestServer(app))
        await self.client.start_server()
        self.addAsyncCleanup(self.client.close)

    async def post(self, code=200, name="cam01", body=None, **extra):
        h = {"Authorization": "Bearer " + self.items[name], "Content-Type": "image/jpeg", **extra}
        r = await self.client.post("/ask", data=self.data if body is None else body, headers=h)
        text = await r.text()
        self.assertEqual(r.status, code, text)
        self.assertEqual(r.content_type, "text/plain")
        self.assertEqual(r.content_length, len(text.encode()))
        self.assertLessEqual(r.content_length, 1800)
        return text

    async def test_mock_and_revocation(self):
        await self.start()
        self.assertEqual(await (await self.client.get("/health")).text(), "mock")
        self.assertIn("Подсказка", await self.post())
        self.assertIn("Решение", await self.post(**{"X-Study-Mode":"solve"}))
        devices.change(self.path, "revoke", "cam01")
        await self.post(401)
        await self.post(name="cam02")
        self.path.write_text("{}x")
        await self.post(503, "cam02")
        self.assertFalse(self.received)

    async def test_errors(self):
        await self.start(mock=False)
        await self.post(401, Authorization="Bearer " + "0"*48)
        await self.post(400, **{"X-Study-Mode": "invalid"})
        await self.post(415, **{"Content-Type": "image/png"})
        await self.post(400, body=b"\xff\xd8garbage\xff\xd9")
        await self.post(413, body=b"x"*(server.MAX_JPEG+1))
        self.assertEqual((await self.client.get("/ask")).status, 405)
        self.assertEqual((await self.client.post("/wrong")).status, 404)
        self.assertFalse(self.received)

    async def test_quota(self):
        await self.start(daily=2, total=3)
        await self.post()
        await self.post()
        await self.post(429)
        await self.post(name="cam02")
        await self.post(429, "cam02")

    async def test_upstream(self):
        await self.start(mock=False)
        self.assertEqual(await self.post(**{"X-Study-Mode":"solve"}), "x = 4")
        headers, body = self.received[0]
        self.assertEqual(headers["Authorization"], "Api-Key test-only")
        self.assertEqual(headers["OpenAI-Project"], "fake-folder")
        self.assertEqual(headers["x-data-logging-enabled"], "false")
        self.assertEqual(body["model"], "gpt://fake-folder/qwen3.6-35b-a3b")
        prompt, image = body["messages"][1]["content"]
        self.assertEqual(prompt["text"], server.PROMPTS["solve"])
        self.assertEqual(image["image_url"]["url"], "data:image/jpeg;base64,"+base64.b64encode(self.data).decode())
        self.assertNotIn(self.items["cam01"], json.dumps(body))

    async def test_upstream_errors(self):
        await self.start(mock=False)
        self.result = {"error": "do-not-forward"}
        for self.status, expected in [(200,502), (401,503), (429,429), (500,502), (302,502)]:
            self.assertNotIn("do-not-forward", await self.post(expected))
        self.assertEqual(len(self.received), 5)

    async def test_timeout(self):
        await self.start(mock=False, timeout=0.05)
        self.delay = 0.2
        await self.post(504)


if __name__ == "__main__":
    unittest.main()
