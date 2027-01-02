/* Açılış: sayfa kısa süre bulanık durur, alttan gelen gözlük takılınca netleşir.
   Oturumda bir kez oynar; dokunma, tuş ya da kaydırma hemen bitirir. Yeniden görmek için: /?acilis */
(function () {
  'use strict';
  var ac = document.getElementById('ac'), veri = document.getElementById('ac-veri');
  if (!ac || ac.hidden) return;
  if (!veri) { ac.remove(); return; }
  var V = JSON.parse(veri.textContent), bul = ac.querySelector('.ac-bulanik'), goz = ac.querySelector('.ac-gozluk');
  goz.src = goz.dataset.src;
  var BEKLE = 850, GEL = 850, TAK = 950, bas = 0, bitti = false;
  var W, H, en0, cerceve, istek = 0, saat = setTimeout(son, 1500);
  // Cam noktalarını bir kez gözlüğün merkezine göre hesapla.
  var camlar = V.cam.map(function (cam) {
    return cam.map(function (n) { return [n[0] - .5, (n[1] - .5) * V.oran]; });
  });
  function boyutlandir() {
    W = innerWidth; H = innerHeight;
    en0 = Math.min(W * (W < 700 ? 1.02 : .86), H * 1.35);
    cerceve = 'M0 0H' + W + 'V' + H + 'H0Z';
    goz.style.width = en0 + 'px';
  }
  function yumusak(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function cikis(t) { return 1 - Math.pow(1 - t, 3); }
  function ara(t, a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); }
  function son() {
    if (bitti) return; bitti = true;
    clearTimeout(saat);
    cancelAnimationFrame(istek);
    removeEventListener('resize', boyutlandir);
    try { sessionStorage.setItem('go-acilis', '1'); } catch (e) { /* gizli sekme */ }
    ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(function (o) { removeEventListener(o, son); });
    ac.remove();
    ac.dispatchEvent(new Event('acilis-bitti'));
  }
  function kare(simdi) {
    if (bitti) return;
    if (!bas) bas = simdi;
    var t = simdi - bas;
    if (t >= GEL + TAK) { son(); return; }
    var g = cikis(ara(t, 0, GEL)), k = yumusak(ara(t, GEL, GEL + TAK));
    var olcek = 1 + 2.3 * k, en = en0 * olcek, don = (1 - g) * -5 * Math.PI / 180;
    var cs = Math.cos(don) * en, sn = Math.sin(don) * en;
    var mx = W / 2, my = H * .5 + en * V.oran * .05 + (1 - g) * H * .78;
    // Camların içi net kalsın: bulanık katmanda gözlükle birlikte hareket eden iki delik
    var yol = cerceve;
    for (var c = 0; c < camlar.length; c++) {
      var cam = camlar[c];
      for (var i = 0; i < cam.length; i++) {
        var a = cam[i][0], b = cam[i][1];
        yol += (i ? 'L' : 'M') + (mx + a * cs - b * sn).toFixed(1) + ' ' + (my + a * sn + b * cs).toFixed(1);
      }
      yol += 'Z';
    }
    bul.style.clipPath = 'path(evenodd,"' + yol + '")';
    if (k > .45) bul.style.opacity = 1 - ara(k, .45, 1);
    goz.style.transform = 'translate(' + mx + 'px,' + my + 'px) rotate(' + don + 'rad) scale(' + olcek + ') translate(' + -en0 / 2 + 'px,' + -en0 * V.oran / 2 + 'px)';
    goz.style.opacity = Math.min(ara(g, 0, .12), 1 - ara(k, .5, .95));
    istek = requestAnimationFrame(kare);
  }
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(function (o) { addEventListener(o, son, { passive: true }); });
  // Fotoğraf hazır değilse en çok 1,5 saniye beklenir, sonra vazgeçilir
  var hazir = goz.decode ? goz.decode() : Promise.resolve();
  hazir.then(function () {
    if (bitti) return;
    clearTimeout(saat);
    // İlk beklemede yalnızca sabit bulanıklık görünür.
    saat = setTimeout(function () {
      boyutlandir();
      addEventListener('resize', boyutlandir);
      istek = requestAnimationFrame(kare);
    }, BEKLE);
  }, son);
})();

/* Giriş sahnesi: deneme camını göz tablosunun üzerinde gezdirir */
(function () {
  'use strict';
  var sahne = document.getElementById('as-sahne');
  var mercek = document.getElementById('as-mercek');
  if (!sahne || !mercek) return;

  var net = mercek.querySelector('.as-tablo-net');
  var ipucu = sahne.querySelector('.as-ipucu');
  var sabit = (window.GO && window.GO.hareketAz) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  var x = 0.56, y = 0.5, hx = x, hy = y;  // şimdiki ve hedef konum
  var sonEtkilesim = -1e9, t = 0, onceki = 0, kare = 0;
  var gorunur = false, surukle = null, uzerinde = false, gezinti = false;
  var bekle = 0, imlec = null, sonX = x, sonY = y;

  function sinirla(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hedef(a, b) { hx = sinirla(a, 0.1, 0.9); hy = sinirla(b, 0.1, 0.9); }
  function yaz() {
    if (x === sonX && y === sonY) return;
    sonX = x; sonY = y;
    var a = (x * 100).toFixed(2) + 'cqw', b = (y * 100).toFixed(2) + 'cqh';
    mercek.style.transform = 'translate3d(' + a + ',' + b + ',0)';
    net.style.transform = 'translate(calc(var(--cap) / 2),calc(var(--cap) / 2)) scale(.95) translate(-' + a + ',-' + b + ')';
  }
  function etkilesim() {
    sonEtkilesim = performance.now();
    if (ipucu) { ipucu.classList.add('gizlen'); ipucu = null; }
    baslat();
  }

  function dongu(simdi) {
    kare = 0;
    if (imlec) {
      var p = konum(imlec);
      hedef(p[0] - imlec.dx, p[1] - imlec.dy);
      imlec = null;
    }
    var otomatik = gezinti && !sabit && !surukle && !uzerinde && document.activeElement !== mercek;
    var kalan = sonEtkilesim + 3500 - simdi;
    var bosta = otomatik && kalan <= 0;
    // Yavaş gezintide 30 kare/sn yeterli. Elle kullanım ekranın hızında kalır.
    if (bosta && onceki && simdi - onceki < 32) { baslat(); return; }
    var dt = onceki ? Math.min(50, simdi - onceki) / 1000 : .016;
    onceki = simdi;
    if (bosta) {
      // Satırların üzerinden ağır ağır geçen yol
      t += dt;
      hedef(0.5 + 0.17 * Math.sin(t * 0.52 + 0.36), 0.47 + 0.27 * Math.sin(t * 0.3 + 0.11));
    }
    var hiz = 1 - Math.exp(-dt * (bosta ? 1.6 : 14));
    if (sabit) hiz = 1;
    x += (hx - x) * hiz; y += (hy - y) * hiz;
    var duruyor = Math.abs(hx - x) + Math.abs(hy - y) < 0.0004;
    if (!bosta && duruyor) { x = hx; y = hy; }
    yaz();
    if (bosta || !duruyor) { baslat(); return; }
    onceki = 0;
    if (otomatik) bekle = setTimeout(baslat, kalan);
  }
  function baslat() {
    if (bekle) { clearTimeout(bekle); bekle = 0; }
    if (!kare && gorunur && !document.hidden) kare = requestAnimationFrame(dongu);
  }
  function gorunurluk() {
    if (gorunur && !document.hidden) { baslat(); return; }
    cancelAnimationFrame(kare);
    clearTimeout(bekle);
    kare = bekle = onceki = 0;
    imlec = null;
  }

  var dugme = sahne.querySelector('.as-hareket');
  function hareketYaz() { dugme.textContent = sabit ? 'Hareketi başlat' : 'Hareketi durdur'; }
  hareketYaz();
  dugme.hidden = false;
  dugme.addEventListener('click', function (e) {
    e.stopPropagation();
    sabit = !sabit;
    hx = x; hy = y; imlec = null; uzerinde = false; sonEtkilesim = -1e9;
    hareketYaz();
    baslat();
  });

  function konum(e) {
    var r = sahne.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  }

  // Aynı karedeki son hareket için sahneyi yalnızca bir kez ölç.
  sahne.addEventListener('pointermove', function (e) {
    if (e.target === dugme || (sabit && !surukle)) return;
    var tut = surukle && e.pointerId === surukle.id;
    if (!tut && e.pointerType !== 'mouse') return;
    if (!tut) uzerinde = true;
    imlec = { clientX: e.clientX, clientY: e.clientY, dx: tut ? surukle.dx : 0, dy: tut ? surukle.dy : 0 };
    etkilesim();
  });
  sahne.addEventListener('pointerleave', function () { uzerinde = false; baslat(); });

  // Dokunma: camın kendisi sürüklenir, tablonun kalanı sayfayı kaydırır
  mercek.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    var p = konum(e);
    surukle = { id: e.pointerId, dx: p[0] - x, dy: p[1] - y };
    mercek.setPointerCapture(e.pointerId);
    etkilesim();
  });
  function birak() { surukle = null; baslat(); }
  mercek.addEventListener('pointerup', birak);
  mercek.addEventListener('pointercancel', birak);
  // Tabloya kısa dokunuş camı oraya getirir
  sahne.addEventListener('click', function (e) { var p = konum(e); imlec = null; hedef(p[0], p[1]); etkilesim(); });

  mercek.addEventListener('keydown', function (e) {
    var a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!a) return;
    e.preventDefault();
    imlec = null;
    hedef(hx + a[0] * 0.05, hy + a[1] * 0.05);
    etkilesim();
  });
  mercek.addEventListener('blur', baslat);

  new IntersectionObserver(function (k) {
    gorunur = k[k.length - 1].isIntersecting;
    gorunurluk();
  }).observe(sahne);
  document.addEventListener('visibilitychange', gorunurluk);

  // Elle kullanım hemen hazır. Kendiliğinden gezinti açılışla çakışmasın.
  function gezin() { gezinti = true; baslat(); }
  function yuklendi() {
    setTimeout(function () {
      var ac = document.getElementById('ac');
      if (ac && !ac.hidden) ac.addEventListener('acilis-bitti', gezin, { once: true });
      else gezin();
    }, 1200);
  }
  if (document.readyState === 'complete') yuklendi(); else addEventListener('load', yuklendi, { once: true });
})();

/* Gözlüğün hazırlanışı: adımlar sırayla ilerler, kişi seçince durur */
(function () {
  'use strict';
  var kap = document.getElementById('as-hazir');
  if (!kap) return;
  var foto = kap.querySelectorAll('.as-hazir-foto img'), adim = kap.querySelectorAll('li'), i = 0, saat = 0;
  var sabit = matchMedia('(prefers-reduced-motion: reduce), (max-width: 900px)');
  var gorunur = false, bitti = false, izleyici;
  function isaretle(n, secili) {
    adim[n].classList.toggle('secili', secili);
    foto[n].classList.toggle('secili', secili);
    adim[n].querySelector('button').setAttribute('aria-pressed', secili);
  }
  function sec(n) {
    if (i === n) return;
    isaretle(i, false);
    i = n;
    isaretle(i, true);
  }
  function bitir() {
    bitti = true;
    clearInterval(saat);
    if (izleyici) izleyici.disconnect();
    document.removeEventListener('visibilitychange', oynat);
    sabit.removeEventListener('change', oynat);
  }
  function oynat() {
    clearInterval(saat);
    if (bitti || !gorunur || document.hidden || sabit.matches) return;
    saat = setInterval(function () {
      sec(i + 1);
      if (i === adim.length - 1) bitir();
    }, 3200);
  }
  adim.forEach(function (e, n) {
    var baslik = e.querySelector('h3'), dugme = document.createElement('button');
    dugme.type = 'button';
    dugme.textContent = baslik.textContent;
    dugme.setAttribute('aria-pressed', n === i);
    baslik.replaceChildren(dugme);
    function goster() { bitir(); sec(n); }
    dugme.addEventListener('click', goster);
    e.addEventListener('pointerenter', function (o) { if (o.pointerType === 'mouse') goster(); });
  });
  if (sabit.matches || adim.length < 2) return;
  izleyici = new IntersectionObserver(function (k) {
    gorunur = k[k.length - 1].isIntersecting;
    oynat();
  }, { threshold: .5 });
  izleyici.observe(kap);
  document.addEventListener('visibilitychange', oynat);
  sabit.addEventListener('change', oynat);
})();
