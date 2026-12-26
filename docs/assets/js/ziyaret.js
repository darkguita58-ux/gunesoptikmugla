(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const panel = el('rota');
  const subeler = JSON.parse(el('sube-verisi').textContent);
  const yer = el('plan-yer'), gun = el('plan-gun'), saat = el('plan-saat');
  const hatlar = {
    'Ula': 'ula', 'Yatağan': 'yatagan', 'Akyaka': 'akyaka',
    'Marmaris': 'marmaris', 'Köyceğiz': 'koycegiz', 'Çine': 'otogar'
  };
  const metin = (tur, yazi) => {
    const dugum = document.createElement(tur);
    dugum.textContent = yazi;
    return dugum;
  };
  const saatYaz = zaman => zaman.replace(':', '.');
  const aralikYaz = (bas, son) => saatYaz(bas) + '–' + saatYaz(son);
  const dakika = zaman => Number(zaman.slice(0, 2)) * 60 + Number(zaman.slice(3, 5));
  function kalan(sure) {
    const s = Math.floor(sure / 60), d = sure % 60;
    return [s && s + ' saat', d && d + ' dakika'].filter(Boolean).join(' ');
  }

  // Yalnızca yerinde doğrulanmış alanları ekleyin. Yeniden ölçümde kaydı null yapın.
  // kontrol (YYYY-MM-DD), basamak, esikCm, gecisCm, kapi (metin), oturma (boolean), tarif.
  const girisKayitlari = { orhaniye: null, emirbeyazit: null, kotekli: null };
  function girisDetayi(kart, kayit) {
    if (!kayit || !/^\d{4}-\d{2}-\d{2}$/.test(kayit.kontrol)) return;
    const tarih = new Date(kayit.kontrol);
    if (isNaN(tarih) || tarih.toISOString().slice(0, 10) !== kayit.kontrol) return;
    const cm = sayi => sayi.toLocaleString('tr-TR') + ' cm';
    const olculer = [
      ['Basamak sayısı', Number.isInteger(kayit.basamak) && kayit.basamak >= 0 && String(kayit.basamak)],
      ['Eşik yüksekliği', Number.isFinite(kayit.esikCm) && kayit.esikCm >= 0 && cm(kayit.esikCm)],
      ['En dar net geçiş', Number.isFinite(kayit.gecisCm) && kayit.gecisCm > 0 && cm(kayit.gecisCm)],
      ['Kapı tipi', kayit.kapi],
      ['Oturma yeri', typeof kayit.oturma === 'boolean' && (kayit.oturma ? 'Var' : 'Yok')]
    ];
    if (!olculer.some(([, deger]) => deger) && !kayit.tarif) return;
    const bilgi = kart.querySelector('div');
    if (kayit.tarif) bilgi.append(metin('p', kayit.tarif));
    const liste = document.createElement('dl');
    for (const [ad, deger] of olculer) {
      liste.append(metin('dt', ad), metin('dd', deger || 'Doğrulanmadı'));
    }
    bilgi.append(liste, metin('p', 'Kontrol tarihi ' + kayit.kontrol.split('-').reverse().join('.')));
    el('giris-bilgi').textContent = 'Bebek arabası veya yürüteçle gelecekseniz doğrulanmamış giriş bilgilerini şubeyi arayarak teyit edin.';
    kart.dataset.olculdu = 'true';
  }

  const tumu = el('giris-tumu');
  let tumunuGoster = false;
  document.querySelectorAll('.sube-kartlar a[target="_blank"]').forEach(a => a.relList.add('noopener', 'noreferrer'));
  const satirlar = subeler.map(sube => {
    const li = panel.querySelector('[data-sube="' + sube.id + '"]');
    const yol = li.querySelector('.baglanti');
    yol.rel = 'noopener noreferrer';
    const kart = el('giris-' + sube.id);
    girisDetayi(kart, girisKayitlari[sube.id]);
    const telefon = kart.querySelector('a[href^="tel:"]').cloneNode(true);
    li.querySelector('div').append(telefon);
    const durum = metin('span', ''), varisGunu = metin('span', '');
    varisGunu.className = 'giris-gun';
    kart.querySelector('h4').append(varisGunu, durum);
    const yaz = metin('button', 'Tarifi yazdır');
    yaz.type = 'button';
    yaz.className = 'plan-islem giris-yaz';
    yaz.setAttribute('aria-label', 'Tarifi yazdır, ' + sube.area);
    yaz.addEventListener('click', () => {
      kart.classList.add('giris-baski');
      window.print();
    });
    kart.querySelector('.giris-yaz').replaceWith(yaz);
    return { sube, li, yol, adres: yol.href, etiket: li.querySelector('.plan-saat'), kart, durum, varisGunu };
  });
  window.addEventListener('afterprint', () => {
    for (const { kart } of satirlar) kart.classList.remove('giris-baski');
  });
  if (satirlar.some(({ kart }) => kart.dataset.olculdu)) {
    for (const { kart } of satirlar) {
      if (!kart.dataset.olculdu) kart.querySelector('div').append(metin('p', 'Giriş ölçüleri ve oturma yeri doğrulanmadı.'));
    }
  }
  const parcalar = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
    weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date());
  const deger = tip => parcalar.find(p => p.type === tip).value;
  gun.value = deger('weekday').toLowerCase();
  saat.value = deger('hour') + ':' + deger('minute');

  function hesapla() {
    const baslangic = yer.value ? yer.value + ', ' + yer.selectedOptions[0].parentElement.label + ', Türkiye' : '';
    const hat = el('plan-hat');
    if (hat) {
      const rehber = hatlar[yer.value];
      hat.parentElement.hidden = !rehber;
      if (rehber) {
        hat.href = '#hat-' + rehber;
        hat.textContent = rehber === 'otogar' ? 'Menteşe Otogarı’ndan aktarma' : yer.value + ' otobüs hattı ve dönüş bilgisi';
      }
    }
    const varis = saat.value;
    let adet = 0;
    for (const { sube, li, yol, adres, etiket, durum, varisGunu } of satirlar) {
      const zaman = sube.hours[gun.value];
      const acik = Boolean(zaman && varis >= zaman[0] && varis < zaman[1]);
      if (acik) adet++;
      li.classList.toggle('plan-acik', acik);
      varisGunu.textContent = gun.selectedOptions[0].text + ' ' + saatYaz(varis);
      durum.textContent = zaman
        ? (varis ? (acik ? 'Açık, ' : 'Kapalı, ') : '') + aralikYaz(...zaman) : 'Gün boyu kapalı';
      etiket.textContent = durum.textContent + (acik ? ' · Kapanışa ' + kalan(dakika(zaman[1]) - dakika(varis)) + ' kaldı' : '');
      const url = new URL(adres);
      if (baslangic) url.searchParams.set('origin', baslangic);
      yol.href = url.href;
    }
    const ozet = !varis ? 'Lütfen bir varış saati seçin.'
      : gun.selectedOptions[0].text + ' ' + saatYaz(varis) + (adet ? ' için ' + adet + ' şube açık.' : ' için açık şube bulunmuyor.');
    el('plan-ozet').textContent = ozet;
    el('giris-ozet').textContent = ozet + (!adet || tumunuGoster ? ' Tüm girişler listeleniyor.' : '');
    tumu.hidden = !adet || adet === subeler.length;
    tumu.textContent = tumunuGoster ? 'Yalnız açık şubeleri göster' : 'Tüm girişleri göster';
    for (const { li, kart } of satirlar) {
      kart.hidden = adet > 0 && !tumunuGoster && !li.classList.contains('plan-acik');
    }
  }

  tumu.addEventListener('click', () => {
    tumunuGoster = !tumunuGoster;
    hesapla();
  });
  for (const alan of [yer, gun, saat]) alan.addEventListener('input', () => {
    if (alan !== yer) tumunuGoster = false;
    hesapla();
  });
  hesapla();
  panel.hidden = false;
  tumu.parentElement.hidden = false;

  const form = el('teslim-form'), donusler = el('teslim-donusler');
  const sonuc = el('teslim-sonuc'), ara = el('teslim-ara');
  const [hazirGun, hazirSaat] = el('teslim-hazir').querySelectorAll('input');
  const gunler = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  // Tarihleri takvim günü olarak tut. Cihazın saat dilimi, haftanın gününü değiştirmesin.
  const tarihBicimi = new Intl.DateTimeFormat('tr-TR', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'
  });
  const tarihYaz = tarih => tarihBicimi.format(new Date(tarih));
  function aralikOku(alan) {
    const [tarih, bas, son] = [...alan.querySelectorAll('input')].map(girdi => girdi.value);
    return { tarih, bas, son };
  }

  // Açılış dahil, kapanış hariç. İlk görüşme ve tahmini hazırlık iki ayrı alt sınırdır.
  function kesisim(sube, aralik, enErken = '') {
    const { tarih, bas, son } = aralik;
    const mesai = sube.hours[gunler[new Date(tarih).getUTCDay()]];
    if (!mesai) return null;
    const ilk = [tarih + bas, tarih + mesai[0], enErken].sort().pop();
    const sonSaat = son < mesai[1] ? son : mesai[1];
    if (ilk >= tarih + sonSaat) return null;
    return { tarih, bas: ilk.slice(-5), son: sonSaat };
  }

  function birlestir(araliklar) {
    const liste = [];
    araliklar.sort((a, b) => (a.tarih + a.bas).localeCompare(b.tarih + b.bas));
    for (const aralik of araliklar) {
      const onceki = liste[liste.length - 1];
      if (onceki && aralik.tarih === onceki.tarih && aralik.bas <= onceki.son) {
        if (aralik.son > onceki.son) onceki.son = aralik.son;
      } else liste.push(aralik);
    }
    return liste;
  }

  function teslimHesapla() {
    const sube = subeler.find(s => s.id === el('teslim-sube').value);
    const kart = el('giris-' + sube.id);
    ara.href = 'tel:' + sube.tel;
    ara.replaceChildren(sube.area + ' şubesini arayın ', metin('span', kart.querySelector('a[href^="tel:"]').textContent));
    const ilk = aralikOku(el('teslim-ilk'));
    const donus = [...donusler.children].map(aralikOku);
    const tahmin = hazirGun.value + hazirSaat.value;
    el('teslim-temizle').hidden = !tahmin && hazirGun.validity.valid && hazirSaat.validity.valid;
    function uyari(mesaj) {
      sonuc.replaceChildren(metin('p', mesaj));
    }
    for (const [i, aralik] of [ilk, ...donus].entries()) {
      const ad = i ? i + '. dönüş seçeneği' : 'İlk görüşme';
      if (!aralik.tarih || !aralik.bas || !aralik.son) return uyari(ad + ' için tarihi ve saatleri tamamlayın.');
      if (aralik.bas >= aralik.son) return uyari(ad + ' için aynı gün içinde başlangıçtan daha geç bir bitiş saati seçin.');
    }
    if (!!hazirGun.value !== !!hazirSaat.value || !hazirGun.validity.valid || !hazirSaat.validity.valid) {
      return uyari('Tahmini hazır olma tarihini ve saatini birlikte girin veya tahmini kaldırın.');
    }
    if ([ilk, ...donus].some(a => a.tarih.endsWith('-01-01'))) {
      return uyari('Yılbaşı için olağan saatler geçerli olmayabilir. Lütfen şubeyi arayarak saatleri doğrulayın.');
    }
    const gorusme = kesisim(sube, ilk);
    if (!gorusme) return uyari(sube.area + ' şubesi ilk görüşme aralığında kapalı. Başka bir gün veya saat seçin.');

    const bitis = gorusme.tarih + gorusme.son;
    const sinir = tahmin > bitis ? tahmin : bitis;
    const uygun = [], nedenler = new Set();
    for (const aralik of donus) {
      const saatler = kesisim(sube, aralik, sinir);
      if (saatler) uygun.push(saatler);
      else {
        const neden = aralik.tarih + aralik.son <= bitis ? 'İlk görüşmeden sonraki bir saati seçin.'
          : !kesisim(sube, aralik) ? 'Bu saatlerde şube kapalı.' : 'Tahmini hazırlık saatinden sonra açık saat kalmıyor.';
        nedenler.add(tarihYaz(aralik.tarih) + ' ' + aralikYaz(aralik.bas, aralik.son) + ' · ' + neden);
      }
    }
    const liste = birlestir(uygun);
    const ozet = metin('strong', liste.length ? sube.area + ' için ' + liste.length + ' uygun aralık' : 'Ayrılmadan önce uygun saat kalmıyor.');
    sonuc.replaceChildren(metin('p', 'İlk görüşme · ' + tarihYaz(ilk.tarih) + ' ' + aralikYaz(gorusme.bas, gorusme.son)), ozet);
    if (liste.length) {
      const ul = document.createElement('ul');
      for (const aralik of liste) {
        const li = metin('li', tarihYaz(aralik.tarih));
        li.append(metin('strong', aralikYaz(aralik.bas, aralik.son)));
        ul.append(li);
      }
      sonuc.append(ul);
    }
    if (!tahmin) sonuc.append(metin('p', 'Hazırlık saati bilinmiyor. Yalnızca açık saatler gösteriliyor.'));
    for (const neden of nedenler) sonuc.append(metin('p', neden));
    if (liste.length) {
      const son = liste[liste.length - 1];
      sonuc.append(metin('p', '“' + tarihYaz(son.tarih) + ' günü ' + aralikYaz(son.bas, son.son) + ' arasında son ayar ve teslim tamamlanabilir mi?”'));
    }
  }

  function aralikEkle(tarih, bas = '', son = '') {
    const alan = donusler.firstElementChild.cloneNode(true);
    const girdiler = alan.querySelectorAll('input');
    girdiler.forEach((girdi, i) => { girdi.value = [tarih, bas, son][i]; });
    const sil = metin('button', 'Aralığı kaldır');
    sil.type = 'button';
    sil.className = 'plan-islem';
    sil.addEventListener('click', () => {
      alan.remove();
      sirala();
      el('teslim-ekle').focus();
      teslimHesapla();
    });
    alan.append(sil);
    donusler.append(alan);
    sirala();
    return girdiler[0];
  }
  function sirala() {
    [...donusler.children].forEach((alan, i) => {
      alan.querySelector('legend').textContent = (i + 1) + '. dönüş seçeneği';
    });
  }

  // Örnekteki perşembe geçince aynı gün dizisini gelecek haftalara taşı.
  const bugun = new Date([deger('year'), deger('month'), deger('day')].join('-'));
  const ornek = new Date('2027-01-07');
  if (ornek < bugun) ornek.setUTCDate(ornek.getUTCDate() + 7 * Math.ceil((bugun - ornek) / 604800000));
  const ornekGun = fark => new Date(ornek.getTime() + fark * 86400000).toISOString().slice(0, 10);
  el('teslim-ilk').querySelector('input').value = ornekGun(0);
  donusler.querySelector('input').value = ornekGun(1);
  aralikEkle(ornekGun(2), '15:15', '16:00');
  el('teslim-sifirla').addEventListener('click', () => {
    while (donusler.childElementCount > 1) donusler.lastElementChild.remove();
    form.querySelectorAll('input').forEach(girdi => { girdi.value = ''; });
    el('teslim-ilk').querySelector('input').focus();
    teslimHesapla();
  });
  el('teslim-ekle').addEventListener('click', () => {
    aralikEkle(aralikOku(donusler.lastElementChild).tarih).focus();
    teslimHesapla();
  });
  el('teslim-temizle').addEventListener('click', () => {
    hazirGun.value = hazirSaat.value = '';
    hazirGun.focus();
    teslimHesapla();
  });
  form.addEventListener('input', e => {
    // Bir şubenin hazırlık tahminini başka bir şubeye taşımayın.
    if (e.target === el('teslim-sube')) hazirGun.value = hazirSaat.value = '';
    teslimHesapla();
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    teslimHesapla();
    el('teslim-baslik').focus();
  });
  teslimHesapla();
  el('teslim-plani').querySelector('.teslim-ornek').open = false;
  form.hidden = false;
})();
