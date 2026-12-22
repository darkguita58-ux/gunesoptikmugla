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

  function konum(e) {
    var r = sahne.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  }

  // Fare: basmadan da cam imleci izler
  sahne.addEventListener('pointermove', function (e) {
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
