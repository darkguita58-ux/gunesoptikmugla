(() => {
  const input = document.getElementById('rehber-ara');
  const normalize = s => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').trim();
  const topics = Array.from(document.querySelectorAll('.rehber-dizin li'), el => ({
    el, text: normalize([el.closest('div').querySelector('h2').textContent,el.textContent,el.dataset.ara].join(' '))
  }));
  const filter = () => {
    const terms = normalize(input.value).replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(Boolean);
    const words = terms.filter(w => !/^(gozluk|gozlugu|nasil|ne|nerede|mugla|icin)$/.test(w));
    if (!words.length && terms.length === 1 && !['gozluk', 'gozlugu', 'mugla'].includes(terms[0])) words.push(terms[0]);
    let count = 0;
    for (const {el, text} of topics) {
      el.hidden = !words.every(w => text.includes(w));
      if (!el.hidden) count++;
    }
    document.querySelectorAll('.rehber-dizin > div').forEach(d => d.hidden = !d.querySelector('li:not([hidden])'));
    document.getElementById('rehber-sayi').textContent = count + ' konu';
    document.getElementById('rehber-bos').hidden = !!count;
  };
  document.getElementById('rehber-suz').hidden = false;
  input.addEventListener('input',filter);
  document.querySelector('.rehber-temizle').addEventListener('click', () => {
    input.value = ''; filter(); input.focus();
  });
  filter();
})();
