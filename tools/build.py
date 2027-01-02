"""Güneş Optik sitesini derler: src/ -> docs/

Kullanım:  python tools/build.py

- src/site.json         : işletme ve şube bilgileri (adres, telefon, saatler)
- src/partials/*.html   : her sayfada ortak parçalar (üst menü, alt bilgi, WhatsApp paneli)
- src/pages/*.html      : sayfalar. Başlarındaki --- {json} --- bloğu sayfa bilgisidir.
- src/pages/_sube.html  : şube sayfası kalıbı, her şube için ayrı sayfa üretilir.
- src/assets/           : CSS, JS ve görseller, olduğu gibi kopyalanır.

Çıktı docs/ klasörüne yazılır; GitHub Pages bu klasörden yayınlanır.
"""
from __future__ import annotations

import hashlib
from datetime import datetime, timedelta, timezone
import html
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
import json
import re
import shutil
import sys
import time
from pathlib import Path
from uuid import uuid4

for _akis in (sys.stdout, sys.stderr):  # Windows konsolunda Türkçe karakterler
    if hasattr(_akis, "reconfigure"):
        _akis.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
OUT = ROOT / "docs"
TASLAK = ROOT / "taslak"      # onaylanmamış sayfalar: depoya ve yayına girmez, yalnızca önizlemede görünür
ONIZLEME = ROOT / "onizleme"  # tools/serve.py çıktısı
_taslakla = False

SITE = json.loads((SRC / "site.json").read_text("utf-8"))
DOMAIN = SITE["domain"].rstrip("/")
YEAR = datetime.now(timezone(timedelta(hours=3))).year

DAYS = [
    ("mon", "Pazartesi", "Monday"),
    ("tue", "Salı", "Tuesday"),
    ("wed", "Çarşamba", "Wednesday"),
    ("thu", "Perşembe", "Thursday"),
    ("fri", "Cuma", "Friday"),
    ("sat", "Cumartesi", "Saturday"),
    ("sun", "Pazar", "Sunday"),
]

TOKEN = re.compile(r"\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}")


def esc(s: str) -> str:
    return html.escape(str(s), quote=True)


def render(text: str, ctx: dict, where: str) -> str:
    def repl(m: re.Match) -> str:
        key = m.group(1)
        if key not in ctx:
            if key.startswith("inc_"):
                # Henüz yazılmamış parça: sayfayı bozma, uyar
                print(f"  uyarı: {where}: src/parcalar/{key[4:].replace('_', '-')}.html yok", file=sys.stderr)
                return f"<!-- eksik parça: {key[4:]} -->"
            raise KeyError(f"{where}: bilinmeyen anahtar {{{{{key}}}}}")
        return str(ctx[key])

    # İç içe parçalar için iki tur
    for _ in range(3):
        new = TOKEN.sub(repl, text)
        if new == text:
            break
        text = new
    return text


def read_page(path: Path) -> tuple[dict, str]:
    raw = path.read_text("utf-8")
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", raw, re.S)
    if not m:
        raise ValueError(f"{path.name}: sayfa bilgisi (--- {{...}} ---) yok")
    meta = json.loads(m.group(1))
    body = raw[m.end():]
    if not body.strip():
        raise ValueError(f"{path.name}: sayfa içeriği boş")
    return meta, body


def partial(name: str) -> str:
    return (SRC / "partials" / name).read_text("utf-8")


# ---------------------------------------------------------------- şube blokları

def branch_url(b: dict) -> str:
    return f"subeler/{b['id']}/"


def maps_place(b: dict) -> str:
    return f"https://www.google.com/maps/search/?api=1&query={b['lat']},{b['lng']}&query_place_id={b['placeId']}"


def maps_dir(b: dict) -> str:
    return f"https://www.google.com/maps/dir/?api=1&destination={b['lat']},{b['lng']}&destination_place_id={b['placeId']}"


def apple_maps(b: dict) -> str:
    return f"https://maps.apple.com/directions?destination={b['lat']},{b['lng']}"


def route_rows(root: str) -> str:
    return "".join(
        f'<li data-sube="{esc(b["id"])}"><div><a href="{root}{branch_url(b)}">{esc(b["area"])}</a>'
        f'<span class="plan-saat"></span></div>'
        f'<a class="baglanti" href="{esc(maps_dir(b))}" aria-label="{esc(b["area"])} için yol tarifi" '
        f'target="_blank" rel="noopener noreferrer">Yol tarifi</a></li>'
        for b in SITE["branches"]
    )


def review_url(b: dict) -> str:
    return f"https://search.google.com/local/writereview?placeid={b['placeId']}"


def full_address(b: dict) -> str:
    return f"{b['neighborhood']} {b['street']}, {b['postal']} {b['district']} / {b['city']}"


def weekdays(b: dict, label: str) -> list:
    """Hafta içi aynı saatleri tek satırda toplar."""
    week = [b["hours"][d] for d, _, _ in DAYS[:5]]
    if all(w == week[0] for w in week):
        return [(label, week[0])]
    return [(tr, b["hours"][d]) for d, tr, _ in DAYS[:5]]


def hours_rows(b: dict) -> str:
    rows = weekdays(b, "Pazartesi – Cuma")
    rows.append(("Cumartesi", b["hours"]["sat"]))
    rows.append(("Pazar", b["hours"]["sun"]))
    out = []
    for label, h in rows:
        val = f"{h[0]} – {h[1]}" if h else "Kapalı"
        out.append(f'<tr><th scope="row">{label}</th><td>{val}</td></tr>')
    return '<table class="saatler">' + "".join(out) + "</table>"


def hours_compact(b: dict) -> str:
    rows = weekdays(b, "Hafta içi")
    rows.append(("cumartesi", b["hours"]["sat"]))
    if b["hours"]["sun"]:
        rows.append(("pazar", b["hours"]["sun"]))
    return ", ".join(f"{label} {h[0]}–{h[1]}" if h else f"{label} kapalı" for label, h in rows)


def saturday_summary(branches: list[dict]) -> str:
    """Arama açıklamasında en geç kapanan şubeyi önce göster."""
    def closing(b):
        sat = b["hours"]["sat"]
        return sat[1] if sat else ""

    ordered = sorted(branches, key=closing, reverse=True)
    if not any(map(closing, ordered)):
        return "Cumartesi tüm şubelerimiz kapalıdır."
    entries = [b["area"] + " " + ("–".join(b["hours"]["sat"]) if closing(b) else "kapalı") for b in ordered]
    return "Cumartesi günü " + ", ".join(entries) + "."


def saturday_last(branches: list[dict], root: str) -> str:
    opened = [b for b in branches if b["hours"]["sat"]]
    if not opened:
        return "Cumartesi tüm şubelerimiz kapalıdır."
    close = max(b["hours"]["sat"][1] for b in opened)
    last = [b for b in opened if b["hours"]["sat"][1] == close]
    if len(last) != 1:
        return f"Cumartesi günü en geç kapanış saati {esc(close)}."
    branch = last[0]
    return (f'En geç kapanan şubemiz <a href="{root}{branch_url(branch)}#saatler">'
            f'{esc(branch["area"])}</a>. Cumartesi burada '
            f'<strong class="saat-araligi">{"–".join(branch["hours"]["sat"])}</strong> saatleri arasında hizmet veriyoruz.')


def status_span(b: dict) -> str:
    return f'<span class="durum" data-durum="{b["id"]}" aria-live="polite"></span>'


def hat(root: str) -> str:
    """Ana sayfa ve şubeler sayfasındaki 'hat' görünümü: 3 şube kuzeyden güneye."""
    items = []
    for b in SITE["branches"]:
        items.append(f"""
      <li class="hat-durak">
        <span class="hat-nokta" aria-hidden="true"><span>{b['no']}</span></span>
        <div class="hat-icerik">
          <h3><a href="{root}{branch_url(b)}">{esc(b['label'])}</a> <span class="hat-semt">{esc(b['area'])}</span></h3>
          <p class="hat-yer">{esc(b['short'])}</p>
          <p class="hat-saat">{status_span(b)}</p>
          <p class="hat-eylem">
            <a class="baglanti" href="tel:{b['tel']}">{esc(b['phone'])}</a>
            <a class="baglanti" href="{maps_dir(b)}" target="_blank" rel="noopener noreferrer">Yol tarifi</a>
          </p>
        </div>
      </li>""")
    return f"""<ol class="hat" aria-label="Şubelerimiz, kuzeyden güneye">{''.join(items)}
    </ol>"""


def sube_kartlari(root: str) -> str:
    """Fotoğraflı üç şube kartı: ana sayfa, şubeler, hakkımızda, iletişim."""
    out = []
    for b in SITE["branches"]:
        out.append(f"""
    <li class="sube-kart" data-magaza="{esc(b["id"])}">
      <a class="sube-foto" href="{root}{branch_url(b)}" tabindex="-1"><img src="{root}assets/foto/sube-{b['no']}.webp" srcset="{root}assets/foto/sube-{b['no']}-640.webp 640w, {root}assets/foto/sube-{b['no']}.webp 1200w" sizes="(max-width: 760px) 92vw, 380px" width="1200" height="800" alt="{esc(b['label'])} mağazasının dış cephesi, {esc(b['area'])}" loading="lazy" decoding="async"></a>
      <div class="sube-ic">
        <h3><a href="{root}{branch_url(b)}">{esc(b['label'])} <span class="hat-semt">{esc(b['area'])}</span></a></h3>
        <p class="sube-kisa">{esc(b['short'])}</p>
        <p class="sube-saat">{status_span(b)}<span>{esc(hours_compact(b))}</span></p>
        <div class="sube-eylem"><a class="dugme dugme-birincil" href="{esc(maps_dir(b))}" target="_blank" rel="noopener noreferrer">Yol tarifi</a><a class="dugme dugme-ikincil" href="tel:{b['tel']}">{esc(b['phone'])}</a></div>
      </div>
    </li>""")
    return f'<ul class="sube-kartlar">{"".join(out)}\n  </ul>'


def footer_branches(root: str) -> str:
    out = []
    for b in SITE["branches"]:
        out.append(f"""
        <div class="alt-sube">
          <h3><a href="{root}{branch_url(b)}">{esc(b['label'])}</a> <span>{esc(b['area'])}</span></h3>
          <p>{esc(full_address(b))}</p>
          <p><a href="tel:{b['tel']}">{esc(b['phone'])}</a></p>
          <p class="alt-saat">{esc(hours_compact(b))}</p>
        </div>""")
    return "".join(out)


def branch_data_json() -> str:
    data = [{"id": b["id"], "label": b["label"], "area": b["area"], "tel": b["tel"], "hours": b["hours"]} for b in SITE["branches"]]
    return json.dumps(data, ensure_ascii=False)


# ---------------------------------------------------------------- yapısal veri

def optician_ld(b: dict) -> dict:
    spec = []
    for d, _, en in DAYS:
        h = b["hours"][d]
        if h:
            spec.append({"@type": "OpeningHoursSpecification", "dayOfWeek": en, "opens": h[0] + ":00", "closes": h[1] + ":00"})
    return {
        "@type": "Optician",
        "@id": f"{DOMAIN}/{branch_url(b)}#sube",
        "name": b["googleName"],
        **({"alternateName": b["label"]} if b["label"] != b["googleName"] else {}),
        "url": f"{DOMAIN}/{branch_url(b)}",
        "telephone": b["tel"],
        "image": f"{DOMAIN}/assets/foto/sube-{b['no']}.webp",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": f"{b['neighborhood']} {b['street']}",
            "addressLocality": b["district"],
            "addressRegion": b["city"],
            "postalCode": b["postal"],
            "addressCountry": "TR",
        },
        "geo": {"@type": "GeoCoordinates", "latitude": b["lat"], "longitude": b["lng"]},
        "hasMap": f"https://maps.google.com/?cid={b['cid']}",
        "openingHoursSpecification": spec,
        "description": b["where"],
        "parentOrganization": {"@id": f"{DOMAIN}/#isletme"},
    }


def org_ld() -> dict:
    return {
        "@type": "Organization",
        "@id": f"{DOMAIN}/#isletme",
        "name": SITE["name"],
        "url": f"{DOMAIN}/",
        "logo": f"{DOMAIN}/assets/img/logo.svg",
        "foundingDate": str(SITE["founded"]),
        "founder": {"@type": "Person", "name": SITE["founder"]},
        "email": SITE["email"],
        "areaServed": "Muğla",
        "subOrganization": [{"@id": f"{DOMAIN}/{branch_url(b)}#sube"} for b in SITE["branches"]],
    }


def jsonld(kind: str, branch: dict | None = None, meta: dict | None = None) -> str:
    graph = [org_ld()]
    if meta and meta.get("path") == "/":
        graph.append({"@type": "WebSite", "@id": f"{DOMAIN}/#site", "name": SITE["name"], "alternateName": "Güneş Optik Muğla",
                      "url": f"{DOMAIN}/", "inLanguage": "tr", "publisher": {"@id": f"{DOMAIN}/#isletme"}})
    if kind == "all":
        graph += [optician_ld(b) for b in SITE["branches"]]
    elif kind == "branch" and branch:
        entity = optician_ld(branch)
        graph.append(entity)
        graph.append({"@type": "WebPage", "@id": entity["url"] + "#sayfa",
                      "url": entity["url"], "inLanguage": "tr", "mainEntity": {"@id": entity["@id"]},
                      "name": meta["title"], "description": meta["description"],
                      "isPartOf": {"@id": DOMAIN + "/#site"},
                      "publisher": {"@id": DOMAIN + "/#isletme"},
                      **({"dateModified": meta["updated"]} if meta.get("updated") else {}),
                      "primaryImageOfPage": {"@type": "ImageObject", "contentUrl": entity["image"]}})
    if meta and not branch and not meta.get("noindex"):
        url = DOMAIN + meta["path"]
        graph.append({"@type": "WebPage", "@id": url + "#sayfa", "url": url,
                      "isPartOf": {"@id": DOMAIN + "/#site"}, "publisher": {"@id": DOMAIN + "/#isletme"},
                      "name": meta["title"], "description": meta["description"], "inLanguage": "tr",
                      **({"dateModified": meta["updated"]} if meta.get("updated") else {})})
        if meta.get("mainImage"):
            image = meta["mainImage"]
            if not re.fullmatch(r"assets/(foto|img)/[a-zA-Z0-9_/-]+\.(webp|svg|jpg|png)", image) or not (OUT / image).is_file():
                raise ValueError(f"Sayfa görseli bulunamadı: {image}")
            graph[-1]["primaryImageOfPage"] = {"@type": "ImageObject", "contentUrl": DOMAIN + "/" + image}
    guide = {"/rehber/": "Gözlük rehberi", "/gozluk-onarimi/": "Çerçeve ve onarım",
             "/ziyaret-kartlari/": "Ziyaret kartları", "/camlar/gunes-gozlugu-etiketi/": "Güneş gözlüğü etiketi"}
    if branch or (meta and (meta.get("kirinti") or meta.get("path") in guide)):
        if branch:
            yol = [("Ana sayfa", "/"), ("Şubeler", "/subeler/"), (branch["area"], "/" + branch_url(branch))]
        else:
            path = meta["path"]
            yol = [("Ana sayfa", "/")]
            if path.startswith("/camlar/"):
                yol.append(("Camlar", "/camlar/"))
            elif path in guide and path != "/rehber/":
                yol.append(("Gözlük rehberi", "/rehber/"))
            yol.append((meta.get("kirinti") or guide[path], path))
        graph.append({"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i, "name": ad, "item": DOMAIN + u} for i, (ad, u) in enumerate(yol, 1)]})
    if meta and meta.get("sss"):
        graph.append({"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in meta["sss"]]})
    data = {"@context": "https://schema.org", "@graph": graph}
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False) + "</script>"


# ---------------------------------------------------------------- sayfa üretimi

NAV = ["anasayfa", "camlar", "cerceve", "rehber", "subeler", "hakkimizda", "iletisim"]


def out_file(path: str) -> Path:
    if not re.fullmatch(r"/(?:[a-z0-9-]+/)*(?:[a-z0-9-]+\.html)?", path):
        raise ValueError(f"Geçersiz sayfa yolu: {path}")
    if path.endswith(".html"):
        return OUT / path.lstrip("/")
    return OUT / path.strip("/") / "index.html" if path != "/" else OUT / "index.html"


def root_prefix(path: str) -> str:
    if path.endswith(".html"):
        depth = path.strip("/").count("/")
    else:
        depth = len([p for p in path.strip("/").split("/") if p])
    return "../" * depth


def kesme_isareti(html):
    """Görünen metindeki düz kesme işaretini (') tipografik olana (’) çevirir."""
    parcalar = re.split(r"(<script\b.*?</script>|<style\b.*?</style>|<!--.*?-->|<[^>]+>)", html, flags=re.S)
    return "".join(p if p.startswith("<") else re.sub(r"(?<=\w)(?:'|&#x27;|&#39;)(?=\w)", "’", p) for p in parcalar)


def versioned(root: str, path: str) -> str:
    """Aynı içerik aynı URL'yi alır, yeni JS ve CSS eski CDN kopyalarına takılmaz."""
    path = "assets/" + path
    digest = hashlib.sha256((OUT / path).read_bytes()).hexdigest()[:12]
    return f"{root}{path}?v={digest}"


def build_page(meta: dict, body: str, extra: dict | None = None, where: str = "") -> tuple[Path, str]:
    path = meta["path"]
    root = root_prefix(path)
    if "%saturday%" in meta["description"]:
        meta = {**meta, "description": meta["description"].replace("%saturday%", saturday_summary(SITE["branches"]))}
    if path == "/404.html":
        root = "/"  # 404 her derinlikte gösterilir; mutlak yol gerekir
    ctx = {
        "root": root,
        "title": esc(meta["title"]),
        "share_photo": f"{DOMAIN}/assets/foto/{meta.get('sharePhoto', 'paylasim.jpg')}",
        "icerik_kunyesi": (
            f'<p class="kap icerik-kunyesi">Güneş Optik Muğla &nbsp; / &nbsp; '
            f'<time datetime="{esc(meta["updated"])}">{esc(".".join(meta["updated"].split("-")[::-1]))}</time>'
            f' &nbsp; / &nbsp; <a href="{root}iletisim/">İçerikle ilgili iletişim</a></p>'
            if meta.get("nav") in ("camlar", "cerceve", "rehber") and meta.get("updated") else ""
        ),
        "description": esc(meta["description"]),
        "canonical": f"{DOMAIN}{path}" if path != "/404.html" else f"{DOMAIN}/",
        "robots": "noindex" if meta.get("noindex") else "index, follow, max-image-preview:large",
        "year": str(YEAR),
        "founded": str(SITE["founded"]),
        "years": str(YEAR - SITE["founded"]),
        "cumartesi_son": saturday_last(SITE["branches"], root),
        "pazar_notu": "Pazar günleri tüm şubelerimiz kapalıdır." if not any(
            b["hours"]["sun"] for b in SITE["branches"]) else "Pazar günleri için şubelerin çalışma saatlerini kontrol edin.",
        "whatsapp": SITE["whatsapp"],
        "whatsappDisplay": SITE["whatsappDisplay"],
        "email": SITE["email"],
        "hat": hat(root),
        "sube_kartlari": sube_kartlari(root),
        "footer_subeler": footer_branches(root),
        "sube_verisi": branch_data_json(),
        "jsonld": jsonld(meta.get("jsonld", "org"), meta=meta),
        "site_stylesheet": versioned(root, "css/site.css"),
        "site_script": versioned(root, "js/site.js"),
        "count_script": versioned(root, "js/olcum.js"),
        "page_scripts": "".join(
            f'<script src="{versioned(root, "js/" + s)}" defer></script>' for s in meta.get("scripts", [])
        ),
        "page_styles": "".join(
            f'<link rel="stylesheet" href="{versioned(root, "css/" + s)}">' for s in meta.get("styles", [])
        ),
        "body_class": meta.get("bodyClass", ""),
    }
    # src/parcalar/ad-soyad.html  ->  {{inc_ad_soyad}}
    parcalar = SRC / "parcalar"
    if parcalar.exists():
        for p in parcalar.glob("*.html"):
            ctx["inc_" + p.stem.replace("-", "_")] = p.read_text("utf-8")
    for n in NAV:
        ctx[f"nav_{n}"] = ' aria-current="page"' if meta.get("nav") == n else ""
    for b in SITE["branches"]:
        p = f"b{b['no']}_"
        ctx[p + "url"] = root + branch_url(b)
        ctx[p + "label"] = esc(b["label"])
        ctx[p + "area"] = esc(b["area"])
        ctx[p + "phone"] = esc(b["phone"])
        ctx[p + "tel"] = b["tel"]
        ctx[p + "dir"] = esc(maps_dir(b))
        ctx[p + "durum"] = status_span(b)
        sat = b["hours"]["sat"]
        week = [b["hours"][d] for d, _, _ in DAYS[:5]]
        ctx[p + "kapanis"] = week[0][1] if week[0] and all(h == week[0] for h in week) else "güne göre değişir"
        ctx[p + "cumartesi"] = "–".join(sat) if sat else "Kapalı"
        ctx[p + "saatler"] = esc(hours_compact(b))
    ctx["rota_satirlari"] = route_rows(root)
    ctx["nav_taslaklar"] = ""
    if _taslakla:
        for f in sorted((TASLAK / "pages").glob("*.html")):
            m, _ = read_page(f)
            if m.get("menu"):
                secili = ' aria-current="page"' if m["path"] == path else ""
                ctx["nav_taslaklar"] += f'<li><a href="{root}{m["path"].lstrip("/")}"{secili}>{esc(m["menu"])}</a></li>'
    if extra:
        ctx.update(extra)
    page = (
        partial("head.html")
        + partial("header.html")
        + body
        + partial("footer.html")
    )
    return out_file(path), kesme_isareti(render(page, ctx, where))


class PageImages(HTMLParser):
    """Yalnızca sayfadaki açıklamalı içerik görsellerini site haritasına alır."""
    def __init__(self, page_url: str):
        super().__init__()
        self.page_url = page_url
        self.urls = {}
        self.in_main = False

    def handle_endtag(self, tag):
        if tag == "main":
            self.in_main = False

    def handle_starttag(self, tag, attrs):
        if tag == "main":
            self.in_main = True
        if not self.in_main or tag != "img":
            return
        a = dict(attrs)
        if not a.get("alt", "").strip() or not a.get("src") or a.get("aria-hidden") == "true":
            return
        url = urljoin(self.page_url, a["src"])
        if url.endswith(("-bulanik.webp", "-parlak.webp")):
            return
        if not url.startswith((DOMAIN + "/assets/foto/", DOMAIN + "/assets/img/")):
            return
        path = urlsplit(url).path
        if not (OUT / path.lstrip("/")).is_file():
            raise FileNotFoundError(f"{self.page_url} içinde eksik görsel {path}")
        self.urls[DOMAIN + path] = None


def gizli(ad: str) -> bool:
    return (ad.startswith(".") and ad != ".nojekyll") or ad.lower().endswith((".env", ".key"))


def dosya_kontrol(kok: Path) -> None:
    for p in kok.rglob("*"):
        if gizli(p.name) or p.is_symlink() or (p.name == ".nojekyll" and p.is_dir()):
            raise ValueError(f"Yayına uygun olmayan dosya veya dizin: {p}")


def dogrula(written: list[Path]) -> None:
    yollar = {"/", "/iletisim/", "/subeler/", "/subeler/orhaniye/",
              "/subeler/emirbeyazit/", "/subeler/kotekli/"}
    harita = (OUT / "sitemap.xml").read_text("utf-8")
    for yol in yollar:
        if out_file(yol) not in written or f"<loc>{DOMAIN}{yol}</loc>" not in harita:
            raise ValueError(f"Zorunlu sayfa eksik: {yol}")
    if OUT / "404.html" not in written or len(written) != len(set(written)):
        raise ValueError("404 sayfası eksik veya aynı yola birden çok sayfa yazıldı.")
    for ad in ("robots.txt", "favicon.ico", "site.webmanifest", "BingSiteAuth.xml",
               "google8aa993c2910671c5.html", f"{SITE['indexnow']}.txt",
               "assets/css/site.css", "assets/js/site.js", "assets/js/olcum.js",
               "assets/img/favicon.svg", "assets/img/ikon-yazili-192.png", "assets/img/ikon-telefon.png",
               "assets/yazi/bitter-latin.woff2", "assets/yazi/figtree-latin.woff2", "assets/foto/paylasim.jpg"):
        p = OUT / ad
        if not p.is_file() or not p.stat().st_size:
            raise ValueError(f"Zorunlu dosya eksik veya boş: {ad}")
    dosya_kontrol(OUT)


def derle(onizleme: bool) -> list[Path]:
    dosya_kontrol(SRC)
    if onizleme:
        dosya_kontrol(TASLAK)
    OUT.mkdir()
    shutil.copytree(SRC / "assets", OUT / "assets", dirs_exist_ok=True)
    if onizleme and (TASLAK / "assets").exists():
        shutil.copytree(TASLAK / "assets", OUT / "assets", dirs_exist_ok=True)
    if (SRC / "kok").exists():  # arama motoru doğrulama dosyaları; silinirse doğrulama düşer
        shutil.copytree(SRC / "kok", OUT, dirs_exist_ok=True)

    written = []
    dates = {}
    sayfalar = sorted((SRC / "pages").glob("*.html"))
    if onizleme:
        sayfalar += sorted((TASLAK / "pages").glob("*.html"))
    for f in sayfalar:
        meta, body = read_page(f)
        if f.name == "_sube.html":
            for b in SITE["branches"]:
                m = dict(meta)
                m["path"] = f"/{branch_url(b)}"
                m["title"] = b.get("pageTitle") or meta["title"].replace("%label%", b["label"]).replace("%area%", b["area"])
                m["sharePhoto"] = f"sube-{b['no']}.webp"
                m["description"] = (
                    meta["description"].replace("%label%", b["label"]).replace("%area%", b["area"])
                    .replace("%short%", b["short"]).replace("%phone%", b["phone"])
                    .replace("%hours%", hours_compact(b))
                )
                others = [o for o in SITE["branches"] if o["id"] != b["id"]]
                extra = {
                    "s_id": esc(b["id"]),
                    "s_label": esc(b["label"]),
                    "s_area": esc(b["area"]),
                    "s_no": str(b["no"]),
                    "s_where": esc(b["where"]),
                    "s_kisa": esc(b["short"]),
                    "s_note": esc(b["note"]),
                    "s_ziyaret": (SRC / "parcalar" / f"ulasim-{b['id']}.html").read_text("utf-8"),
                    "s_address": esc(full_address(b)),
                    "s_phone": esc(b["phone"]),
                    "s_tel": b["tel"],
                    "s_durum": status_span(b),
                    "s_saatler": hours_rows(b),
                    "s_dir": esc(maps_dir(b)),
                    "s_place": esc(maps_place(b)),
                    "s_apple": esc(apple_maps(b)),
                    "s_bing": esc(f"https://www.bing.com/maps/default.aspx?rtp=~pos.{b['lat']}_{b['lng']}"),
                    "s_yandex": esc(f"https://yandex.com.tr/maps/?mode=routes&rtext=~{b['lat']},{b['lng']}"),
                    "s_review": esc(review_url(b)),
                    "s_embed": esc(f"https://maps.google.com/maps?q={b['lat']},{b['lng']}&z=17&output=embed"),
                    "s_tabela": f'<img class="tabela-gorsel" src="{root_prefix(m["path"])}assets/img/tabela-{b["no"]}.svg" alt="{esc(b["label"])} tabelası" width="1200" height="300">',
                    "s_foto": f'<img src="{root_prefix(m["path"])}assets/foto/sube-{b["no"]}.webp" srcset="{root_prefix(m["path"])}assets/foto/sube-{b["no"]}-640.webp 640w, {root_prefix(m["path"])}assets/foto/sube-{b["no"]}.webp 1200w" sizes="(max-width:900px) 94vw, (max-width:1240px) 55vw, 680px" fetchpriority="high" width="1200" height="800" alt="{esc(b["label"])} {esc(b["area"])} mağazasının önü">',
                    "s_wa_text": esc(f"Merhaba, web sitenizden yazıyorum. {b['label']} ({b['area']}) hakkında bilgi almak istiyorum."),
                    "s_digerleri": "".join(
                        f'<li><a href="{root_prefix(m["path"])}{branch_url(o)}">{esc(o["label"])}</a> <span>{esc(o["area"])}, {esc(o["short"])}</span></li>'
                        for o in others
                    ),
                    "jsonld": jsonld("branch", b, m),
                }
                target, out = build_page(m, body, extra, f"{f.name}/{b['id']}")
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(out, "utf-8")
                written.append(target)
                dates[target] = m.get("updated", SITE["updated"])
            continue
        target, out = build_page(meta, body, None, f.name)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(out, "utf-8")
        written.append(target)
        dates[target] = meta.get("updated", SITE["updated"])

    # site haritası ve robots.txt
    urls = []
    for t in written:
        rel = t.relative_to(OUT).as_posix()
        if rel == "404.html":
            continue
        loc = "/" + rel.removesuffix("index.html")
        content = t.read_text("utf-8")
        if '<meta name="robots" content="noindex' in content:
            continue
        images = PageImages(DOMAIN + loc)
        images.feed(content)
        images.close()
        tags = "".join(f"\n    <image:image><image:loc>{esc(url)}</image:loc></image:image>" for url in images.urls)
        urls.append(f"  <url><loc>{DOMAIN}{loc}</loc><lastmod>{dates[t]}</lastmod>{tags}\n  </url>")
    (OUT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + "\n".join(urls) + "\n</urlset>\n",
        "utf-8",
    )
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {DOMAIN}/sitemap.xml\n", "utf-8")
    (OUT / ".nojekyll").write_text("", "utf-8")
    # Alan adı kopru/ içindeki Cloudflare Worker ile bağlı; bu yüzden CNAME dosyası yazılmaz.
    # IndexNow (Bing, Yandex) doğrulama dosyası (gizli değildir)
    (OUT / f"{SITE['indexnow']}.txt").write_text(SITE["indexnow"], "utf-8")

    dogrula(written)
    return [t.relative_to(OUT) for t in written]


def tasi(kaynak: Path, hedef: Path) -> None:
    # Windows'ta açık dosyalar dizinin taşınmasını kısa süre engelleyebilir.
    for deneme in range(6):
        try:
            kaynak.rename(hedef)
            return
        except PermissionError:
            if deneme == 5:
                raise
            time.sleep(0.1 * (deneme + 1))


def main(temiz: bool = True, sessiz: bool = False, onizleme: bool = False) -> int:
    # serve.py ile uyumluluk için temiz parametresi korunur. İki çıktı da baştan üretilir.
    global OUT, _taslakla
    hedef = ONIZLEME if onizleme else ROOT / "docs"
    gecici = ROOT / f".derleme-{uuid4().hex}"
    gecici.mkdir()
    eski = gecici / "eski"
    OUT, _taslakla = gecici / "yeni", onizleme
    tamam = False
    try:
        yazilan = derle(onizleme)
        if hedef.exists():
            tasi(hedef, eski)
        try:
            tasi(OUT, hedef)
            tamam = True
        except BaseException:
            if eski.exists():
                tasi(eski, hedef)
            raise
    finally:
        OUT = hedef
        if not tamam and eski.exists():
            print(f"Önceki çıktı kurtarma için saklandı: {eski}", file=sys.stderr)
        else:
            try:
                shutil.rmtree(gecici)
            except OSError:
                print(f"Geçici klasör temizlenemedi: {gecici}", file=sys.stderr)
    if not sessiz:
        for t in yazilan:
            print("yazıldı:", (hedef / t).relative_to(ROOT).as_posix())
    return 0


if __name__ == "__main__":
    sys.exit(main())
