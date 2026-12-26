/* Ziyaret kartları yalnızca açık sayfadaki alanları kullanır. */
(() => {
  'use strict';
  const alan = document.querySelector('.zk');
  if (!alan) return;
  const bul = secici => alan.querySelector(secici);
  const bolumler = [...alan.querySelectorAll('.zk-bolum')];
  const menu = bul('.zk-menu');
  const cevir = bul('#zk-cevir');
  const kopyala = bul('#zk-kopyala');
  const metin = bul('#zk-metin');
  const ornek = metin.textContent;
  const sonuc = bul('.zk-sonuc');
  const liste = bul('#zk-secili');
  const belge = bul('#zk-belge');
  const soru = belge.textContent;
  let acik;

  function hazirlik() {
    const yedek = bul('[name="yedek"]:checked')?.value;
    const recete = bul('[name="recete"]:checked')?.value;
    bul('#zk-yedek').hidden = yedek !== 'var';
    const notlar = { var: 'Yedek gözlüğüm var.', yok: 'Yedek gözlüğüm yok.' };
    const receteler = {
      evet: 'Reçeteme erişebiliyorum.',
      hayir: 'Reçeteme erişemiyorum.',
      belirsiz: 'Reçeteme erişebileceğimden emin değilim.'
    };
    bul('#zk-hazirlik').textContent = [notlar[yedek], receteler[recete]].filter(Boolean).join(' ') ||
      'Varsa yedek gözlüğünüzü yanınıza alın.';
    belge.textContent = recete === 'evet' ? 'Yeni numaralı cam için elimdeki reçete yeterli mi?' : soru;
    const kalan = alan.querySelectorAll('.zk-liste input:not(:checked)').length;
    bul('.zk-kalan').textContent = kalan ? 'Teyit bekleyen ' + kalan + ' soru var.' : 'Tüm soruları işaretlediniz.';
  }

  function tarif() {
    const deger = id => bul('#zk-' + id).value.toLocaleLowerCase('tr');
    const cerceve = [deger('renk'), deger('bicim')].filter(Boolean).join(' ');
    const sap = deger('sap');
    const cam = deger('cam');
    const parcalar = [
      cerceve && cerceve + ' çerçeve',
      sap && sap + ' saplar',
      cam && cam + ' camlar',
      deger('iz'), deger('kilif')
    ].filter(Boolean);
    const hazir = parcalar.length > 0;
    bul('#zk-ornek').hidden = hazir;
    metin.textContent = hazir ? 'Gözlüğümü kaybettim. ' + parcalar.join(', ').replace(/^./, harf => harf.toLocaleUpperCase('tr')) + '.' : ornek;
    kopyala.hidden = !hazir;
    sonuc.textContent = '';
    return hazir;
  }

  function yonlendir() {
    const yer = bul('[name="yer"]:checked')?.value;
    alan.querySelectorAll('[data-yer]').forEach(p => { p.hidden = p.dataset.yer !== yer; });
  }

  function tercihler() {
    const secili = alan.querySelectorAll('#tercihler input:checked');
    liste.replaceChildren();
    secili.forEach(kutu => {
      const satir = document.createElement('li');
      satir.textContent = kutu.nextElementSibling.textContent;
      liste.append(satir);
    });
    bul('#tercihler .zk-not').hidden = !!secili.length;
    return secili.length > 0;
  }

  function cumle() {
    const secili = bul('[name="cumle"]:checked').closest('label').querySelector('span');
    bul('.zk-diller div:first-child p').textContent = secili.firstChild.textContent;
    bul('.zk-diller [lang="en"] p').textContent = secili.querySelector('span').textContent;
    cevir.setAttribute('aria-pressed', 'false');
  }

  function guncelle(bolum) {
    let hazir = true;
    switch (bolum.id) {
      case 'kayip': hazirlik(); break;
      case 'tarif': hazir = tarif(); yonlendir(); break;
      case 'tercihler': hazir = tercihler(); break;
      case 'iletisim': cumle(); break;
    }
    bolum.querySelectorAll('[data-goster],[data-yazdir]').forEach(dugme => { dugme.disabled = !hazir; });
  }

  function temizle(bolum) {
    bolum.querySelectorAll('input').forEach(kutu => { kutu.checked = kutu.defaultChecked; });
    bolum.querySelectorAll('select').forEach(secim => { secim.selectedIndex = 0; });
    guncelle(bolum);
  }

  function sunum(ac) {
    document.body.classList.toggle('zk-sunum', ac);
    const dugme = acik.querySelector('[data-goster]');
    dugme.textContent = ac ? 'Düzenle' : 'Mağazada göster';
    acik.querySelector('[data-temizle]').textContent = ac ? 'Kapat ve temizle' : 'Temizle';
    if (!ac) cevir.setAttribute('aria-pressed', 'false');
  }

  function odakla(oge) {
    oge.focus({ preventScroll: true });
    oge.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  function kartAc() {
    const hedef = bolumler.find(b => '#' + b.id === location.hash);
    const yeni = hedef || bolumler[0];
    if (acik) {
      sunum(false);
      if (acik !== yeni) temizle(acik);
    }
    acik = yeni;
    bolumler.forEach(b => { b.hidden = b !== acik; });
    menu.querySelectorAll('a').forEach(a => {
      if (a.hash === '#' + acik.id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
    if (hedef) {
      acik.querySelector('h2').focus({ preventScroll: true });
      menu.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }

  bolumler.forEach(bolum => {
    bolum.querySelector('.zk-sayfa').append(bul('#zk-islemler').content.cloneNode(true));
    bolum.addEventListener('change', e => {
      if (e.target.name === 'yer') return yonlendir();
      if (e.target.name === 'recete') bul('.zk-liste input').checked = false;
      guncelle(bolum);
    });
    bolum.querySelector('[data-goster]').addEventListener('click', () => {
      const buyut = !document.body.classList.contains('zk-sunum');
      sunum(buyut);
      odakla(bolum.querySelector(buyut ? '.zk-kagit' : 'h2'));
    });
    bolum.querySelector('[data-temizle]').addEventListener('click', () => {
      sunum(false);
      temizle(bolum);
      odakla(bolum.querySelector('h2'));
    });
    bolum.querySelector('[data-yazdir]').addEventListener('click', () => window.print());
    temizle(bolum);
  });

  cevir.addEventListener('click', () => {
    cevir.setAttribute('aria-pressed', String(cevir.getAttribute('aria-pressed') !== 'true'));
  });
  kopyala.addEventListener('click', async () => {
    const yazi = metin.textContent;
    try {
      await navigator.clipboard.writeText(yazi);
      if (metin.textContent === yazi) sonuc.textContent = 'Tarif kopyalandı.';
    } catch {
      if (metin.textContent !== yazi) return;
      window.getSelection()?.selectAllChildren(metin);
      sonuc.textContent = 'Tarif metnini seçip cihazınızın Kopyala komutunu kullanın.';
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('zk-sunum')) {
      sunum(false);
      odakla(acik.querySelector('[data-goster]'));
    }
  });
  window.addEventListener('hashchange', kartAc);
  window.addEventListener('pagehide', () => {
    sunum(false);
    temizle(acik);
  });
  alan.classList.add('zk-etkin');
  kartAc();
})();
