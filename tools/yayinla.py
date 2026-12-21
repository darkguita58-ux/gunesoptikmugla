"""Siteyi derler, GitHub'a gönderir, canlıda kontrol eder ve arama motorlarına haber verir.

Kullanım:  python tools/yayinla.py "Ne değişti"

Bilgisayarda kayıtlı GitHub girişini kullanır; içinde şifre ya da anahtar yoktur.
"""
import hashlib
import json
import subprocess
import sys
import time
import urllib.request

import build

SITE, DOMAIN, ROOT, OUT = build.SITE, build.DOMAIN, build.ROOT, build.OUT


def git(*a, kontrol=True):
    return subprocess.run(["git", *a], cwd=ROOT, check=kontrol, capture_output=True, text=True, encoding="utf-8").stdout.strip()


def indir(url):
    istek = urllib.request.Request(url + f"?v={int(time.time())}", headers={"User-Agent": "Mozilla/5.0", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(istek, timeout=20) as r:
        return r.read()


def adres(yol):
    yol = yol.removeprefix("docs/")
    return f"{DOMAIN}/" + yol.removesuffix("index.html")


def main():
    mesaj = " ".join(sys.argv[1:]) or "Site güncellendi"
    build.main(sessiz=True)
    git("add", "-A")
    degisen = [y for y in git("-c", "core.quotepath=off", "diff", "--cached", "--name-only", "--diff-filter=AM").splitlines()
               if y.startswith("docs/") and y.endswith("index.html")]
    if git("diff", "--cached", "--name-only"):
        git("commit", "-m", mesaj)
    git("push", "origin", "main")
    print("Gönderildi, canlıya çıkması bekleniyor…")

    ozet = lambda b: hashlib.sha256(b.replace(b"\r\n", b"\n")).hexdigest()
    sayfalar = [p for p in OUT.rglob("*.html") if p.name == "index.html"]
    for _ in range(40):
        eski = []
        for p in sayfalar:
            yol = "docs/" + p.relative_to(OUT).as_posix()
            try:
                if ozet(indir(adres(yol))) != ozet(p.read_bytes()):
                    eski.append(yol)
            except OSError as h:
                eski.append(f"{yol} ({h})")
        if not eski:
            break
        time.sleep(15)
    else:
        print("Şu sayfalar henüz güncel değil:", *eski, sep="\n  ")
        return 1
    print(f"{len(sayfalar)} sayfanın tamamı canlıda ve güncel: {DOMAIN}/")

    if degisen:  # IndexNow: Bing, Yandex ve ortakları (Google kullanmaz)
        veri = json.dumps({"host": DOMAIN.split("//")[1], "key": SITE["indexnow"], "keyLocation": f"{DOMAIN}/{SITE['indexnow']}.txt",
                           "urlList": [adres(y) for y in degisen]}).encode()
        istek = urllib.request.Request("https://api.indexnow.org/indexnow", veri, {"Content-Type": "application/json; charset=utf-8"})
        try:
            with urllib.request.urlopen(istek, timeout=30) as r:
                print(f"IndexNow: {len(degisen)} adres bildirildi (yanıt {r.status})")
        except OSError as h:
            print("IndexNow bildirimi olmadı:", h)
    return 0


if __name__ == "__main__":
    sys.exit(main())
