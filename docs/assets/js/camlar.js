/* Camlar sayfaları: fotoğraf karşılaştırma ve cam denemeleri.
   Polarize sahnesi dışında sürekli çizim yoktur; o da yalnızca ekrandayken çalışır. */
(function () {
  'use strict';
  var tum = function (s, k) { return Array.prototype.slice.call((k || document).querySelectorAll(s)); };
  var tek = function (s, k) { return (k || document).querySelector(s); };
  var GO = window.GO || {};
  var sayi = GO.sayi || function (n, b) { return n.toFixed(b).replace('-', '−').replace('.', ','); };

  /* --- Önce / sonra kaydırıcısı --- */
  tum('.kars').forEach(function (k) {
    var g = tek('input', k);
    function ciz() { k.style.setProperty('--k', g.value + '%'); }
    g.addEventListener('input', ciz); ciz();
    GO.donuste(ciz);
  });

  /* --- İnceltilmiş cam --- */
  var ince = tek('[data-ince]');
  if (ince) {
    var ig = tek('.ince-cam', ince), kok = ig.getAttribute('src').replace(/ince-[^/]*$/, '');
    // 52 mm çap, orta kalınlık 1.50-1.58'de 2,0 mm, 1.60 ve üstünde 1,4 mm.
    var KALIN = JSON.parse(tek('#ince-veri').textContent);
    var inceCiz = function () {
      var n = tek('[name="ic-no"]:checked', ince).value, i = tek('[name="ic-ind"]:checked', ince).value;
      var mm = KALIN[n][i], std = KALIN[n]['1.50'];
      ig.src = kok + 'ince-' + n + '-' + i.replace('.', '') + '.webp';
      tek('.ince-mm', ince).textContent = sayi(mm, 1).replace('+', '') + ' mm';
      tek('.ince-sonuc', ince).textContent = i === '1.50' ? '1.50, standart cam'
        : std - mm < 0.05 ? i + ', bu numarada fark çok az'
        : i + ', standart camdan ' + sayi(std - mm, 1).replace('+', '') + ' mm daha ince';
    };
    tum('input', ince).forEach(function (x) { x.addEventListener('change', inceCiz); });
    inceCiz();
    GO.donuste(inceCiz);
  }

  /* --- Doğal görünüm ve antirefle: yüz fotoğrafı üzerinde mercek --- */
  var yuz = tek('[data-yuz]');
  if (yuz) (function () {
    var tuval = tek('canvas', yuz), c = tuval.getContext('2d'), yol = yuz.getAttribute('data-yuz');
    var no = tek('#dg-no', yuz), as = tek('#dg-as', yuz), ar = tek('#dg-ar', yuz);
    var veri = null, res = {}, bekleyen = 0;

    function camYolu(p) {
      c.beginPath();
      p.forEach(function (n, i) { if (i) c.lineTo(n[0], n[1]); else c.moveTo(n[0], n[1]); });
      c.closePath();
    }
    function ciz() {
      bekleyen = 0;
      if (!veri) return;
      var P = +no.value, etki = as.checked ? 0.45 : 1;
      // Gözlük büyütmesi: 1 / (1 - d·P); görülsün diye biraz artırılmış
      var m = 1 + (1 / (1 - 0.014 * P) - 1) * 1.7 * etki;
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      c.drawImage(res.yuz, 0, 0);
      veri.camlar.forEach(function (l) {
        c.save(); camYolu(l.yol); c.clip();
        c.translate(l.goz[0], l.goz[1]); c.scale(m, m); c.translate(-l.goz[0], -l.goz[1]);
        c.drawImage(res.yuz, 0, 0); c.restore();
        if (P < -2) { // yüksek eksi numarada kenar halkaları
          c.save(); camYolu(l.yol); c.clip();
          var g = (-P - 2) / 6 * (as.checked ? 0.25 : 1);
          for (var i = 1; i <= 3; i++) {
            c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,' + (0.30 * g / i) + ')';
            c.save(); c.translate(l.orta[0], l.orta[1]); var s = 1 - i * 0.045; c.scale(s, s); c.translate(-l.orta[0], -l.orta[1]);
            camYolu(l.yol); c.restore(); c.stroke();
          }
          c.restore();
        }
      });
      if (!ar.checked) {
        c.save(); c.beginPath();
        veri.camlar.forEach(function (l) { l.yol.forEach(function (n, i) { if (i) c.lineTo(n[0], n[1]); else c.moveTo(n[0], n[1]); }); c.closePath(); });
        c.clip(); c.globalCompositeOperation = 'screen'; c.globalAlpha = 0.62;
        veri.camlar.forEach(function (l) { c.drawImage(res.yansima, l.orta[0] - 190, l.orta[1] - 145, 380, 290); });
        c.restore();
      }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      c.drawImage(res.cerceve, 0, 0);
    }
    function iste() { if (!bekleyen) bekleyen = requestAnimationFrame(ciz); }
    var sonuc = tek('.yuz-sonuc', yuz), tekrar = document.createElement('button');
    tekrar.type = 'button';
    tekrar.className = 'dugme dugme-ikincil';
    tekrar.textContent = 'Yeniden dene';
    tekrar.hidden = true;
    tuval.after(tekrar);
    tekrar.addEventListener('click', yukle);
    function metin() {
      var P = +no.value, b = Math.abs(P) * (as.checked ? 0.45 : 1);
      tek('.surgu-deger', yuz).textContent = P ? sayi(P, 2) : '0,00';
      if (!veri) return;
      var g = b < 0.8 ? 'Gözler doğal boyutunda' : (b < 3 ? 'Gözler hafif ' : 'Gözler ') + (P < 0 ? 'küçük' : 'büyük') + ' görünüyor';
      sonuc.textContent = g + (ar.checked ? ', yansıma azaldı' : ', camda yansıma var');
      iste();
    }
    [no, as, ar].forEach(function (x) {
      x.addEventListener('input', function () { if (!tekrar.hidden) yukle(); else metin(); });
      x.addEventListener('change', metin);
    });
    GO.donuste(metin);

    function yukle() {
      if (document.activeElement === tekrar) no.focus({ preventScroll: true });
      tekrar.hidden = true;
      tuval.removeAttribute('aria-hidden');
      sonuc.textContent = 'Görsel yükleniyor…';
      Promise.all(['yuz', 'cerceve', 'yansima'].map(function (a) {
        if (res[a]) return;
        return new Promise(function (ok, hata) {
          var r = new Image();
          r.onload = function () { res[a] = r; ok(); };
          r.onerror = hata;
          r.src = yol + 'portre-' + a + '.webp';
        });
      })).then(function () {
        veri = JSON.parse(tek('#yuz-veri').textContent);
        metin();
      }, function () {
        sonuc.textContent = 'Görsel yüklenemedi.';
        tuval.setAttribute('aria-hidden', 'true');
        tekrar.hidden = false;
      });
    }
    new IntersectionObserver(function (k, o) { if (k[0].isIntersecting) { o.disconnect(); yukle(); } }, { rootMargin: '600px' }).observe(tuval);
  })();

  /* --- Kolormatik --- */
  var kolor = tek('[data-kolor]');
  if (kolor) {
    var ki = tek('#ko-isik', kolor);
    function kolorCiz() {
      var v = +ki.value;
      tek('.kolor-gunes', kolor).style.opacity = v / 100;
      var ad = v < 25 ? 'İçeride' : v < 70 ? 'Bulutlu' : 'Güneşte';
      tek('.surgu-deger', kolor).textContent = ad; ki.setAttribute('aria-valuetext', ad);
      tek('.kolor-sonuc', kolor).textContent = v < 25 ? 'Cam şeffaf' : v < 70 ? 'Cam kararıyor' : 'Cam koyu, güneş gözlüğü gibi';
    }
    kolorCiz();
    ki.addEventListener('input', kolorCiz);
    GO.donuste(kolorCiz);
  }

  /* --- Polarize: canlı koy ve yol sahnesi ---
     Tuval yalnızca bölüm ekrandayken çizilir. */
  var polar = tek('[data-polar]');
  if (polar) (function () {
    var s = tek('.polar-sahne', polar), tuval = tek('canvas', s), dug = tek('.polar-tak', s), c = tuval.getContext('2d', { alpha: false });
    var yol = polar.getAttribute('data-polar'), G = 1600, Y = 896, res = {}, veri = null;
    var kucuk = Math.min(innerWidth, 1100) * Math.min(devicePixelRatio || 1, 2) < 1300, olc = kucuk ? 0.7 : 1;
    tuval.width = G * olc; tuval.height = Y * olc;
    var yer = null, eski = null, gecis = 1, koyu = false, koyuK = 0;
    var yerler = tum('[name="pz-yer"]', polar), sonuc = tek('.polar-sonuc', polar), secim = 0, yuklemeler = {};
    dug.disabled = true;
    var x = 640, y = 560, hx = 640, hy = 560, egim = 0, tak = 0, hTak = 0, elde = false, boy = 0.86, gen = G, tut = null, gor = false, kare = 0, son = 0, bas = 0;
    var az = !!GO.hareketAz && (typeof GO.hareketAz === 'function' ? GO.hareketAz() : (GO.hareketAz.matches !== undefined ? GO.hareketAz.matches : GO.hareketAz));

    function resim(ad) {
      // Aynı dosya için devam eden isteği paylaş, hatada yeniden denemeye izin ver.
      if (yuklemeler[ad]) return yuklemeler[ad];
      var r = new Image();
      yuklemeler[ad] = new Promise(function (ok, hata) {
        r.onload = function () { ok(r.decode ? r.decode() : undefined); };
        r.onerror = hata;
        r.src = yol + ad + '.webp';
      }).then(function () {
        // Manzaraları tuval boyutuna bir kez ölçekle.
        if (olc < 1 && /^pol-(koy|yol)/.test(ad)) {
          var katman = document.createElement('canvas');
          katman.width = tuval.width; katman.height = tuval.height;
          katman.getContext('2d').drawImage(r, 0, 0, katman.width, katman.height);
          res[ad] = katman;
        } else res[ad] = r;
      }, function (hata) {
        delete yuklemeler[ad];
        throw hata;
      });
      return yuklemeler[ad];
    }
    // Yumuşak ışık noktası
    var isik = document.createElement('canvas'); isik.width = isik.height = 64;
    (function () {
      var k = isik.getContext('2d'), g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(255,255,250,.95)'); g.addColorStop(0.34, 'rgba(255,250,235,.28)'); g.addColorStop(1, 'rgba(255,250,235,0)');
      k.fillStyle = g; k.fillRect(0, 0, 64, 64);
    })();
    var BALIK = [[240, 690, 0.6, 26], [420, 600, 0.42, 20], [560, 740, 0.72, 30], [860, 650, 0.5, 24], [700, 540, 0.32, 16]];

    function parlak(t, ad) {
      c.drawImage(res['pol-' + ad + '-parlak'], 0, 0, G, Y);
      if (ad !== 'koy') return;
      c.globalCompositeOperation = 'lighter';
      var a0 = c.globalAlpha;
      veri.nokta.forEach(function (n, i) {
        var v = Math.sin(t * (1.6 + (i % 7) * 0.45) + i * 2.4); if (v < 0.1) return;
        var der = (n[1] - 253) / 643, b = (7 + 26 * der) * n[2] * (0.6 + 0.6 * v);
        c.globalAlpha = a0 * v * v;
        c.drawImage(isik, n[0] - b * 1.3 + Math.sin(t * 0.7 + i) * 3, n[1] - b * 0.8, b * 2.6, b * 1.6);
      });
      c.globalAlpha = a0; c.globalCompositeOperation = 'source-over';
    }
    function balik(t) {
      var r = res['pol-balik']; if (!r) return;
      BALIK.forEach(function (b, i) {
        var ters = i === 3, en = 1030, px = (b[0] + t * b[3]) % en; if (ters) px = en - px;
        var k = b[2] * 0.85, py = b[1] + Math.sin(t * 0.5 + i * 2) * 9;
        var uc = Math.min(1, px / 160, Math.max(0, (1010 - px) / 170)); if (uc <= 0) return; // kıyıya varmadan derine kaybolur
        c.save(); c.globalAlpha *= 0.96 * uc; c.translate(px, py); c.scale(ters ? -k : k, k);
        for (var d = 0; d < 13; d++) { // gövde dalgası: kuyruk daha çok oynar
          var g = Math.pow(1 - d / 13, 2) * 13; c.drawImage(r, d * 20, 0, 20.6, 116, d * 20 - 130, -58 + Math.sin(t * 5.2 + d * 0.45 + i) * g, 20.8, 116);
        }
        c.restore();
      });
    }
    function net(t, ad) { c.drawImage(res['pol-' + ad], 0, 0, G, Y); if (ad === 'koy') balik(t); }
    function camlar() {
      c.beginPath();
      veri.cam.forEach(function (p) { p.forEach(function (n, i) { if (i) c.lineTo(n[0] - 641, n[1] - 256); else c.moveTo(n[0] - 641, n[1] - 256); }); c.closePath(); });
    }
    function sahne(t, ad) {
      parlak(t, ad);
      var b = boy * (1 + tak * tak * 2.1), px = x + (G / 2 - x) * tak, py = y + (Y / 2 + 20 - y) * tak, a0 = c.globalAlpha;
      // gözlüğün suya düşen yumuşak gölgesi yerine hafif karartı
      c.save(); c.translate(px, py); c.rotate(egim); c.scale(b, b); camlar(); c.restore();
      c.save(); c.clip(); icerik(t, ad); c.restore();
      if (tak > 0.55) { c.globalAlpha = a0 * Math.min(1, (tak - 0.55) / 0.35); icerik(t, ad); c.globalAlpha = a0; }
      if (tak < 1) {
        c.save(); c.globalAlpha = a0 * Math.min(1, (1 - tak) * 2.2); c.translate(px, py); c.rotate(egim); c.scale(b, b);
        c.save(); camlar(); c.clip(); // camın üzerindeki ince ışık
        var kay = (x - 800) * 0.25, g = c.createLinearGradient(-420 + kay, -160, 120 + kay, 200);
        g.addColorStop(0.28, 'rgba(255,255,255,0)'); g.addColorStop(0.36, 'rgba(255,255,255,.13)'); g.addColorStop(0.46, 'rgba(255,255,255,.05)'); g.addColorStop(0.47, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(-641, -256, 1282, 512); c.restore();
        c.drawImage(res['gunes-cerceve'], -641, -256, 1280, 512); c.restore();
      }
    }
    function icerik(t, ad) {
      var a0 = c.globalAlpha;
      if (koyuK < 1) net(t, ad);
      if (koyuK > 0) { c.globalAlpha = a0 * koyuK; parlak(t, ad); c.globalAlpha = a0 * koyuK * 0.6; c.fillStyle = '#0d1518'; c.fillRect(0, 0, G, Y); c.globalAlpha = a0; }
    }
    var kaydirma = 0, sonraki = 0;
    addEventListener('scroll', function () {
      if (!gor || az) return;
      clearTimeout(kaydirma);
      kaydirma = setTimeout(function () { kaydirma = 0; iste(); }, 160);
    }, { passive: true });
    function ciz(an) {
      kare = 0;
      if (!gor || kaydirma) return;
      if (!az && an < sonraki) { iste(); return; }
      var dt = Math.min(0.05, (an - son) / 1000 || 0.016), t = az ? 3 : (an - bas) / 1000; son = an;
      if (!elde && !az && hTak === 0) { var pay = Math.max(0, gen / 2 - 530 * boy); hx = G / 2 - pay * 0.45 + Math.sin(t * 0.42) * pay * 0.75; hy = (gen < 1200 ? 470 : 560) + Math.sin(t * 0.63 + 1) * 60; } // kendi hâlinde gezinme
      var yum = az ? 1 : 1 - Math.exp(-dt * (tut ? 16 : 5)), ox = x;
      x += (hx - x) * yum; y += (hy - y) * yum;
      egim += (Math.max(-0.09, Math.min(0.09, (x - ox) * 0.006)) * (1 - tak) - egim) * (az ? 1 : 0.12);
      tak = az ? hTak : tak + Math.sign(hTak - tak) * Math.min(Math.abs(hTak - tak), dt / 1.1);
      koyuK = az ? +koyu : koyuK + (koyu - koyuK) * (1 - Math.exp(-dt * 6)); if (Math.abs(koyu - koyuK) < 0.01) koyuK = +koyu;
      gecis = az ? 1 : Math.min(1, gecis + dt / 0.7);
      var dogru = tak; tak = tak * tak * (3 - 2 * tak);
      c.setTransform(olc, 0, 0, olc, 0, 0); c.globalAlpha = 1;
      if (gecis < 1 && eski) { sahne(t, eski); c.globalAlpha = gecis; }
      sahne(t, yer); c.globalAlpha = 1; tak = dogru;
      // Yavaş cihazlarda bir sonraki çizimden önce kaydırmaya zaman bırak.
      sonraki = Math.max(an + 1000 / 24, performance.now() + 16);
      if (gor && !az) iste();
    }
    function boyut() { // telefonda tuvalin yanları kırpılır; gözlük görünen alana sığar
      var r = tuval.getBoundingClientRect(); if (!r.height) return;
      gen = Math.min(G, Y * r.width / r.height); boy = Math.min(0.86, gen * 0.74 / 1055); iste();
    }
    addEventListener('resize', boyut);
    function iste() { if (gor && !kaydirma && !kare && veri) kare = requestAnimationFrame(ciz); }

    function yazi() {
      if (!yer) return;
      sonuc.textContent = koyu ? 'Görüntü koyulaşır, parlama devam eder' : yer === 'koy' ? 'Parlama azalır, su altı daha net görünür' : 'Parlama azalır, şerit çizgileri daha net görünür';
      iste();
    }
    function takAyar(v) { hTak = v; dug.textContent = v ? 'Gözlüğü çıkarın' : 'Gözlüğü takın'; dug.setAttribute('aria-pressed', v ? 'true' : 'false'); iste(); }
    function konum(e) { // object-fit: cover ile kırpılan tuvalde gerçek yer
      var r = tuval.getBoundingClientRect(), k = Math.max(r.width / G, r.height / Y);
      return [(e.clientX - r.left - r.width / 2) / k + G / 2, (e.clientY - r.top - r.height / 2) / k + Y / 2];
    }
    function git(a, b) { elde = true; hx = Math.max(G / 2 - gen * 0.32, Math.min(G / 2 + gen * 0.32, a)); hy = Math.max(170, Math.min(740, b)); iste(); }
    s.addEventListener('pointerdown', function (e) {
      if (e.target === dug || hTak) return;
      var p = konum(e); tut = Math.abs(p[0] - x) < 560 && Math.abs(p[1] - y) < 220 ? [p[0] - x, p[1] - y] : [0, 0]; git(p[0] - tut[0], p[1] - tut[1]);
      try { s.setPointerCapture(e.pointerId); } catch (h) { /* eski tarayıcı */ }
    });
    s.addEventListener('pointermove', function (e) {
      if (hTak || (!tut && e.pointerType !== 'mouse')) return;
      var p = konum(e); if (tut) git(p[0] - tut[0], p[1] - tut[1]); else git(p[0], p[1]);
    });
    ['pointerup', 'pointercancel'].forEach(function (o) { s.addEventListener(o, function () { tut = null; }); });
    s.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !tut) elde = false; });
    s.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (k) { e.preventDefault(); git(hx + k[0] * 70, hy + k[1] * 50); }
    });
    dug.addEventListener('click', function () { takAyar(hTak ? 0 : 1); });
    tum('[name="pz-tur"]', polar).forEach(function (r) { r.addEventListener('change', function () { koyu = r.value === 'koyu'; yazi(); }); });
    function sahneSec(ad) {
      var istek = ++secim;
      if (ad === yer) { yazi(); return; }
      sonuc.textContent = ad === 'koy' ? 'Deniz sahnesi yükleniyor…' : 'Islak yol sahnesi yükleniyor…';
      var gerekli = [resim('pol-' + ad), resim('pol-' + ad + '-parlak'), resim('gunes-cerceve')];
      if (ad === 'koy') resim('pol-balik').then(iste, function () { /* Balık olmadan da sahne çalışır. */ });
      Promise.all(gerekli).then(function () {
        if (istek !== secim) return;
        // İki sahne arasında geri dönüldüğünde geçişi kaldığı yerden tersine çevir.
        gecis = eski === ad ? 1 - gecis : yer ? 0 : 1;
        eski = yer; yer = ad;
        if (!veri) {
          veri = JSON.parse(tek('#polar-veri').textContent);
          bas = performance.now(); boyut(); dug.disabled = false;
        }
        s.setAttribute('aria-label', (ad === 'koy' ? 'Deniz' : 'Islak yol') + ' sahnesi. Gözlüğü ok tuşlarıyla gezdirin.');
        yazi();
      }, function () {
        if (istek !== secim) return;
        yerler.forEach(function (r) { r.checked = r.value === yer; });
        sonuc.textContent = 'Görsel yüklenemedi. Yeniden denemek için sahneyi seçin.';
      });
    }
    yerler.forEach(function (r) {
      r.addEventListener('change', function () { if (r.checked) sahneSec(r.value); });
    });
    new IntersectionObserver(function (k, o) {
      if (!k[0].isIntersecting) return; o.disconnect();
      if (!secim) sahneSec(tek('[name="pz-yer"]:checked', polar).value);
    }, { rootMargin: '700px' }).observe(s);
    GO.donuste(function () {
      koyu = tek('[name="pz-tur"]:checked', polar).value === 'koyu';
      var r = tek('[name="pz-yer"]:checked', polar);
      if (secim && r) sahneSec(r.value);
    });
    new IntersectionObserver(function (k) { gor = k[0].isIntersecting; if (gor) { son = performance.now(); iste(); } }).observe(s);
  })();

  /* --- Renkli cam --- */
  var renk = tek('[data-renk]');
  if (renk) {
    var kat = tek('.renk-kat', renk), koy = tek('#rk-k', renk), deg = tek('#rk-d', renk);
    var renkCiz = function () {
      var r = tek('[name="rk"]:checked', renk), d = r.getAttribute('data-ad');
      kat.style.setProperty('--renk', r.value);
      kat.style.opacity = koy.value / 100;
      kat.classList.toggle('degrade', deg.checked);
      tek('.surgu-deger', renk).textContent = '%' + koy.value;
      tek('.renk-sonuc', renk).textContent = d + ' cam' + (deg.checked ? ', degrade' : '');
    };
    tum('input', renk).forEach(function (x) { x.addEventListener('input', renkCiz); x.addEventListener('change', renkCiz); });
    renkCiz();
    GO.donuste(renkCiz);
  }
})();
