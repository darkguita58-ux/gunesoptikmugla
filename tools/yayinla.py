"""Siteyi derler, GitHub'a gönderir, canlıda kontrol eder ve arama motorlarına haber verir.

Kullanım:  python tools/yayinla.py "Ne değişti"

Bilgisayarda kayıtlı GitHub girişini kullanır; içinde şifre ya da anahtar yoktur.
"""
import hashlib
import json
import re
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone

import build

SITE, DOMAIN, ROOT, OUT = build.SITE, build.DOMAIN, build.ROOT, build.OUT
YOLLAR = ("src", "docs", "tools", "kopru")


def git(*a, kontrol=True):
    return subprocess.run(["git", *a], cwd=ROOT, check=kontrol, capture_output=True, text=True, encoding="utf-8").stdout.strip()


def indir(url):
    istek = urllib.request.Request(url + f"?v={int(time.time())}", headers={"User-Agent": "Mozilla/5.0", "Cache-Control": "no-cache"})
    with urllib.request.urlopen(istek, timeout=20) as r:
        return r.read()


def adres(yol):
    yol = yol.removeprefix("docs/")
    return f"{DOMAIN}/" + yol.removesuffix("index.html")


def icerik(html):
    """Önbellek sürümü veya alt bilgideki yıl tek başına bir sayfayı güncellemez."""
    parcalar = re.findall(
        r'<title>.*?</title>|<meta name="description"[^>]*>|<main\b.*?</main>|'
        r'<script type="application/ld\+json">.*?</script>', html, re.S)
    return re.sub(r'\?v=[a-zA-Z0-9_-]+', '', '\n'.join(parcalar)).strip()


def harita_tarihleri():
    """Son kayıtla karşılaştır. Yalnızca gerçekten değişen sayfalara yayın zamanı ekle."""
    harita = OUT / 'sitemap.xml'
    eski = git('show', 'HEAD:docs/sitemap.xml', kontrol=False)
    kalip = r'(<loc>([^<]+)</loc><lastmod>)([^<]+)(</lastmod>)'
    tarihler = {url: tarih for _, url, tarih, _ in re.findall(kalip, eski)}
    zaman = datetime.now(timezone(timedelta(hours=3))).isoformat(timespec='seconds')
    def tarih(m):
        bas, url, _, son = m.groups()
        if not url.startswith(DOMAIN + '/') or not re.fullmatch(r'/(?:[a-z0-9-]+/)*', url[len(DOMAIN):]):
            raise ValueError('Beklenmeyen site haritası adresi')
        yol = url[len(DOMAIN)+1:] + 'index.html'
        onceki = git('show', 'HEAD:docs/' + yol, kontrol=False) if url in tarihler else ''
        yeni = (OUT / yol).read_text(encoding='utf-8')
        ayni = onceki and icerik(onceki) == icerik(yeni)
        return bas + (tarihler[url] if ayni else zaman) + son
    xml = re.sub(kalip, tarih, harita.read_text(encoding='utf-8'))
    harita.write_text(xml, encoding='utf-8')


def google_bildir():
    try:
        sonuc = subprocess.run(['node', 'tools/google-sitemap.mjs', '--submit'], cwd=ROOT, timeout=85)
        if sonuc.returncode:
            print('Site yayında. Google gönderimini yeniden denemek için node tools/google-sitemap.mjs --submit')
    except (OSError, subprocess.TimeoutExpired):
        print('Google site haritası gönderimi doğrulanamadı.')


def eklenenler():
    yollar = git("diff", "--cached", "--name-only", "--no-renames", "-z").split("\0")
    for yol in filter(None, yollar):
        kok, _, kalan = yol.partition("/")
        if kok not in YOLLAR or not kalan or any(map(build.gizli, kalan.split("/"))):
            raise ValueError(f"Yayın kapsamı dışında hazırlanmış dosya: {yol}")
    return any(yollar)


def main():
    mesaj = " ".join(sys.argv[1:]) or "Site güncellendi"
    eklenenler()
    build.main(sessiz=True)
    harita_tarihleri()
    yollar = [k for k in YOLLAR if (ROOT / k).is_dir() or git("ls-files", "--", k)]
    git("add", "-A", "--", *yollar)
    degisen = [y for y in git("-c", "core.quotepath=off", "diff", "--cached", "--name-only", "--diff-filter=AM").splitlines()
               if y.startswith("docs/") and y.endswith("index.html")]
    if eklenenler():
        git("commit", "-m", mesaj)
    git("push", "origin", "main")
    print("Gönderildi, canlıya çıkması bekleniyor…")

    ozet = lambda b: hashlib.sha256(b.replace(b"\r\n", b"\n")).hexdigest()
    sayfalar = [p for p in OUT.rglob("*.html") if p.name == "index.html"]
    belgeler = sayfalar + [OUT / "sitemap.xml", OUT / "404.html"]
    belgeler.extend(p for p in (OUT / "assets").rglob("*") if p.suffix in (".css", ".js") and p.is_file())
    for _ in range(40):
        eski = []
        for p in belgeler:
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
        print("Şu dosyalar henüz güncel değil:", *eski, sep="\n  ")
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
    google_bildir()
    return 0


if __name__ == "__main__":
    sys.exit(main())
