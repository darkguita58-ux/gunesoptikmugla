/* Çerçeve seçimi: yüz fotoğrafı, yüz hattı ve üzerine oturan çerçeve.
   Ölçüler (göz konumu, yüz genişliği, hat) cerceve-veri.js içinde. */
(function () {
  'use strict';
  var V = window.GO_YUZ, kap = document.getElementById('cs');
  if (!V || !kap) return;
  var tek = function (s, k) { return (k || document).querySelector(s); };
  var tum = function (s, k) { return [].slice.call((k || document).querySelectorAll(s)); };
  var az = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var kok = tek('.cs-yuz', kap).getAttribute('src').replace(/[^/]*$/, '');

  var CERCEVE = { klasik: 'Klasik kemik', yuvarlak: 'Yuvarlak metal', kare: 'Kalın kare', dikdortgen: 'İnce dikdörtgen', panto: 'Panto', damla: 'Damla', kelebek: 'Kelebek' };
  var SEKIL = {
    oval: ['Oval yüz', 'Yüzün boyu eninden biraz uzundur, alın çeneden hafifçe geniştir ve çene yumuşak döner.',
      'Oranlar dengeli olduğundan çoğu çerçeve biçimi uyum sağlar. Çerçevenin yüzle aynı genişlikte olması yeterlidir.', ['klasik', 'panto', 'damla']],
    yuvarlak: ['Yuvarlak yüz', 'Yüzün eni ve boyu birbirine yakındır, yanaklar dolgun, çene hattı yumuşaktır.',
      'Köşeli ve yatay hatlı çerçeveler yüze açı kazandırır, daha uzun görünmesine yardımcı olur.', ['kare', 'dikdortgen', 'klasik']],
    kare: ['Kare yüz', 'Alın, elmacık kemikleri ve çene birbirine yakın genişliktedir. Çene hattı belirgin ve köşelidir.',
      'Yuvarlak hatlı çerçeveler köşeli çene hattını yumuşatır.', ['yuvarlak', 'panto', 'damla']],
    kalp: ['Kalp yüz', 'Alın geniş, elmacık kemikleri belirgin, çene dar ve sivridir.',
      'Altı yumuşak dönen, hafif görünümlü çerçeveler geniş alın ile dar çeneyi dengeler.', ['panto', 'yuvarlak', 'damla']],
    uzun: ['Uzun yüz', 'Yüzün boyu eninden belirgin biçimde uzundur. Yanak hattı düz iner.',
      'Cam yüksekliği fazla olan çerçeveler yüzü ortadan böler ve daha kısa gösterir. Çok alçak çerçeveler bu etkiyi vermez.', ['kare', 'klasik', 'damla']],
    elmas: ['Elmas yüz', 'En geniş yer elmacık kemikleridir. Alın ve çene daha dardır.',
      'Üst hattı belirgin çerçeveler dikkati gözlere toplar, altı yuvarlak olanlar elmacık kemiklerini yumuşatır.', ['kelebek', 'panto', 'yuvarlak']]
  };
  var SIRA = Object.keys(SEKIL);
  var cins = 'k', sekil = 'oval', cerceve = 'klasik';

  function oner() { return SEKIL[sekil][3].map(function (c) { return c === 'kelebek' && cins === 'e' ? 'klasik' : c; }); }

  function yerlestir(sahne, yuz, ad, kat) {
    var g = tek('.cs-gozluk', sahne), y = V.yuz[yuz], c = V.cerceve[ad];
    var en = y.en * c.en * (kat || 1), boy = en * c.oran;
    g.style.width = en / 8.96 + '%';
    g.style.left = (y.x - en / 2) / 8.96 + '%';
    g.style.top = (y.y - boy * c.goz) / 10 + '%';
    g.style.rotate = y.aci + 'deg';
    g.style.setProperty('--gy', c.goz * 100 + '%');
  }
  function yeniden(el, sinif) { el.classList.remove(sinif); void el.getBoundingClientRect(); el.classList.add(sinif); }
  function hat(svg, y) {
    svg.innerHTML = '<path class="hat" pathLength="1" d="' + y.hat + '"/>' + y.enler.map(function (e, i) {
      return '<path class="en" pathLength="1" style="--s:' + i + '" d="M' + e[0] + ' ' + e[2] + 'H' + e[1] + '"/>';
    }).join('');
  }

  var sahne = document.getElementById('cs-sahne'), svg = tek('.cs-cizim', sahne), goz = tek('.cs-gozluk', sahne);
  var liste = document.getElementById('cs-liste'), cizgi = document.getElementById('cs-cizgi'), zaman = [];

  function takSonra(ms) {
    zaman.forEach(clearTimeout); zaman = [];
    goz.classList.remove('tak'); goz.style.opacity = 0;
    zaman.push(setTimeout(function () {
      tek('img', goz).src = kok + 'c-' + cerceve + '.webp';
      yerlestir(sahne, cins + '-' + sekil, cerceve);
      goz.style.opacity = ''; yeniden(goz, 'tak'); svg.classList.add('soluk');
    }, ms));
  }
  function listeYaz() {
    var o = oner();
    liste.innerHTML = o.concat(Object.keys(CERCEVE).filter(function (c) { return o.indexOf(c) < 0; })).map(function (c) {
      return '<label><input type="radio" name="cs-c" value="' + c + '"' + (c === cerceve ? ' checked' : '') + '><span><img src="' + kok + 'c-' + c + '-288.webp" alt="" loading="lazy">' + CERCEVE[c] + '<small>' + (o.indexOf(c) < 0 ? '' : 'Önerilen') + '</small></span></label>';
    }).join('');
  }
  var tekrar = document.createElement('button');
  tekrar.type = 'button';
  tekrar.className = 'dugme dugme-ikincil';
  tekrar.textContent = 'Yüz fotoğrafı yüklenemedi. Yeniden dene';
  tekrar.addEventListener('click', function () { kap.focus({ preventScroll: true }); yuzGoster(cerceve); });
  function yuzGoster(secili) {
    var ad = cins + '-' + sekil, s = SEKIL[sekil], yeni = new Image();
    cerceve = secili || oner()[0];
    document.getElementById('cs-ad').textContent = s[0];
    document.getElementById('cs-tanim').textContent = s[1];
    document.getElementById('cs-oneri').textContent = s[2];
    listeYaz();
    goz.style.opacity = 0;
    yeni.className = 'cs-yuz gelen'; yeni.alt = ''; yeni.width = 896; yeni.height = 1088;
    yeni.onerror = function () {
      if (ad !== cins + '-' + sekil) return;
      dur();
      sahne.hidden = true;
      sahne.after(tekrar);
    };
    yeni.onload = function () {
      if (ad !== cins + '-' + sekil) return;
      tekrar.remove();
      sahne.hidden = false;
      var eski = tum('.cs-yuz', sahne);
      sahne.insertBefore(yeni, svg);
      setTimeout(function () { eski.forEach(function (e) { e.remove(); }); }, 650);
      svg.classList.remove('soluk'); svg.classList.remove('ciz'); hat(svg, V.yuz[ad]); yeniden(svg, 'ciz');
      takSonra(az || !cizgi.checked ? 200 : 1900);
    };
    yeni.src = kok + ad + '.webp';
  }
  function sec(ad, deger) { var r = tek('input[name="' + ad + '"][value="' + deger + '"]', kap); if (r) r.checked = true; }

  /* Kendiliğinden gösterim: kişi dokunana kadar yüz şekilleri sırayla gelir */
  var dugme = tek('.cs-dur', kap), oynuyor = !az, gorunur = false, sayac = 0;
  function dugmeYaz() {
    tek('span', dugme).textContent = oynuyor ? 'Durdur' : 'Sırayla göster';
    tek('.cs-dur-ikon', dugme).setAttribute('d', oynuyor ? 'M5 3h4v14H5zM11 3h4v14h-4z' : 'M5 3l12 7-12 7z');
  }
  function kur() { clearTimeout(sayac); if (oynuyor && gorunur) sayac = setTimeout(ilerle, 5600); }
  function ilerle() {
    var o = oner(), i = o.indexOf(cerceve);
    if (i > -1 && i < 1) { cerceve = o[i + 1]; sec('cs-c', cerceve); takSonra(150); }
    else { sekil = SIRA[(SIRA.indexOf(sekil) + 1) % SIRA.length]; sec('cs-sekil', sekil); yuzGoster(); }
    kur();
  }
  function dur() { oynuyor = false; clearTimeout(sayac); dugmeYaz(); }
  dugme.addEventListener('click', function () { if (oynuyor) dur(); else { oynuyor = true; dugmeYaz(); ilerle(); } });
  new IntersectionObserver(function (k) { gorunur = k[0].isIntersecting; kur(); }, { threshold: .35 }).observe(sahne);

  kap.addEventListener('change', function (e) {
    var t = e.target;
    if (t === cizgi) { svg.classList.toggle('kapali', !cizgi.checked); return; }
    dur();
    if (t.name === 'cs-cins') { cins = t.value; yuzGoster(); }
    else if (t.name === 'cs-sekil') { sekil = t.value; yuzGoster(); }
    else if (t.name === 'cs-c') { cerceve = t.value; takSonra(120); }
  });

  /* Statik örneğin yerine aynı yüzü deneme alanında aç. */
  function yuzBaglantisi() {
    var capa = location.hash.slice(1);
    if (SIRA.indexOf(capa) < 0) return false;
    dur();
    sekil = capa;
    sec('cs-sekil', sekil);
    yuzGoster();
    kap.focus({ preventScroll: true });
    kap.scrollIntoView({ block: 'start', behavior: 'instant' });
    return true;
  }
  tek('.cs-rehber').hidden = true;
  kap.hidden = false;
  if (!yuzBaglantisi()) { dugmeYaz(); yuzGoster(); }
  addEventListener('hashchange', yuzBaglantisi);

  /* Üç soru */
  var soru = document.getElementById('cs-soru'), sonuc = document.getElementById('cs-sonuc'), bulunan = 'oval';
  soru.addEventListener('change', function () {
    var f = new FormData(soru), b = f.get('boy'), e = f.get('en'), c = f.get('cene');
    if (!b || !e || !c) return;
    if (b === 'uzun') bulunan = 'uzun';
    else if (c === 'koseli') bulunan = 'kare';
    else if (c === 'sivri') bulunan = e === 'elmacik' ? 'elmas' : 'kalp';
    else bulunan = b === 'esit' ? 'yuvarlak' : 'oval';
    tek('strong', sonuc).textContent = SEKIL[bulunan][0] + ' şekline yakınsınız.';
    tek('span', sonuc).textContent = SEKIL[bulunan][2];
    sonuc.hidden = false;
  });
  tek('a', sonuc).addEventListener('click', function () { dur(); sekil = bulunan; sec('cs-sekil', sekil); yuzGoster(); });

  /* Ölçü sürgüsü */
  var os = document.getElementById('cs-olcu-sahne'), en = document.getElementById('cs-en'), oy = V.yuz['e-oval'];
  function olcu() {
    var v = +en.value, d = v < 91 ? 0 : v > 111 ? 2 : 1;
    yerlestir(os, 'e-oval', 'klasik', v / 100);
    document.getElementById('cs-en-d').textContent = ['Dar', 'Dengeli', 'Geniş'][d];
    document.getElementById('cs-olcu-yazi').textContent = [
      'Dar çerçeve şakaklara baskı yapar, yüzü olduğundan geniş gösterir. Gözler camın dış kenarına yaklaşır.',
      'Çerçeve yüzle aynı genişlikte bitiyor. Gözler camların ortasına yakın.',
      'Geniş çerçeve burundan kayar. Gözler camın iç kenarında kalır, numaralı camda kalınlık ve ağırlık artar.'][d];
  }
  tek('.cs-cizim', os).innerHTML = [oy.x - oy.en / 2, oy.x + oy.en / 2].map(function (x) { return '<path class="en" d="M' + x + ' ' + (oy.y - 130) + 'v260"/>'; }).join('');
  en.addEventListener('input', olcu); olcu();
  GO.donuste(function () {
    var yeniCins = tek('[name="cs-cins"]:checked', kap).value;
    var yeniSekil = tek('[name="cs-sekil"]:checked', kap).value;
    var secili = tek('[name="cs-c"]:checked', kap);
    if (yeniCins !== cins || yeniSekil !== sekil) {
      dur(); cins = yeniCins; sekil = yeniSekil;
      yuzGoster(secili && secili.value !== cerceve ? secili.value : null);
    } else if (secili && secili.value !== cerceve) {
      dur(); cerceve = secili.value; takSonra(120);
    }
    svg.classList.toggle('kapali', !cizgi.checked);
    soru.dispatchEvent(new Event('change'));
    olcu();
  });

  /* 52 □ 18 çizimi */
  var c = V.cerceve.klasik, s = document.getElementById('cs-sayi-svg');
  function ciz() {
    var r = s.getBoundingClientRect(), i = tek('img', s.parentNode).getBoundingClientRect();
    if (!r.width || !i.width) return;
    var X = function (o) { return i.left - r.left + o * i.width; }, alt = i.top - r.top + i.height, ust = i.top - r.top, h = '';
    s.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
    [[c.camX[0], c.camX[1], alt + 20, '52', 1], [c.camX[1], 1 - c.camX[1], ust - 16, '18', -1]].forEach(function (m) {
      var a = X(m[0]), b = X(m[1]), y = m[2];
      h += '<path d="M' + a + ' ' + (y - 8) + 'v16M' + b + ' ' + (y - 8) + 'v16M' + a + ' ' + y + 'H' + b + '" stroke="#D11F2D" stroke-width="2.5" fill="none"/>' +
        '<text x="' + (a + b) / 2 + '" y="' + (m[4] > 0 ? y + 28 : y - 14) + '" text-anchor="middle" font-family="Bitter,serif" font-weight="800" font-size="21" fill="#A8141F">' + m[3] + ' mm</text>';
    });
    s.innerHTML = h;
  }
  tek('img', s.parentNode).addEventListener('load', ciz); addEventListener('resize', ciz);
  new IntersectionObserver(ciz).observe(s);
})();
