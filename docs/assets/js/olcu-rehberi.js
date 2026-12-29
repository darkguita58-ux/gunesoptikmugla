/* İlk HTML'de tüm mesafeler okunur. Seçilen mesafenin görsellerini ilk kullanımda yükle. */
(function () {
  'use strict';
  var alan = document.querySelector('.ihtiyac-alan');
  if (alan) {
    var goster = function () {
      var secili = alan.querySelector('[name="ihtiyac"]:checked');
      alan.querySelectorAll('[data-ihtiyac]').forEach(function (panel) {
        panel.hidden = panel.dataset.ihtiyac !== secili.value;
        if (!panel.hidden) panel.querySelectorAll('img[data-src]').forEach(function (img) {
          img.src = img.dataset.src;
          img.removeAttribute('data-src');
          img.hidden = false;
        });
      });
    };
    alan.addEventListener('change', goster);
    GO.donuste(goster);
    goster();
    alan.querySelector('.secim').hidden = false;
  }

  document.querySelectorAll('.kars').forEach(function (sahne) {
    var surgu = sahne.querySelector('input');
    var sol = sahne.querySelector('.kars-sol').textContent;
    var sag = sahne.querySelector('.kars-sag').textContent;
    function oran() {
      surgu.setAttribute('aria-valuetext', sol + ' %' + surgu.value + ', ' + sag + ' %' + (100 - surgu.value));
    }
    oran();
    GO.donuste(oran);
    surgu.addEventListener('input', oran);
    sahne.classList.add('olcu-etkin');
  });
})();
