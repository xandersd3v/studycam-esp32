"""No-camera probe. The default route only reaches a local mock."""
import argparse
import http.client
from io import BytesIO
import re
from PIL import Image, ImageDraw, ImageFont
import devices


def sample():
    out = BytesIO()
    image = Image.new("RGB", (640, 360), "white")
    ImageDraw.Draw(image).text((65, 130), "2x + 6 = 14", fill="black", font=ImageFont.load_default(size=76))
    image.save(out, "JPEG", quality=88)
    return out.getvalue()


def main():
    p = argparse.ArgumentParser(description="Проверка на изображении уравнения 2x + 6 = 14.")
    p.add_argument("device")
    p.add_argument("--host", help="Домен HTTPS. Без него запрос идёт на 127.0.0.1:8080.")
    p.add_argument("--live", action="store_true", help="Разрешить один запрос в платном режиме")
    p.add_argument("--mode", choices=["solve", "hint"], default="hint")
    args = p.parse_args()
    token = devices.read().get(args.device)
    if not token:
        p.error("ID не найден в реестре.")
    if args.host and not re.fullmatch(r"[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+", args.host):
        p.error("Укажи только домен без https:// и пути.")
    if args.live and not args.host:
        p.error("Для реального запроса требуется --host.")
    conn = (http.client.HTTPSConnection(args.host, timeout=100) if args.host else
            http.client.HTTPConnection("127.0.0.1", 8080, timeout=5))
    try:
        conn.request("GET", "/health")
        r = conn.getresponse()
        if r.status != 200 or r.read(16) != (b"ready" if args.live else b"mock"):
            p.error("Режим сервера отличается от выбранного. JPEG не отправлен.")
        conn.request("POST", "/ask", sample(), {"Content-Type": "image/jpeg",
                     "Authorization": "Bearer " + token, "X-Study-Mode": args.mode})
        r = conn.getresponse()
        body = r.read(1801)
        if len(body) > 1800 or not r.getheader("Content-Type", "").startswith("text/plain"):
            p.error("Ответ несовместим с прошивкой.")
        print(r.status, body.decode("utf8"))
        return 0 if r.status == 200 else 1
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
