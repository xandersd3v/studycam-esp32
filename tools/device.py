"""StudyCam USB utility. Run from the unpacked project, on a trusted computer."""
import argparse
import getpass
import hashlib
import ipaddress
import json
from pathlib import Path
import re
import subprocess
import sys
import time

import serial
from serial.tools import list_ports

ROOT = Path(__file__).resolve().parents[1]
FLASH_TARGETS = {"oled": ("esp32s3", "460800"), "round": ("esp32s3", "460800"), "cam": ("esp32", "115200")}
INFO = re.compile(rb"STUDYCAM/1 (oled|round|cam) (demo|local|cloud) display-(ok|error) psram-(ok|error)")
LAN = [ipaddress.IPv4Network(net) for net in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16")]
LABEL = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"


def firmware(board, root=ROOT):
    if board not in FLASH_TARGETS:
        raise ValueError("Неверный вариант платы.")
    image = root / "bin" / f"studycam-{board}.bin"
    digest = hashlib.sha256(image.read_bytes()).hexdigest()
    checks = (image.parent / "SHA256SUMS.txt").read_text("ascii").splitlines()
    if f"{digest}  {image.name}" not in checks:
        raise ValueError("Контрольная сумма не совпадает. Снова распакуй архив.")
    return image


def ru_pairing(host, device_id, root=ROOT):
    host = host.strip().lower()
    labels = host.split(".")
    if (len(host) > 253 or len(labels) < 2 or not re.search("[a-z]", labels[-1])
            or not all(re.fullmatch(LABEL, part) for part in labels)):
        raise ValueError("Укажи домен своего сервера без протокола, порта и пути. Для кириллицы используй Punycode.")
    # Use the server's registry parser, including its checks for duplicate IDs and tokens.
    sys.path.insert(0, str(ROOT / "ru-cloud"))
    try:
        import devices
    finally:
        sys.path.pop(0)
    registry = devices.read(root / "ru-cloud" / "state" / "devices.json")
    if device_id not in registry:
        raise ValueError("ID не найден. Проверь реестр командой python ru-cloud/devices.py list.")
    return dict(cloud=True, host=host, ca="", token=registry[device_id])


def pairing(cloud, host, root=ROOT):
    host = host.strip().lower()
    if cloud:
        if len(host) > 200 or not re.fullmatch(rf"{LABEL}\.{LABEL}\.workers\.dev", host):
            raise ValueError("Введи имя вида study-camera.example.workers.dev без протокола и пути.")
        state = root / "cloud" / "state" / "secrets.json"
        token = json.loads(state.read_text("utf-8"))["DEVICE_TOKEN"]
        ca = ""
    else:
        try:
            ip = ipaddress.IPv4Address(host)
            if not any(ip in net for net in LAN):
                raise ValueError
        except ValueError:
            raise ValueError("Нужен частный IPv4 компьютера, например 192.168.1.42.") from None
        state = root / "local" / "state"
        token = (state / "token.txt").read_text("ascii").strip()
        ca = (state / "ca.pem").read_text("ascii")
        if (not ca.startswith("-----BEGIN CERTIFICATE-----") or len(ca) > 1300
                or not ca.rstrip().endswith("-----END CERTIFICATE-----") or "PRIVATE KEY" in ca):
            raise ValueError("Проверь ca.pem от локального сервера.")
    if not isinstance(token, str) or not re.fullmatch("[a-f0-9]{48}", token):
        raise ValueError("Неверный токен в папке state.")
    return dict(cloud=cloud, host=host, ca=ca, token=token)


def settings(server, ssid, password, rotate=False):
    if not 1 <= len(ssid.encode()) <= 32 or any(ord(c) < 32 for c in ssid):
        raise ValueError("Имя сети должно занимать 1–32 байта UTF-8 без управляющих знаков.")
    if not 8 <= len(password.encode()) <= 63 or any(ord(c) < 32 for c in password):
        raise ValueError("Нужен пароль Wi-Fi длиной 8–63 байта без управляющих знаков.")
    fields = {**server, "ssid": ssid, "pass": password, "rotate": rotate}
    wire = b"SET " + json.dumps(fields, ensure_ascii=False, separators=(",", ":")).encode()
    if len(wire) > 2048:
        raise ValueError("Настройки не помещаются в память команды.")
    return wire + b"\n"


def identify(port):
    port.reset_input_buffer()
    for _ in range(9):
        port.write(b"\nINFO\n")
        for _ in range(3):
            line = port.read_until(b"\n", 160).strip()
            if INFO.fullmatch(line):
                return line.decode("ascii")
    raise RuntimeError("StudyCam не отвечает. Дождись меню, закрой монитор порта, проверь COM и нажми RESET.")


def send_command(port, data, expected):
    for offset in range(0, len(data), 48):
        part = data[offset:offset + 48]
        if port.write(part) != len(part):
            raise RuntimeError("Передача прервалась. Повтори настройку.")
        time.sleep(0.012)
    for _ in range(20):
        reply = port.read_until(b"\n", 160).strip()
        if reply == expected:
            return
        if reply in (b"ERR CONFIG", b"ERR NVS", b"ERR LENGTH", b"ERR COMMAND"):
            raise RuntimeError("Плата отклонила команду. " + reply.decode("ascii"))
    raise RuntimeError("Нет подтверждения от платы. Проверь режим командой info.")


def run():
    parser = argparse.ArgumentParser(description="StudyCam • прошивка и настройка по USB")
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("list", help="список портов")
    for name, helptext in [("flash", "запись прошивки со сбросом настроек"), ("info", "проверка связи"),
                           ("local", "связать с ПК"), ("cloud", "связать с Worker"),
                           ("ru", "связать с российским сервером"), ("clear", "сбросить привязку")]:
        cmd = commands.add_parser(name, help=helptext)
        cmd.add_argument("--port", required=True, help="например COM5")
        if name == "flash":
            cmd.add_argument("--board", choices=tuple(FLASH_TARGETS), required=True)
        if name == "ru":
            cmd.add_argument("--device", required=True, metavar="ID", help="ID из реестра ru-cloud")
        if name in ("local", "cloud", "ru"):
            host_help = {"local": "частный IPv4 компьютера", "cloud": "домен Worker на workers.dev",
                         "ru": "свой домен без https, порта и пути"}
            cmd.add_argument("--host", required=True, help=host_help[name])
            cmd.add_argument("--rotate", action="store_true", help="повернуть кадр на 180 градусов")
    args = parser.parse_args()
    if args.action == "list":
        found = sorted(list_ports.comports())
        for p in found:
            print(p.device, p.description)
        if not found:
            print("Порты не найдены. Проверь кабель USB с передачей данных.")
        return 0
    if args.action == "flash":
        image = firmware(args.board)
        print("Записываю", image.name, "с адреса 0x0. Предыдущая программа и настройки будут заменены.", flush=True)
        chip, baud = FLASH_TARGETS[args.board]
        return subprocess.call([sys.executable, "-m", "esptool", "--chip", chip, "--port", args.port,
                                "--baud", baud, "write-flash", "0x0", str(image)])
    if args.action in ("local", "cloud", "ru"):
        if args.action == "ru":
            server = ru_pairing(args.host, args.device)
        else:
            server = pairing(args.action == "cloud", args.host)
        ssid = input("Имя сети Wi-Fi 2,4 ГГц > ")
        payload = settings(server, ssid, getpass.getpass("Пароль Wi-Fi > "), args.rotate)
    port = serial.Serial(port=None, baudrate=115200, timeout=0.25, write_timeout=3)
    # Keep GPIO0 (camera clock) and EN released on ESP32-CAM-MB adapters.
    port.dtr, port.rts = False, False
    port.port = args.port
    with port:
        print(identify(port))
        if args.action == "clear":
            send_command(port, b"CLEAR\n", b"OK CLEARED")
            print("Настройки сброшены. Включён демонстрационный режим.")
        elif args.action != "info":
            send_command(port, payload, b"OK SAVED")
            print("Настройки записаны. Проверь передачу пробным снимком.")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(run())
    except (KeyboardInterrupt, EOFError):
        sys.exit("Остановлено.")
    except FileNotFoundError as exc:
        sys.exit(f"Нет файла {exc.filename}. Проверь распаковку и шаг init для выбранного сервера.")
    except (ValueError, OSError, RuntimeError, KeyError, TypeError) as exc:
        sys.exit(f"Ошибка. {exc}")
