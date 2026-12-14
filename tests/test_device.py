"""USB setup protocol tested without accessing physical serial ports."""
import json
import io
import hashlib
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parents[1] / "local")]
from tools import device
import identity


class FakeSerial:
    def __init__(self, responses):
        self.responses = iter(responses)
        self.packets = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def write(self, data):
        self.packets.append(data)
        return len(data)

    def reset_input_buffer(self):
        pass

    def read_until(self, end, length):
        return next(self.responses, b"")


class DeviceTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def test_local(self):
        identity.initialize(self.root / "local" / "state")
        config = device.pairing(False, "192.168.1.42", self.root)
        packet = device.settings(config, 'Сеть "5"', r'a b$"123\!', True)
        self.assertNotIn(b"PRIVATE KEY", packet)
        self.assertEqual(packet.count(b"\n"), 1)
        self.assertLessEqual(len(packet), 2049)
        self.assertTrue(packet.startswith(b"SET "))
        fields = json.loads(packet[4:])
        self.assertEqual(fields["ssid"], 'Сеть "5"')
        self.assertEqual(fields["pass"], r'a b$"123\!')
        self.assertTrue(fields["rotate"])
        self.assertFalse(fields["cloud"])
        self.assertIn("BEGIN CERTIFICATE", fields["ca"])
        port = FakeSerial([b"noise\n", b"STUDYCAM/1 round demo display-ok psram-ok\r\n", b"OK SAVED\n"])
        self.assertIn("round demo", device.identify(port))
        with patch("time.sleep"):
            device.send_command(port, packet, b"OK SAVED")
        self.assertEqual(b"".join(port.packets[1:]), packet)
        self.assertTrue(all(len(p) <= 48 for p in port.packets))

    def test_cloud(self):
        state = self.root / "cloud" / "state"
        state.mkdir(parents=True)
        token = "a" * 48
        (state / "secrets.json").write_text(json.dumps({"DEVICE_TOKEN": token}))
        config = device.pairing(True, "Study-Camera.user.workers.dev", self.root)
        self.assertEqual(config["host"], "study-camera.user.workers.dev")
        self.assertEqual(config["token"], token)
        self.assertTrue(config["cloud"])
        self.assertEqual(config["ca"], "")

    def test_hostname(self):
        for host in ["https://a.b.workers.dev", "site.org", "a.b.workers.dev/ask", "-x.b.workers.dev"]:
            with self.assertRaises(ValueError):
                device.pairing(True, host, self.root)
        for host in ["127.0.0.1", "8.8.8.8", "::1", "192.168.1.1:8443"]:
            with self.assertRaises(ValueError):
                device.pairing(False, host, self.root)

    def test_ru(self):
        state = self.root / "ru-cloud" / "state"
        state.mkdir(parents=True)
        tokens = {"Cam_A": "a" * 48, "Cam_B": "b" * 48}
        (state / "devices.json").write_text(json.dumps(tokens))
        config = device.ru_pairing("Study.Example.RU", "Cam_B", self.root)
        self.assertEqual(config, dict(host="study.example.ru", token=tokens["Cam_B"], cloud=True, ca=""))
        with self.assertRaises(ValueError):
            device.ru_pairing("example.ru", "cam_b", self.root)
        port = FakeSerial([b"STUDYCAM/1 cam demo display-ok psram-ok\n", b"OK SAVED\n"])
        args = ["device.py", "ru", "--host", "study.example.ru", "--device", "Cam_B", "--port", "COM5", "--rotate"]
        pair = device.ru_pairing
        with (patch.object(sys, "argv", args), patch.object(device.serial, "Serial", return_value=port),
              patch.object(device, "ru_pairing", side_effect=lambda h, i: pair(h, i, self.root)),
              patch("builtins.input", return_value="test-wifi"), patch("getpass.getpass", return_value="test-key"),
              patch("time.sleep"), patch("sys.stdout", new_callable=io.StringIO) as output):
            self.assertEqual(device.run(), 0)
        self.assertEqual(port.port, "COM5")
        self.assertEqual((port.dtr, port.rts), (False, False))
        self.assertEqual(b"".join(port.packets[1:]), device.settings(config, "test-wifi", "test-key", True))
        self.assertNotIn(tokens["Cam_B"], output.getvalue())
        self.assertNotIn("test-key", output.getvalue())

    def test_ru_rejected(self):
        for host in ["localhost", "192.168.1.1", "a.ru:443", "a..ru", "-a.ru", "a-.ru", "a.ru/ask",
                     "a.1-2", "https://a.ru", "a.ru.", "a.ru\r\nX", "a" * 64 + ".ru", ("a." * 126) + "ru"]:
            with self.subTest(host=host), self.assertRaises(ValueError):
                device.ru_pairing(host, "cam", self.root)
        state = self.root / "ru-cloud" / "state"
        state.mkdir(parents=True)
        for token in ["a" * 47, "g" * 48, "A" * 48, None]:
            (state / "devices.json").write_text(json.dumps({"cam": token}))
            with self.assertRaises(ValueError):
                device.ru_pairing("example.ru", "cam", self.root)

    def test_wifi(self):
        for ssid, password in [("", "12345678"), ("Я" * 17, "12345678"), ("ok", "a" * 64),
                               ("ok", "123"), ("bad\0", "12345678")]:
            with self.assertRaises(ValueError):
                device.settings({}, ssid, password)

    def test_other_port(self):
        port = FakeSerial([b"NOTSTUDYCAM/1 oled demo display-ok psram-ok\n"])
        with self.assertRaises(RuntimeError):
            device.identify(port)
        self.assertEqual(set(port.packets), {b"\nINFO\n"})

    def test_flash_files(self):
        for target in ("round", "oled", "cam"):
            data = device.firmware(target).read_bytes()
            boot, chip = (0x1000, b"\x00\x00") if target == "cam" else (0, b"\x09\x00")
            self.assertEqual(data[:boot], b"\xff" * boot)
            self.assertEqual((data[boot], data[0x10000]), (0xe9, 0xe9))
            self.assertEqual(data[boot + 12:boot + 14], chip)
            self.assertEqual(data[0x1000c:0x1000e], chip)
            self.assertEqual(data[0x9000:0xe000], b"\xff" * 0x5000)
            self.assertEqual(hashlib.sha256(data[0x10000:-32]).digest(), data[-32:])

    def test_flash_cli(self):
        for board in ("round", "oled", "cam"):
            args = ["device.py", "flash", "--board", board, "--port", "COM5"]
            with (patch.object(sys, "argv", args), patch("subprocess.call", return_value=0) as flash,
                  patch("sys.stdout", new_callable=io.StringIO)):
                self.assertEqual(device.run(), 0)
            chip, speed = ("esp32", "115200") if board == "cam" else ("esp32s3", "460800")
            flash.assert_called_once_with([sys.executable, "-m", "esptool", "--chip", chip, "--port", "COM5",
                                           "--baud", speed, "write-flash", "0x0", str(device.firmware(board))])

    def test_reject_bad_checksum(self):
        folder = self.root / "bin"
        folder.mkdir()
        (folder / "studycam-oled.bin").write_bytes(b"bad image")
        (folder / "SHA256SUMS.txt").write_bytes(b"not a checksum\n")
        with self.assertRaises(ValueError):
            device.firmware("oled", self.root)


if __name__ == "__main__":
    unittest.main()
