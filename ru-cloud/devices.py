"""Manage the complete StudyCam registry on a single trusted computer."""
import argparse
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
REGISTRY = ROOT / "state" / "devices.json"
ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,47}")
TOKEN = re.compile(r"[0-9a-f]{48}")


def parse(data):
    def unique(items):
        if len(dict(items)) != len(items):
            raise ValueError("ID устройств повторяются.")
        return dict(items)

    items = json.loads(data, object_pairs_hook=unique)
    if not isinstance(items, dict) or any(
        not ID.fullmatch(name) or not isinstance(token, str) or not TOKEN.fullmatch(token)
        for name, token in items.items()
    ) or len(set(items.values())) != len(items):
        raise ValueError("Некорректный реестр устройств.")
    return items


def read(path=REGISTRY):
    return parse(path.read_text(encoding="utf8"))


def save(path, items):
    data = json.dumps(items, sort_keys=True, indent=2) + "\n"
    parse(data)
    path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, mode="w", delete=False, encoding="ascii") as out:
        tmp = Path(out.name)
        try:
            out.write(data)
            out.flush()
            os.fsync(out.fileno())
        finally:
            out.close()
            if sys.exc_info()[0] is not None:
                tmp.unlink(missing_ok=True)
    try:
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def change(path, action, name):
    if not ID.fullmatch(name):
        raise ValueError("ID должен соответствовать [A-Za-z0-9][A-Za-z0-9_-]{0,47}.")
    path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    lock = path.with_suffix(".lock")
    try:
        lock.touch(mode=0o600, exist_ok=False)
    except FileExistsError:
        raise ValueError("Реестр занят. Проверь, завершилась ли предыдущая команда.") from None
    try:
        items = read(path) if path.exists() else {}
        if action == "add":
            if name in items:
                raise ValueError("Устройство уже есть. Для смены токена используй rotate.")
            items[name] = secrets.token_hex(24)
        elif name not in items:
            raise ValueError("ID не найден.")
        elif action == "rotate":
            items[name] = secrets.token_hex(24)
        elif action == "revoke":
            del items[name]
        else:
            raise ValueError("Неизвестная команда.")
        save(path, items)
    finally:
        lock.unlink()


def main(argv=None, path=REGISTRY):
    p = argparse.ArgumentParser(description="StudyCam • устройства российского сервера")
    sub = p.add_subparsers(dest="action", required=True)
    for cmd, desc in (("add", "создать"), ("revoke", "отозвать"), ("rotate", "сменить токен")):
        sub.add_parser(cmd, help=desc).add_argument("device", metavar="ID")
    sub.add_parser("list", help="показать ID без токенов")
    sub.add_parser("push", help="заменить весь реестр на VPS по SSH").add_argument("target", metavar="USER@HOST")
    sub.add_parser("receive", help="приём из push на VPS через stdin")
    args = p.parse_args(argv)
    if args.action == "list":
        for name in sorted(read(path) if path.exists() else {}):
            print(name)
    elif args.action == "push":
        if not re.fullmatch(r"[a-zA-Z0-9_][a-zA-Z0-9_-]*@[a-zA-Z0-9][a-zA-Z0-9.-]*", args.target):
            raise ValueError("Нужен адрес SSH вида user@server.example.ru.")
        payload = json.dumps(read(path)).encode("ascii")
        subprocess.run(["ssh", "-T", args.target, "python3 ru-cloud/devices.py receive"],
                       input=payload, check=True)
    elif args.action == "receive":
        items = parse(sys.stdin.buffer.read())
        save(path, items)
        print(f"Реестр обновлён. Устройств в реестре — {len(items)}.")
    else:
        change(path, args.action, args.device)
        print(f"{args.device} — изменения сохранены на этом компьютере.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        sys.exit(f"Ошибка операции с реестром. {exc}")
