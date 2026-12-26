(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const panel = el('rota');
  const subeler = JSON.parse(el('sube-verisi').textContent);
  const yer = el('plan-yer'), gun = el('plan-gun'), saat = el('plan-saat');
  const satirlar = subeler.map(sube => {
    const li = panel.querySelector('[data-sube="' + sube.id + '"]');
    const yol = li.querySelector('.baglanti');
    return { sube, li, yol, adres: yol.href, etiket: li.querySelector('.plan-saat') };
  });
  const parcalar = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date());
  const deger = tip => parcalar.find(p => p.type === tip).value;
  gun.value = deger('weekday').toLowerCase();
  saat.value = deger('hour') + ':' + deger('minute');

  function hesapla() {
    const baslangic = yer.value ? yer.value + ', ' + yer.selectedOptions[0].parentElement.label + ', Türkiye' : '';
    const hat = el('plan-hat');
    if (hat) {
      const rehber = yer.value === 'Ula' ? 'ula' : yer.value === 'Yatağan' ? 'yatagan' : '';
      hat.parentElement.hidden = !rehber;
      if (rehber) {
        hat.href = '#hat-' + rehber;
        hat.textContent = yer.value + ' otobüs hattı ve dönüş bilgisi';
      }
    }
    const varis = saat.value;
    let adet = 0;
    for (const { sube, li, yol, adres, etiket } of satirlar) {
      const zaman = sube.hours[gun.value];
      const acik = Boolean(zaman && varis >= zaman[0] && varis < zaman[1]);
      if (acik) adet++;
      li.classList.toggle('plan-acik', acik);
      etiket.textContent = zaman
        ? (varis ? (acik ? 'Açık, ' : 'Kapalı, ') : '') + zaman.join('–')
        : 'Gün boyu kapalı';
      const url = new URL(adres);
      if (baslangic) url.searchParams.set('origin', baslangic);
      yol.href = url.href;
    }
    el('plan-ozet').textContent = !varis ? 'Lütfen bir varış saati seçin.'
      : gun.selectedOptions[0].text + ' ' + varis + (adet ? ' için ' + adet + ' şube açık.' : ' için açık şube bulunmuyor.');
  }

  for (const alan of [yer, gun, saat]) alan.addEventListener('input', hesapla);
  hesapla();
  panel.hidden = false;
})();
