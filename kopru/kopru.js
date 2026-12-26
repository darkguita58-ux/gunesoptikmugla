// gunesoptikmugla.com -> GitHub Pages köprüsü. Site dosyaları GitHub'da durur;
// burası yalnızca alan adını ve HTTPS'i sağlar.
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

export default {
  async fetch(istek, env) {
    const u = new URL(istek.url);
    if (u.hostname !== ALAN || u.protocol !== "https:") {
      return Response.redirect(`https://${ALAN}${u.pathname}${u.search}`, 301);
    }
    if (u.pathname === "/_say") return say(istek, u, env);
    if (istek.method !== "GET" && istek.method !== "HEAD") {
      return new Response("Yalnızca okuma", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const basliklar = new Headers();
    for (const b of ["accept", "if-none-match", "if-modified-since", "range"]) {
      const v = istek.headers.get(b);
      if (v) basliklar.set(b, v);
    }
    const y = await fetch(KAYNAK + u.pathname + u.search, { method: istek.method, headers: basliklar, redirect: "manual" });
    const cevap = new Response(y.body, y);
    const git = cevap.headers.get("location"); // /camlar -> /camlar/
    if (git) {
      const h = new URL(git, KAYNAK);
      cevap.headers.set("location", h.pathname.replace(/^\/gunesoptikmugla/, "") + h.search);
    }
    if ((cevap.headers.get("content-type") || "").includes("text/html")) {
      cevap.headers.set("cache-control", "public, max-age=600, no-transform"); // Cloudflare ölçüm kodu eklemesin
    }
    cevap.headers.set("x-content-type-options", "nosniff");
    cevap.headers.set("referrer-policy", "strict-origin-when-cross-origin");
    // no-transform Cloudflare'in sıkıştırmasını da kapatır; HTML'i burada sıkıştırıyoruz
    if (cevap.body && cevap.status === 200 && !cevap.headers.has("content-encoding") && istek.method === "GET" &&
        (cevap.headers.get("cache-control") || "").includes("no-transform") && /\bgzip\b/.test(istek.headers.get("accept-encoding") || "")) {
      const h = new Headers(cevap.headers);
      h.set("content-encoding", "gzip"); h.set("vary", "Accept-Encoding"); h.delete("content-length");
      return new Response(cevap.body.pipeThrough(new CompressionStream("gzip")), { status: 200, headers: h, encodeBody: "manual" });
    }
    return cevap;
  },
};
