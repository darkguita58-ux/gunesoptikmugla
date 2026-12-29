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
  function yumusak(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function cikis(t) { return 1 - Math.pow(1 - t, 3); }
  function ara(t, a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); }
  function son() {
    if (bitti) return; bitti = true;
    try { sessionStorage.setItem('go-acilis', '1'); } catch (e) { /* gizli sekme */ }
    ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(function (o) { removeEventListener(o, son); });
    ac.remove();
  }
  function kare(simdi) {
    if (bitti) return;
    if (!bas) bas = simdi;
    var t = simdi - bas, W = innerWidth, H = innerHeight;
    var g = cikis(ara(t, BEKLE, BEKLE + GEL)), k = yumusak(ara(t, BEKLE + GEL, BEKLE + GEL + TAK));
    var en0 = Math.min(W * (W < 700 ? 1.02 : .86), H * 1.35), en = en0 * (1 + 2.3 * k), boy = en * V.oran;
    var x = (W - en) / 2, y = (H * .5 - boy * .45) + (1 - g) * H * .78, don = (1 - g) * -5 * Math.PI / 180;
    var cs = Math.cos(don), sn = Math.sin(don), mx = W / 2, my = y + boy / 2;
    // Camların içi net kalsın: bulanık katmanda gözlükle birlikte hareket eden iki delik
    var yol = 'M0 0H' + W + 'V' + H + 'H0Z';
    if (g > 0) V.cam.forEach(function (c) {
      yol += c.map(function (n, i) {
        var a = x + n[0] * en - mx, b = y + n[1] * boy - my;
        return (i ? 'L' : 'M') + (mx + a * cs - b * sn).toFixed(1) + ' ' + (my + a * sn + b * cs).toFixed(1);
      }).join('') + 'Z';
    });
    bul.style.clipPath = 'path(evenodd,"' + yol + '")';
    bul.style.opacity = 1 - ara(k, .45, 1);
    goz.style.width = en0 + 'px';
    goz.style.transform = 'translate(' + mx + 'px,' + my + 'px) rotate(' + don + 'rad) scale(' + en / en0 + ') translate(' + -en0 / 2 + 'px,' + -en0 * V.oran / 2 + 'px)';
    goz.style.opacity = Math.min(ara(g, 0, .12), 1 - ara(k, .5, .95));
    if (t >= BEKLE + GEL + TAK) son(); else requestAnimationFrame(kare);
  }
  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(function (o) { addEventListener(o, son, { passive: true }); });
  // Fotoğraf hazır değilse en çok 1,5 saniye beklenir, sonra vazgeçilir
  var hazir = goz.decode ? goz.decode() : Promise.resolve();
  Promise.race([hazir.then(function () { return true; }), new Promise(function (r) { setTimeout(r, 1500, false); })])
    .then(function (v) { if (v) requestAnimationFrame(kare); else son(); }, son);
})();

/* Giriş sahnesi: deneme camını göz tablosunun üzerinde gezdirir */
(function () {
  'use strict';
  var sahne = document.getElementById('as-sahne');
  var mercek = document.getElementById('as-mercek');
  if (!sahne || !mercek) return;

  var net = mercek.querySelector('.as-tablo-net');
  var ipucu = sahne.querySelector('.as-ipucu');
  var sabit = window.GO && window.GO.hareketAz;
  var x = 0.56, y = 0.5, hx = x, hy = y;  // şimdiki ve hedef konum
  var sonEtkilesim = -1e9, t = 0, onceki = 0, kare = 0;
  var gorunur = false, surukle = null, uzerinde = false;

  function sinirla(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hedef(a, b) { hx = sinirla(a, 0.1, 0.9); hy = sinirla(b, 0.1, 0.9); }
  function yaz() {
    // Değerler yalnızca hareket eden iki öğeye yazılır; bütün çizimin stili yeniden hesaplanmaz
    var a = (x * 100).toFixed(2) + 'cqw', b = (y * 100).toFixed(2) + 'cqh';
    mercek.style.transform = 'translate3d(' + a + ',' + b + ',0)';
    net.style.transformOrigin = a + ' ' + b;
    net.style.transform = 'translate(calc(var(--cap) / 2 - ' + a + '),calc(var(--cap) / 2 - ' + b + ')) scale(.95)';
  }
  function etkilesim() {
    sonEtkilesim = performance.now();
    if (ipucu) ipucu.classList.add('gizlen');
    baslat();
  }

  function dongu(simdi) {
    kare = 0;
    var dt = Math.min(50, simdi - (onceki || simdi)) / 1000;
    onceki = simdi;
    var bosta = !sabit && !surukle && !uzerinde && document.activeElement !== mercek && simdi - sonEtkilesim > 3500;
    if (bosta) {
      // Satırların üzerinden ağır ağır geçen yol
      t += dt;
      hedef(0.5 + 0.17 * Math.sin(t * 0.52 + 0.36), 0.47 + 0.27 * Math.sin(t * 0.3 + 0.11));
    }
    var hiz = 1 - Math.exp(-dt * (bosta ? 1.6 : 14));
    if (sabit) hiz = 1;
    x += (hx - x) * hiz; y += (hy - y) * hiz;
    yaz();
    var duruyor = Math.abs(hx - x) + Math.abs(hy - y) < 0.0004;
    if (gorunur && !(sabit && duruyor)) kare = requestAnimationFrame(dongu);
    else onceki = 0;
  }
  function baslat() { if (!kare && gorunur) kare = requestAnimationFrame(dongu); }

  var dugme = sahne.querySelector('.as-hareket');
  function hareketYaz() { dugme.textContent = sabit ? 'Hareketi başlat' : 'Hareketi durdur'; }
  hareketYaz();
  dugme.hidden = false;
  dugme.addEventListener('click', function (e) {
    e.stopPropagation();
    sabit = !sabit;
    hx = x; hy = y; uzerinde = false; sonEtkilesim = -1e9;
    hareketYaz();
    baslat();
  });

  function konum(e) {
    var r = sahne.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  }

  // Fare: basmadan da cam imleci izler
  sahne.addEventListener('pointermove', function (e) {
    if (e.target === dugme || (sabit && !surukle)) return;
    var p = konum(e);
    if (surukle && e.pointerId === surukle.id) {
      hedef(p[0] - surukle.dx, p[1] - surukle.dy); etkilesim();
    } else if (e.pointerType === 'mouse') {
      uzerinde = true; hedef(p[0], p[1]); etkilesim();
    }
  });
  sahne.addEventListener('pointerleave', function () { uzerinde = false; });

  // Dokunma: camın kendisi sürüklenir, tablonun kalanı sayfayı kaydırır
  mercek.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    var p = konum(e);
    surukle = { id: e.pointerId, dx: p[0] - x, dy: p[1] - y };
    mercek.setPointerCapture(e.pointerId);
    etkilesim();
  });
  function birak() { surukle = null; }
  mercek.addEventListener('pointerup', birak);
  mercek.addEventListener('pointercancel', birak);
  // Tabloya kısa dokunuş camı oraya getirir
  sahne.addEventListener('click', function (e) { var p = konum(e); hedef(p[0], p[1]); etkilesim(); });

  mercek.addEventListener('keydown', function (e) {
    var a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!a) return;
    e.preventDefault();
    hedef(hx + a[0] * 0.05, hy + a[1] * 0.05);
    etkilesim();
  });

  // Önce sayfa açılsın, cam sonra gezinmeye başlasın
  function izle() { new IntersectionObserver(function (k) { gorunur = k[0].isIntersecting; baslat(); }).observe(sahne); }
  if (document.readyState === 'complete') setTimeout(izle, 1200); else addEventListener('load', function () { setTimeout(izle, 1200); });
})();

/* Gözlüğün hazırlanışı: adımlar sırayla ilerler, kişi seçince durur */
(function () {
  'use strict';
  var kap = document.getElementById('as-hazir');
  if (!kap) return;
  var foto = kap.querySelectorAll('.as-hazir-foto img'), adim = kap.querySelectorAll('li'), i = 0, saat = 0;
  function sec(n) {
    i = n;
    adim.forEach(function (e, k) {
      e.classList.toggle('secili', k === n);
      foto[k].classList.toggle('secili', k === n);
      e.querySelector('button').setAttribute('aria-pressed', k === n);
    });
  }
  function dur() { clearInterval(saat); saat = 0; }
  adim.forEach(function (e, n) {
    var baslik = e.querySelector('h3'), dugme = document.createElement('button');
    dugme.type = 'button';
    dugme.textContent = baslik.textContent;
    baslik.replaceChildren(dugme);
    function goster() { bitti = true; dur(); sec(n); }
    dugme.addEventListener('click', goster);
    e.addEventListener('pointerenter', function (o) { if (o.pointerType === 'mouse') goster(); });
  });
  sec(0);
  var bitti = matchMedia('(prefers-reduced-motion: reduce), (max-width: 900px)').matches;
  new IntersectionObserver(function (k) {
    dur();
    if (k[0].isIntersecting && !bitti) saat = setInterval(function () { if (i < adim.length - 1) sec(i + 1); else { bitti = true; dur(); } }, 3200);
  }, { threshold: .5 }).observe(kap);
})();
