// gunesoptikmugla.com -> GitHub Pages köprüsü. Site dosyaları GitHub'da durur;
// Market dosyaları GitHub'a yazılmaz. Ayrı hizmet yalnızca bu köprüden çağrılır.
const KAYNAK = "https://darkguita58-ux.github.io/gunesoptikmugla";
const ALAN = "gunesoptikmugla.com";

// Sabit değerler dışında hiçbir istemci verisi ölçüm kaydına taşınmaz.
const EYLEM = new Set(["telefon", "rota", "whatsapp", "panel", "rehber", "kontrol"]);
const SUBE = new Set(["orhaniye", "emirbeyazit", "kotekli", "genel"]);

async function say(istek, u, env) {
  const yanit = status => new Response(null, { status, headers: {
    "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Allow": "POST"
  }});
  if (istek.method !== "POST") return yanit(405);
  if (istek.headers.get("origin") !== u.origin ||
      (istek.headers.get("sec-fetch-site") || "same-origin") !== "same-origin" ||
      istek.headers.get("x-go-onay") !== "1") return yanit(403);
  const tur = istek.headers.get("x-go-tur");
  const sube = istek.headers.get("x-go-sube");
  if (!EYLEM.has(tur) || !SUBE.has(sube) || u.search) return yanit(400);
  if (Number(istek.headers.get("content-length") || 0) !== 0) return yanit(400);
  // Workers, boş POST için de bir ReadableStream oluşturabilir.
  if (istek.body) {
    const reader = istek.body.getReader();
    if (!(await reader.read()).done) { await reader.cancel(); return yanit(400); }
  }
  if (!env.ETKILESIM) return yanit(503);
  env.ETKILESIM.writeDataPoint({ indexes: [sube], blobs: [tur, sube] });
  return yanit(204);
}

// Durum yalnızca özel hizmet bağlantısından okunur. Hata durumunda
// mağaza kapalı kalır, tanıtım sayfaları çalışmaya devam eder.
async function marketAcik(env) {
  if (!env.MARKET || !env.KATALOG) return false;
  try {
    const r = await env.KATALOG.fetch("https://catalog.internal.invalid/internal/publication", {
      method:"HEAD", redirect:"manual", signal:AbortSignal.timeout(1800)
    });
    return r.ok && r.headers.get("x-go-market") === "on";
  } catch { return false; }
}

function marketYolu(yol) {
  return /^\/(?:market|shared|media|api)(?:\/|$)/i.test(yol);
}

// Yönetim verisi, oturum ve yazma istekleri yalnızca özel katalog hizmetine gider.
// İstemciden gelen durum ve kaynak başlıklarına güvenilmez.
async function yonetim(istek, u, env) {
  const h = {"Cache-Control":"no-store, private, no-transform", "X-Robots-Tag":"noindex, nofollow, noarchive"};
  if (u.pathname === "/yonetim") return new Response(null, {status:302,headers:{...h,location:"/yonetim/"}});
  if (!env.KATALOG || u.pathname.includes("%") || u.pathname.includes("//") ||
      !["GET","POST","HEAD","PUT","DELETE"].includes(istek.method))
    return new Response(null, {status:404,headers:h});
  const headers = new Headers();
  for (const key of ["cookie","origin","sec-fetch-site","content-type","authorization","x-go-admin"]) {
    const v = istek.headers.get(key);
    if (v) headers.set(key,v);
  }
  headers.set("x-go-source",istek.headers.get("cf-connecting-ip") || "unknown");
  try {
    return await env.KATALOG.fetch("https://catalog.internal.invalid"+u.pathname+u.search, {
      method:istek.method,headers,body:istek.body,redirect:"manual"
    });
  } catch {return Response.json({error:"Yönetim hizmeti şu anda kullanılamıyor."},{status:503,headers:h});}
}

function magazaKaynak(env, yol, method) {
  if (yol === "/api/products" || yol.startsWith("/media/"))
    return env.KATALOG.fetch("https://catalog.internal.invalid"+yol, {
      method,redirect:"manual"
    });
  if (!/^\/(?:market|shared)\//.test(yol)) return new Response(null,{status:404});
  return env.MARKET.fetch("https://market.internal.invalid"+yol,{method,redirect:"manual"});
}

async function magaza(istek, u, env, acik) {
  const bilgi = {
    "Cache-Control": "private, no-store, no-transform",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "X-Content-Type-Options": "nosniff"
  };
  const kapat = (durum = 404) => new Response(null, { status: durum, headers: bilgi });
  if (!acik) {
    if (u.pathname === "/market/") {
      bilgi["X-GO-Market"] = "off";
      // Yalnızca durum sorgusunda iç hizmeti sınar. Dışarı dosya gövdesi çıkmaz.
      if (istek.method === "HEAD" && /^\?durum=[0-9a-f-]{36}$/.test(u.search)) {
        try {
          const durum = await Promise.all(["/market/", "/api/products"].map(async yol => {
            const r = await magazaKaynak(env,yol,"HEAD");
            return r.status === 200;
          }));
          bilgi["X-GO-Catalog"] = durum.every(Boolean) ? "ready" : "missing";
        } catch { bilgi["X-GO-Catalog"] = "missing"; }
      }
    }
    return kapat();
  }
  if (!["GET", "HEAD"].includes(istek.method)) return kapat(405);
  if (u.pathname === "/market" || u.pathname === "/market/index.html") {
    return new Response(null, {status: 302, headers: {...bilgi, location: "/market/" + u.search}});
  }
  if (u.pathname.includes("%") || u.pathname.includes("//")) return kapat();
  try {
    // Dışarıdan gelen yetki, çerez ve sorgu parametreleri iç hizmete taşınmaz.
    const cevap = await magazaKaynak(env,u.pathname,istek.method);
    if (cevap.status !== 200) return kapat(cevap.status === 404 ? 404 : 503);
    const yanit = new Response(cevap.body, cevap);
    for (const [ad, deger] of Object.entries(bilgi)) yanit.headers.set(ad, deger);
    if (u.pathname === "/market/") yanit.headers.set("X-GO-Market", "on");
    return yanit;
  } catch { return kapat(503); }
}

export default {
  async fetch(istek, env) {
    const u = new URL(istek.url);
    if (u.hostname !== ALAN || u.protocol !== "https:") {
      return Response.redirect(`https://${ALAN}${u.pathname}${u.search}`, 301);
    }
    if (/^\/yonetim(?:\/|$)/.test(u.pathname)) return yonetim(istek,u,env);
    if (marketYolu(u.pathname)) return magaza(istek,u,env,await marketAcik(env));
    if (u.pathname === "/_say") return say(istek, u, env);
    if (istek.method !== "GET" && istek.method !== "HEAD") {
      return new Response("Yalnızca okuma", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    // Statik sayfaları site haritasındaki tek adreste topla. Market ve yönetim
    // kendi yollarını yukarıda işler. Sorgu ve rehber filtreleri korunur.
    if (/^\/(?:[a-z0-9-]+\/)*index\.html$/.test(u.pathname)) {
      u.pathname = u.pathname.slice(0, -"index.html".length);
      return Response.redirect(u.href, 301);
    }
    const basliklar = new Headers();
    const belge = !/\.[a-z0-9]+$/i.test(u.pathname) || /\.html$/i.test(u.pathname);
    for (const b of ["accept", "if-none-match", "if-modified-since", "range"]) {
      if (belge && b === "range") continue;
      const v = istek.headers.get(b);
      if (v) basliklar.set(b, v);
    }
    const [y,acik] = await Promise.all([
      fetch(KAYNAK + u.pathname + u.search, { method: istek.method, headers: basliklar, redirect: "manual" }),
      belge && istek.method === "GET" ? marketAcik(env) : false
    ]);
    let cevap = new Response(y.body, y);
    // Market açıkken menü eklenir. Tarayıcıdaki eski kopya geçerli sayılmamalı.
    if (acik && y.status === 304) {
      for (const b of ["if-none-match", "if-modified-since"]) basliklar.delete(b);
      const tam = await fetch(KAYNAK + u.pathname + u.search, { headers: basliklar, redirect: "manual" });
      cevap = new Response(tam.body, tam);
    }
    const git = cevap.headers.get("location"); // /camlar -> /camlar/
    if (git) {
      const h = new URL(git, KAYNAK);
      cevap.headers.set("location", h.pathname.replace(/^\/gunesoptikmugla/, "") + h.search);
    }
    if (belge && cevap.status === 304 && !acik) {
      cevap.headers.set("cache-control", "no-cache, no-transform");
      cevap.headers.delete("expires");
    }
    if ((cevap.headers.get("content-type") || "").includes("text/html")) {
      // Sayfa her açılışta sunucuya sorulur, değişmediyse yeniden indirilmez.
      // Market açıkken menü eklendiği için hiç saklanmaz.
      cevap.headers.set("cache-control", acik ? "no-store, no-transform" : "no-cache, no-transform");
      cevap.headers.delete("expires");
      if (acik) for (const b of ["etag", "last-modified"]) cevap.headers.delete(b);
      if (acik && cevap.status === 200 && istek.method === "GET") {
        cevap.headers.delete("content-length");
        cevap = new HTMLRewriter()
          .on("#ana-menu ul", { element(e) {
            e.append('<li><a href="/market/" class="market-tab">Market</a></li>', {html:true});
          } })
          .on("head", { element(e) {
            e.append('<style>.ana-menu .market-tab{color:var(--kirmizi-koyu);font-weight:700}@media(min-width:1121px){.ana-menu a{padding-inline:.4rem}.ana-menu,.ust-ic{gap:.75rem}.yazi-buyuk .ana-menu a{padding-inline:.23rem}}</style>', {html:true});
          } })
          .transform(cevap);
      }
    }
    cevap.headers.set("x-content-type-options", "nosniff");
    cevap.headers.set("referrer-policy", "strict-origin-when-cross-origin");
    // no-transform Cloudflare'in sıkıştırmasını da kapatır; HTML'i burada sıkıştırıyoruz
    if (cevap.body && cevap.status === 200 && !cevap.headers.has("content-encoding") && istek.method === "GET" &&
        (cevap.headers.get("cache-control") || "").includes("no-transform") && /\bgzip\b(?!\s*;\s*q=0(?:\.0*)?\s*(?:,|$))/i.test(istek.headers.get("accept-encoding") || "")) {
      const h = new Headers(cevap.headers);
      h.set("content-encoding", "gzip"); h.append("vary", "Accept-Encoding"); h.delete("content-length");
      // Sıkıştırılan gövde bayt düzeyinde aynı değildir, etiket zayıflatılır.
      const etiket = h.get("etag");
      if (etiket && !etiket.startsWith("W/")) h.set("etag", "W/" + etiket);
      return new Response(cevap.body.pipeThrough(new CompressionStream("gzip")), { status: 200, headers: h, encodeBody: "manual" });
    }
    return cevap;
  },
};
