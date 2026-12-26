(() => {
  'use strict';

  // Sadece mesul müdürün onayladığı kapsam ve personelin tarihli bildirimleri.
  // Biçim ve yayından kaldırma adımları notlar/gelisim27/onarim.md içinde.
  const bildirimler = [];
  const sayfa = document.querySelector('.onarim');
  const el = id => document.getElementById('on-' + id);
  const gun = el('gun'), saat = el('saat'), alis = el('alis'), sube = el('sube');
  const secimler = sayfa.querySelector('.on-plan');
  let subeler;
  try {
    subeler = JSON.parse(document.getElementById('sube-verisi').textContent);
  } catch {
    return; // HTML'deki şube telefonları ve parça rehberi çalışmaya devam eder.
  }
  const satirlar = [...sayfa.querySelectorAll('[data-yer]')].map(li => ({
    li, yer: subeler.find(s => s.id === li.dataset.yer)
  }));
  if (satirlar.some(s => !s.yer?.hours)) return;

  const takvim = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const gunAdi = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul', weekday: 'long', day: 'numeric', month: 'long'
  });
  const hafta = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const tarih = (gun, saat) => Date.parse(gun + 'T' + saat + ':00+03:00');
  function gunleriYaz(bugun) {
    if (gun.options[0]?.value === bugun) return;
    const onceki = gun.value;
    gun.replaceChildren();
    for (let i = 0; i < 7; i++) {
      const an = new Date(tarih(bugun, '12:00') + i * 86400000);
      const ad = (i === 0 ? 'Bugün, ' : i === 1 ? 'Yarın, ' : '') + gunAdi.format(an);
      gun.add(new Option(ad, takvim.format(an)));
    }
    if (onceki && onceki >= bugun) gun.value = onceki;
    if (gun.selectedIndex < 0) gun.selectedIndex = 0;
    if (onceki && onceki !== gun.value) saat.value = '';
  }

  function bildirim(id, parca, hasar, aralik, simdi) {
    if (!navigator.onLine || !saat.value || parca === 'diger' || alis.value === 'belirsiz') return;
    const eslesen = bildirimler.filter(b => {
      if (!b || b.sube !== id || b.parca !== parca || b.hasar !== hasar ||
          b.alis !== alis.value || b.gun !== gun.value) return false;
      if (![b.teyit, b.baslangic, b.bitis].every(s => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s))) return false;
      return aralik[0] <= b.baslangic && b.baslangic <= saat.value && saat.value < b.bitis &&
        b.bitis <= aralik[1] && b.teyit <= b.baslangic && tarih(b.gun, b.teyit) <= simdi &&
        simdi < tarih(b.gun, b.bitis);
    });
    // Çakışan veya eksik bildirimlerde yalnız telefonla teyit.
    if (eslesen.length !== 1) return;
    const b = eslesen[0];
    const zaman = b.baslangic + '–' + b.bitis + ' için şubenin ' + b.teyit + ' bildirimi';
    if (b.durum === 'alis-kapsam-disi' && b.alis === 'baska') {
      return zaman + ' bu aralıkta başka mağazadan alınan gözlükleri kapsamıyor.';
    }
    if (b.durum === 'hasar-kapsam-disi') return zaman + ' seçtiğiniz hasarı kapsamıyor.';
    if (b.durum === 'inceleme') {
      return 'Şube saat ' + b.teyit + ' itibarıyla ' + b.baslangic + '–' + b.bitis +
        ' arasında bu çerçeveyi inceleyebileceğini bildirdi. Yola çıkmadan tekrar arayın.';
    }
  }

  let yenile;
  function guncelle() {
    const simdi = Date.now();
    gunleriYaz(takvim.format(simdi));
    const tarihAn = new Date(tarih(gun.value, '12:00'));
    const haftaGunu = hafta[tarihAn.getUTCDay()];
    const gecmis = saat.value && tarih(gun.value, saat.value) + 60000 <= simdi;
    const parca = sayfa.querySelector('[name="on-parca"]:checked').value;
    const hasar = sayfa.querySelector('[data-parca="' + parca + '"] input:checked');
    const uyari = el('uyari');
    uyari.hidden = !gecmis;
    uyari.textContent = gecmis ? 'Bu saat geçti. Lütfen yeni bir varış saati seçin.' : '';

    for (const {li, yer} of satirlar) {
      const aralik = yer.hours[haftaGunu];
      const ozelGun = gun.value.endsWith('-01-01');
      const acik = !ozelGun && aralik && saat.value >= aralik[0] && saat.value < aralik[1];
      const zaman = ozelGun ? 'Yılbaşı saatlerini telefonla teyit edin.' : !aralik ? 'Gün boyu kapalı' : (!saat.value || gecmis ? 'Çalışma saatleri ' :
        acik ? 'Bu saatte açık · ' : 'Bu saatte kapalı · ') + aralik.join('–');
      const bilgi = acik && !gecmis && bildirim(yer.id, parca, hasar.value, aralik, simdi);
      const durum = bilgi || 'İnceleme için güncel teyit yok. Lütfen arayın.';
      li.querySelector('.on-zaman').textContent = zaman;
      li.querySelector('.on-durum').textContent = durum;
      li.querySelector('.on-durum').classList.toggle('on-teyit', Boolean(bilgi));
      if (yer.id !== sube.value) continue;

      const gunMetni = gun.selectedIndex === 0 ? 'Bugün' : gun.selectedIndex === 1 ? 'Yarın' : gunAdi.format(tarihAn) + ' günü';
      const varis = gunMetni + (saat.value && !gecmis ? ' saat ' + saat.value + ' civarında' : '');
      const soru = !aralik || (saat.value && !acik && !gecmis) || gecmis
        ? 'Hangi gün ve saatte çerçevemi gösterebilirim?'
        : varis + ' gelsem çerçeveme bakabilir misiniz?';
      const kaynak = { baska: ' Başka bir mağazadan aldım.', gunes: ' Güneş Optik’ten aldım.', belirsiz: '' };
      const metin = '“' + hasar.parentElement.textContent.trim() + kaynak[alis.value] + ' ' + soru +
        ' Tekrar gelmem gerekir mi?”';
      const ozet = yer.area + ' · ' + zaman + '. ' + durum;
      if (el('secilen').textContent !== ozet) el('secilen').textContent = ozet;
      if (el('cumle').textContent !== metin) el('cumle').textContent = metin;
      el('ara').href = 'tel:' + yer.tel;
      el('ara').querySelector('span').textContent = yer.area + ' şubesini ara';
    }
    // Teyidin bittiği dakikada açık sekmedeki metni de kaldır.
    clearTimeout(yenile);
    yenile = setTimeout(guncelle, 60000 - simdi % 60000);
  }

  guncelle();
  secimler.hidden = sube.parentElement.hidden = el('ara').hidden = false;
  sayfa.addEventListener('input', guncelle);
  for (const olay of ['pageshow', 'online', 'offline', 'focus']) window.addEventListener(olay, guncelle);
  document.addEventListener('visibilitychange', guncelle);
})();
