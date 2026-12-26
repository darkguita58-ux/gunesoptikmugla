// Varsayılan kapalıdır. Olayda yalnızca sabit eylem ve şube kodu bulunur.
(() => {
  'use strict';
  const alan = document.querySelector('[data-olcum-alani]');
  if (!alan) return;
  const izin = alan.querySelector('input');
  const anahtar = 'go-olcum-izin-1';
  const subeler = JSON.parse(document.getElementById('sube-verisi').textContent);
  const esle = test => (subeler.find(test) || {}).id || 'genel';

  function oku() {
    try { return localStorage.getItem(anahtar) === 'evet'; }
    catch { return false; }
  }
  function guncelle() { izin.checked = oku(); }
  izin.addEventListener('change', () => {
    try {
      if (izin.checked) localStorage.setItem(anahtar, 'evet');
      else localStorage.removeItem(anahtar);
    } catch {
      alan.querySelector('[role=status]').textContent = 'Tercih kaydedilemedi. Ölçüm kapalı.';
    }
    guncelle();
  });
  guncelle();
  window.addEventListener('storage', guncelle);
  window.addEventListener('pageshow', guncelle);
  alan.hidden = false;
  function say(tur, sube) {
    if (!izin.checked || !oku() || location.hostname !== 'gunesoptikmugla.com') return;
    fetch('/_say', {method:'POST', credentials:'omit', keepalive:true, mode:'same-origin',
      redirect:'error', referrerPolicy:'no-referrer', cache:'no-store',
      headers:{'X-GO-Tur':tur, 'X-GO-Sube':sube, 'X-GO-Onay':'1'}
    }).catch(() => {});
  }
  const secilen = () => {
    const radio = document.querySelector('input[name="wa-sube"]:checked');
    return esle(b => radio && radio.value === b.label + ' (' + b.area + ')');
  };
  document.addEventListener('click', e => {
    if (!izin.checked || !e.isTrusted) return;
    const a = e.target.closest('a,[data-wa],.wa-dugme');
    if (!a) return;
    if (a.matches('[data-wa],.wa-dugme')) {
      if (document.querySelector('.wa-dugme').getAttribute('aria-expanded') === 'true') say('panel', secilen());
      return;
    }
    if (e.defaultPrevented) return;
    const konum = a.closest('[data-sube],[data-magaza]')?.dataset;
    if (a.protocol === 'tel:') {
      say('telefon', esle(b => a.getAttribute('href') === 'tel:' + b.tel));
    } else if (a.hostname === 'wa.me') {
      say('whatsapp', 'genel');
    } else if (konum && ['www.google.com','maps.apple.com','yandex.com.tr','www.bing.com'].includes(a.hostname)) {
      say('rota', esle(b => b.id === (konum.sube || konum.magaza)));
    } else if (a.closest('main') && /^\/(camlar|cerceve-secimi|rehber|ziyaret-kartlari|gozluk-onarimi)\//.test(location.pathname)
        && a.origin === location.origin && a.pathname.startsWith('/subeler/')) {
      say('rehber', esle(b => a.pathname === '/subeler/' + b.id + '/'));
    }
  });
  document.querySelector('.wa-form').addEventListener('submit', e => {
    if (e.isTrusted && e.defaultPrevented) say('whatsapp', secilen());
  });
})();
