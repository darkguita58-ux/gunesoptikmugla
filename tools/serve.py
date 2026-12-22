"""Geliştirme sunucusu: http://localhost:8848

src/ altında bir dosya değiştiyse, sayfa istendiğinde site otomatik yeniden derlenir.
taslak/ klasöründeki onaylanmamış sayfalar yalnızca burada görünür (çıktı: onizleme/).
Kullanım:  python tools/serve.py
"""
from __future__ import annotations

import functools
import http.server
import os
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build  # noqa: E402

PORT = int(os.environ.get("PORT", "8848"))
_kilit = threading.Lock()
_son = 0.0


def en_yeni() -> float:
    m = 0.0
    for kok in ("src", "taslak"):
        for p in (ROOT / kok).rglob("*"):
            if p.is_file():
                m = max(m, p.stat().st_mtime)
    m = max(m, (ROOT / "tools" / "build.py").stat().st_mtime)
    return m


def gerekirse_derle() -> None:
    global _son
    with _kilit:
        y = en_yeni()
        if y > _son:
            try:
                import importlib
                importlib.reload(build)
                build.main(temiz=False, sessiz=True, onizleme=True)
                _son = y
                print(time.strftime("%H:%M:%S"), "derlendi", flush=True)
            except Exception as e:  # derleme hatası sayfayı düşürmesin
                print("DERLEME HATASI:", e, file=sys.stderr, flush=True)


class Isleyici(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        yol = self.path.split("?")[0]
        if yol.endswith("/") or yol.endswith(".html") or yol.endswith(".css") or yol.endswith(".js") or yol.endswith(".svg"):
            gerekirse_derle()
        return super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


def main() -> None:
    gerekirse_derle()
    handler = functools.partial(Isleyici, directory=str(ROOT / "onizleme"))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    print(f"Güneş Optik: http://localhost:{PORT}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
