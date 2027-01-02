/* Güneş Optik – ortak davranışlar
   Menü, büyük yazı, "şu an açık mı", WhatsApp paneli, harita yükleme */
(function () {
  'use strict';

  window.GO = window.GO || {};
  // Tarayıcı geçmişteki alanları pageshow olayından sonra da geri yükleyebilir.
  window.GO.donuste = function (yenile) {
    // Önceki sayfa yeniden kuruluyorsa görselleri beklemeden de eşitle.
    var gezinme = performance.getEntriesByType('navigation')[0];
    if (gezinme && gezinme.type === 'back_forward') {
      document.addEventListener('DOMContentLoaded', yenile, { once: true });
    }
    window.addEventListener('pageshow', function () { setTimeout(yenile, 0); });
  };
  window.GO.ozelGun = function (tarih) {
    return tarih.endsWith('-01-01') ? 'Yılbaşı için çalışma saatini telefonla teyit edin.' : '';
  };
  window.GO.turkiyeSaati = turkiyeSaati;

  var WA_NUMARA = document.getElementById('wa-panel').dataset.numara;
  var doc = document.documentElement;

  /* ---------- Mobil menü ---------- */
  var menuDugme = document.querySelector('.menu-dugme');
  var menu = document.getElementById('ana-menu');
  if (menuDugme && menu) {
    function menuKapat() {
      menuDugme.setAttribute('aria-expanded', 'false');
      menu.classList.remove('acik');
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('acik')) {
        menuKapat();
        menuDugme.focus();
      }
    });
    document.addEventListener('click', function (e) {
      if ((!menu.contains(e.target) && !menuDugme.contains(e.target)) || e.target.closest('#ana-menu a')) menuKapat();
    });
    document.addEventListener('focusin', function (e) {
      if (!menu.contains(e.target) && !menuDugme.contains(e.target)) menuKapat();
    });
    menuDugme.addEventListener('click', function () {
      var acik = menuDugme.getAttribute('aria-expanded') === 'true';
      menuDugme.setAttribute('aria-expanded', String(!acik));
      menu.classList.toggle('acik', !acik);
    });
  }

  /* ---------- Büyük yazı ---------- */
  var yaziDugme = document.querySelector('.yazi-dugme');
  function yaziGuncelle() {
    var buyuk = doc.classList.contains('yazi-buyuk');
    if (yaziDugme) {
      yaziDugme.setAttribute('aria-pressed', String(buyuk));
      yaziDugme.title = buyuk ? 'Yazıları normale döndür' : 'Yazıları büyüt';
    }
  }
  if (yaziDugme) {
    yaziDugme.addEventListener('click', function () {
      doc.classList.toggle('yazi-buyuk');
      try {
        localStorage.setItem('go-yazi', doc.classList.contains('yazi-buyuk') ? 'buyuk' : 'normal');
      } catch (e) { /* gizli sekme vb. */ }
      yaziGuncelle();
    });
    yaziGuncelle();
  }

  /* ---------- Şu an açık mı? (Türkiye saatiyle) ---------- */
  var subeler = [];
  try {
    subeler = JSON.parse(document.getElementById('sube-verisi').textContent);
  } catch (e) { subeler = []; }

  var GUNLER = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var GUN_ADI = { sun: 'Pazar', mon: 'Pazartesi', tue: 'Salı', wed: 'Çarşamba', thu: 'Perşembe', fri: 'Cuma', sat: 'Cumartesi' };

  function turkiyeSaati() {
    // Tarayıcı hangi saat diliminde olursa olsun Türkiye saatini kullan
    var p = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Istanbul', year:'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', month:'2-digit', day:'2-digit', hourCycle:'h23'
    }).formatToParts(new Date());
    var o = {};
    p.forEach(function (x) { o[x.type] = x.value; });
    var gun = o.weekday.toLowerCase(), saat = o.hour + ':' + o.minute;
    return {
      gun: GUNLER.indexOf(gun), gunKodu: gun, saat: saat, dakika: dk(saat),
      tarih: function (fark) {
        return new Date(Date.UTC(+o.year, +o.month - 1, +o.day + fark)).toISOString().slice(0, 10);
      },
      sonraki: function (kod) { return (GUNLER.indexOf(kod) - GUNLER.indexOf(gun) + 7) % 7; }
    };
  }
  function dk(s) { var a = s.split(':'); return +a[0] * 60 + +a[1]; }

  function durumMetni(sube, t) {
    // Ocak ayındaki özel mesai teyit edilmeden olağan saati kesin bilgi olarak göstermeyin.
    var uyari = GO.ozelGun(t.tarih(0));
    if (uyari) return { acik:false, metin:uyari };
    var bugun = sube.hours[GUNLER[t.gun]];
    // Saatlerden sonra ek getirmemek için "Kapanış 19:00" biçimi kullanılıyor
    if (bugun && t.dakika >= dk(bugun[0]) && t.dakika < dk(bugun[1])) {
      return { acik: true, metin: 'Şu an açık. Kapanış ' + bugun[1] };
    }
    if (bugun && t.dakika < dk(bugun[0])) {
      return { acik: false, metin: 'Şu an kapalı. Açılış bugün ' + bugun[0] };
    }
    for (var i = 1; i <= 7; i++) {
      var g = GUNLER[(t.gun + i) % 7];
      var h = sube.hours[g];
      if (h) {
        uyari = GO.ozelGun(t.tarih(i));
        if (uyari) return {acik:false, metin:'Şu an kapalı. ' + uyari};
        return { acik: false, metin: 'Şu an kapalı. Açılış ' + (i === 1 ? 'yarın' : GUN_ADI[g].toLocaleLowerCase('tr')) + ' ' + h[0] };
      }
    }
    return { acik: false, metin: 'Şu an kapalı' };
  }

  var zamanlayici;
  function durumlariGuncelle() {
    clearTimeout(zamanlayici);
    zamanlayici = setTimeout(durumlariGuncelle, 60000 - Date.now() % 60000);
    var simdi = turkiyeSaati();
    document.querySelectorAll('[data-durum]').forEach(function (el) {
      var s = subeler.filter(function (x) { return x.id === el.getAttribute('data-durum'); })[0];
      if (!s) return;
      var d = durumMetni(s, simdi);
      if (el.textContent !== d.metin) el.textContent = d.metin;
      el.classList.toggle('durum-acik', d.acik);
      el.classList.toggle('durum-kapali', !d.acik);
    });
  }
  if (document.querySelector('[data-durum]')) {
    durumlariGuncelle();
    GO.donuste(durumlariGuncelle);
    document.addEventListener('visibilitychange', durumlariGuncelle);
  }

  /* ---------- WhatsApp paneli ---------- */
  var waDugme = document.querySelector('.wa-dugme');
  var waPanel = document.getElementById('wa-panel');
  var sonOdak = null;

  function panelAc(on, cagiran) {
    if (!waPanel) return;
    if (on) {
      sonOdak = cagiran || waDugme;
      waPanel.hidden = false;
      if (waPanel.showModal) waPanel.showModal();
      waPanel.scrollTop = 0;
      waDugme.setAttribute('aria-expanded', 'true');
      requestAnimationFrame(function () { waPanel.classList.add('gorunur'); });
      var ilk = waPanel.querySelector('input:checked') || waPanel.querySelector('input, textarea, button');
      if (ilk) ilk.focus({ preventScroll: true });
    } else {
      waPanel.classList.remove('gorunur');
      waDugme.setAttribute('aria-expanded', 'false');
      if (waPanel.close) waPanel.close();
      waPanel.hidden = true;
      if (sonOdak) sonOdak.focus({ preventScroll: true });
    }
  }

  if (waDugme && waPanel) {
    var magaza = document.querySelector('.sube-bas[data-sube]');
    if (magaza) {
      var s = subeler.find(function (b) { return b.id === magaza.dataset.sube; });
      if (s) waPanel.querySelectorAll('input[name="wa-sube"]').forEach(function (r) {
        if (r.value === s.label + ' (' + s.area + ')') r.checked = true;
      });
    }
    waDugme.addEventListener('click', function () { panelAc(waDugme.getAttribute('aria-expanded') !== 'true'); });
    waPanel.querySelector('.wa-kapat').addEventListener('click', function () { panelAc(false); });
    waPanel.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var ilk = waPanel.querySelector('.wa-kapat'), son = waPanel.querySelector('.wa-ara a:last-child');
      if (e.shiftKey && e.target === ilk || !e.shiftKey && e.target === son) {
        e.preventDefault();
        (e.shiftKey ? son : ilk).focus();
      }
    });
    waPanel.addEventListener('cancel', function (e) { e.preventDefault(); panelAc(false); });
    waPanel.addEventListener('click', function (e) {
      if (e.target !== waPanel) return;
      var r = waPanel.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) panelAc(false);
    });

    waPanel.querySelector('.wa-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var sube = (f.querySelector('input[name="wa-sube"]:checked') || {}).value || '';
      var konu = (f.querySelector('input[name="wa-konu"]:checked') || {}).value || '';
      var satirlar = ['Merhaba, web sitenizden yazıyorum.'];
      if (sube) satirlar.push('Şube: ' + sube);
      if (konu) satirlar.push('Konu: ' + konu);
      window.open('https://wa.me/' + WA_NUMARA + '?text=' + encodeURIComponent(satirlar.join('\n')), '_blank', 'noopener,noreferrer');
    });
  }

  // Sayfadaki "WhatsApp'tan yazın" düğmeleri paneli açar; data-wa-konu ile konu seçili gelir
  document.querySelectorAll('[data-wa]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      if (!waPanel) return;
      e.preventDefault();
      var konu = el.getAttribute('data-wa-konu');
      var sube = el.getAttribute('data-wa-sube');
      if (konu) {
        var k = waPanel.querySelector('input[name="wa-konu"][value="' + konu + '"]');
        if (k) k.checked = true;
      }
      if (sube) {
        waPanel.querySelectorAll('input[name="wa-sube"]').forEach(function (r) {
          if (r.value.indexOf(sube) !== -1) r.checked = true;
        });
      }
      panelAc(true, el);
    });
  });

  /* ---------- Sürgülerin dolu kısmı ---------- */
  function surguDoldur(el) {
    var min = parseFloat(el.min || 0), max = parseFloat(el.max || 100), v = parseFloat(el.value);
    el.style.setProperty('--dolu', ((v - min) / (max - min) * 100) + '%');
  }
  document.querySelectorAll('input.surgu').forEach(function (el) {
    surguDoldur(el);
    el.addEventListener('input', function () { surguDoldur(el); });
  });

  GO.donuste(function () {
    document.querySelectorAll('input.surgu').forEach(surguDoldur);
  });

  // Demoların kullanabileceği küçük yardımcılar
  window.GO.surguDoldur = surguDoldur;
  window.GO.hareketAz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.GO.sayi = function (n, basamak) {
    // Türkçe sayı: ondalık virgül, eksi işareti (−)
    var s = Math.abs(n).toFixed(basamak == null ? 2 : basamak).replace('.', ',');
    return (n < 0 ? '−' : n > 0 ? '+' : '') + s;
  };

  /* ---------- Harita: tıklanınca yüklenir ---------- */
  document.querySelectorAll('[data-harita]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var kutu = btn.closest('.harita-kutu');
      var ifr = document.createElement('iframe');
      ifr.src = btn.getAttribute('data-harita');
      ifr.title = btn.getAttribute('data-baslik') || 'Harita';
      ifr.loading = 'lazy';
      ifr.referrerPolicy = 'no-referrer';
      kutu.innerHTML = '';
      kutu.appendChild(ifr);
    });
  });
})();
