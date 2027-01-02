(() => {
  'use strict';

  const sayfa = document.querySelector('.et-sayfa');
  if (!sayfa) return;
  const bul = secici => sayfa.querySelector(secici);
  const alan = ad => bul('[name="' + ad + '"]');
  const gozlukler = ['a', 'b'].map(id => ({
    ad: id.toUpperCase(),
    kategori: alan(id + '-kategori'),
    harf: alan(id + '-harf'),
    onay: alan(id + '-kilavuz'),
    fis: bul('#et-' + id + ' .et-fis'),
    kod: bul('#et-kod-' + id),
    bilgi: bul('#et-bilgi-' + id)
  }));
  const baglanti = bul('#et-url');
  const amac = () => bul('[name="amac"]:checked').value;
  // Tarayıcı geri/ileri gezinmede formu geri yükleyebilir. Aynı değeri
  // yeniden yazmak hem yerleşimi hem de canlı bölge duyurusunu tekrarlar.
  function metin(oge, deger) {
    if (oge.textContent !== deger) oge.textContent = deger;
  }

  function etiket(g) {
    const kategori = g.kategori.value;
    const harf = g.harf.value;
    const kod = kategori + harf || '—';
    if (g.onay.disabled !== !harf) g.onay.disabled = !harf;
    const tur = g.onay.checked && harf ? (harf === 'P' ? 'Polarize' : 'Normal') : '';
    metin(g.fis, kod);
    metin(g.kod, g.ad + ' · ' + kod);
    const aciklama = tur ? tur + ' filtre' : harf ? 'Filtre türü için kılavuzu kontrol edin' : 'Filtre türü belirtilmemiş';
    metin(g.bilgi, (kategori ? 'Kategori ' + kategori : 'Kategori belirtilmemiş') + ' · ' + aciklama);
    return { ad: g.ad, kategori, tur };
  }

  function karsilastir() {
    const [a, b] = gozlukler.map(etiket);
    let ozet = 'İki kategoriyi karşılaştırmak için her iki etiketteki rakamı seçin.';
    if (a.kategori && b.kategori) {
      ozet = a.kategori === b.kategori
        ? 'İki gözlük de kategori ' + a.kategori + '.'
        : (a.kategori === '3' ? 'A' : 'B') + ' gözlüğü daha az görünür ışık geçirir.';
    }
    if (a.tur && b.tur) ozet += a.tur === b.tur ? ' Filtre türleri aynı.' : ' Filtre türleri farklı.';
    metin(bul('#et-ozet'), ozet);
    const polarize = [a, b].filter(g => g.tur === 'Polarize').map(g => g.ad);
    const hangi = polarize.length === 2 ? 'Her iki gözlükte de polarize filtre var. '
      : polarize.length ? polarize[0] + ' gözlüğünde polarize filtre var. '
      : 'Seçimlerinizde doğrulanmış bir polarize filtre yok. ';
    const not = {
      etiket: '',
      tekne: hangi + 'Teknede polarize cam, su yüzeyindeki parlamayı azaltabilir.',
      saat: hangi + 'Bazı spor saatlerinin ekranı polarize camdan bakıldığında açıya göre koyulaşabilir.'
    };
    metin(bul('#et-kullanim'), not[amac()]);
    if (!baglanti.parentElement.hidden) baglanti.parentElement.hidden = true;
    metin(bul('#karsilastir [role="status"]'), '');
  }

  // Bağlantıda yalnızca iki kod, ayrı kılavuz onayları ve kullanım amacı bulunur.
  function kartAdresi() {
    const kodlar = gozlukler.map(g => (g.kategori.value || '_') + (g.harf.value || '_'));
    const onaylar = gozlukler.map(g => Number(g.onay.checked)).join('');
    return location.href.split(/[?#]/)[0] + '#kart=' + [...kodlar, onaylar, amac()].join('-');
  }

  function kartAc() {
    const sonuc = /^#kart=([23_][NP_])-([23_][NP_])-([01]{2})-(etiket|tekne|saat)$/.exec(location.hash);
    if (!sonuc) return;
    gozlukler.forEach((g, i) => {
      const [kategori, harf] = sonuc[i + 1];
      g.kategori.value = kategori === '_' ? '' : kategori;
      g.harf.value = harf === '_' ? '' : harf;
      g.onay.checked = harf !== '_' && sonuc[3][i] === '1';
    });
    bul('[name="amac"][value="' + sonuc[4] + '"]').checked = true;
    karsilastir();
    bul('#sonuc').scrollIntoView({behavior: 'instant'});
    return true;
  }

  bul('#et-kopyala').addEventListener('click', async () => {
    const durum = bul('#karsilastir [role="status"]');
    const url = kartAdresi();
    try {
      await navigator.clipboard.writeText(url);
      durum.textContent = 'Bağlantı kopyalandı. Açtığınızda iki etiket ve kullanım seçiminiz geri gelir.';
    } catch {
      baglanti.value = url;
      baglanti.parentElement.hidden = false;
      baglanti.focus();
      baglanti.select();
      durum.textContent = 'Seçili bağlantıyı kopyalayabilirsiniz.';
    }
  });
  gozlukler.forEach(g => {
    g.harf.addEventListener('change', () => { g.onay.checked = false; });
  });
  bul('#karsilastir').addEventListener('change', karsilastir);
  window.addEventListener('hashchange', kartAc);

  const suBul = bul('#et-su');
  const adimlar = bul('#et-adimlar');
  function bakim() {
    const [kum, tuz, krem, su, bez, sabun] = ['kum', 'tuz', 'krem', 'su', 'bez', 'sabun'].map(ad => alan(ad).checked);
    const izler = [kum && 'Kum', tuz && 'Tuz', krem && 'Güneş kremi'].filter(Boolean);
    const malzeme = [su && 'temiz su', bez && 'mikrofiber bez', sabun && 'uygun sabun'].filter(Boolean);
    metin(bul('#et-durum'), (izler.join(', ') || 'Genel bakım') + ' · ' + (malzeme.join(', ') || 'Malzeme yok'));
    const kalinti = kum && tuz ? 'kum ve tuz' : kum ? 'kum' : tuz ? 'tuz' : 'toz';
    const durula = 'Camları ve çerçeveyi ' + kalinti + ' kalmayana kadar temiz tatlı suyla durulayın.';
    const temizle = !krem ? 'Yüzeyde tanecik kalırsa ovalamadan yeniden durulayın.'
      : sabun ? 'Krem izi kalırsa kılavuzun izin verdiği losyonsuz sıvı sabundan bir damla kullanın. Nazikçe temizleyip tekrar durulayın.'
      : 'Krem izi kalırsa ovalamayın. Kılavuzda önerilen temizleyiciyi bulana kadar bekleyin.';
    const kurula = bez ? 'temiz mikrofiber bezle bastırmadan kurulayın.' : 'kendi hâlinde kurumaya bırakın.';
    metin(adimlar.children[0], su ? durula : 'Kuru silmeyin. Önce temiz tatlı su bulun.');
    metin(adimlar.children[1], su ? temizle : durula + (krem ? ' ' + temizle : ''));
    metin(adimlar.children[2], (krem && !sabun ? 'Krem izi tamamen çıkınca ' : 'Gözlüğü ') + kurula);
    if (suBul.hidden !== su) suBul.hidden = su;
    metin(bul('#bakim [role="status"]'), '');
  }
  bul('#et-malzemeler').addEventListener('change', bakim);
  suBul.addEventListener('click', () => {
    alan('su').checked = true;
    bakim();
    adimlar.focus();
  });

  // Çevrimdışı kopya yalnızca seçili sonuç metnini ve kaynakları içerir.
  function indir(id) {
    const kart = bul('#' + id).cloneNode(true);
    kart.querySelector('button')?.remove();
    const baslik = kart.querySelector('h2,h3');
    const belge = document.implementation.createHTMLDocument(baslik.textContent + ' | Güneş Optik');
    belge.documentElement.lang = 'tr';
    belge.head.insertAdjacentHTML('afterbegin', '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">');
    const stil = belge.createElement('style');
    stil.textContent = 'body{max-width:36rem;margin:2rem auto;padding:0 6%;font:1.1rem/1.55 system-ui,sans-serif;color:#1e2124}h1{font:700 1.7rem/1.2 Georgia,serif}a,strong{color:#a8141f}li{margin:.7em 0}.kucuk{font-size:.9rem;border-top:1px solid #d5dde0;padding-top:1rem}';
    belge.head.append(stil);
    const h1 = belge.createElement('h1');
    h1.textContent = baslik.textContent;
    baslik.replaceWith(h1);
    belge.body.innerHTML = '<strong>Güneş Optik Muğla</strong>';
    belge.body.append(kart);
    const dosya = new Blob(['<!doctype html>', belge.documentElement.outerHTML], {type: 'text/html;charset=utf-8'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(dosya);
    a.download = id === 'sonuc' ? 'gunes-optik-etiket.html' : 'gunes-optik-bakim.html';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  sayfa.querySelectorAll('[data-indir]').forEach(dugme => {
    dugme.addEventListener('click', () => {
      indir(dugme.dataset.indir);
      dugme.parentElement.querySelector('[role="status"]').textContent = 'İndirdiğiniz HTML dosyasını internet olmadan açabilirsiniz.';
    });
  });
  sayfa.querySelectorAll('[data-yaz]').forEach(dugme => {
    dugme.addEventListener('click', () => {
      sayfa.dataset.yaz = dugme.dataset.yaz;
      window.print();
    });
  });
  window.addEventListener('afterprint', () => { delete sayfa.dataset.yaz; });

  bakim();
  if (!kartAc()) karsilastir();
  GO.donuste(() => { karsilastir(); bakim(); });
})();
