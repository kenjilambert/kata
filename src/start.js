// Rede de segurança da abertura, fora do resto do app de propósito: se um
// arquivo não chegar (internet ruim), o app nem começa e a tela ficaria presa
// no carregando. Aqui ela tenta de novo sozinha duas vezes e depois avisa.
(function () {
  var KEY = 'kata-start';
  var seen = 0; // quantos arquivos já chegaram
  var since = Date.now(); // desde quando não chega nada
  var broken = false; // um arquivo essencial falhou
  addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.tagName && ((t.tagName === 'SCRIPT' && t.type === 'module') || (t.tagName === 'LINK' && t.rel === 'stylesheet'))) broken = true;
  }, true);
  function styled() {
    var l = document.querySelector('link[rel="stylesheet"][href*="style.css"]');
    // quando falha, o navegador deixa uma folha vazia, que nem deixa ler
    try {
      return !!(l && l.sheet && l.sheet.cssRules.length);
    } catch (e) {
      return false;
    }
  }
  function tries() {
    try {
      var v = JSON.parse(sessionStorage.getItem(KEY) || '[0,0]');
      return Date.now() - v[1] > 120000 ? 0 : v[0];
    } catch (e) {
      return 9;
    }
  }
  function help() {
    var en = !/^pt/i.test(navigator.language || 'pt');
    try {
      en = (localStorage.getItem('gpg-lang') || new URLSearchParams(location.search).get('lang') || (en ? 'en' : 'pt')) !== 'pt';
    } catch (e) {}
    var box = document.createElement('div');
    box.id = 'start-help';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;left:0;right:0;bottom:18vh;z-index:9999;text-align:center;font:600 16px/1.5 system-ui,sans-serif;color:#f1eec0;padding:0 24px';
    box.textContent = en ? 'Part of Kata did not arrive. Check your internet.' : 'Uma parte do Kata não chegou. Confira a internet.';
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = en ? 'Try again' : 'Tentar de novo';
    b.style.cssText = 'display:block;margin:16px auto 0;min-height:44px;padding:0 24px;border:0;border-radius:22px;background:#ea4530;color:#0a0a0a;font:inherit;cursor:pointer';
    b.onclick = function () { location.reload(); };
    box.appendChild(b);
    document.body.appendChild(box);
  }
  var timer = setInterval(function () {
    var n = performance.getEntriesByType('resource').length;
    if (n !== seen || document.hidden) {
      seen = n;
      since = Date.now();
    }
    if (!document.getElementById('boot') && document.readyState === 'complete' && styled()) {
      clearInterval(timer);
      try { sessionStorage.removeItem(KEY); } catch (e) {}
      return;
    }
    // ainda chegando arquivo: internet lenta não é falha
    var done = document.readyState === 'complete';
    if (done && !styled()) broken = true;
    if (Date.now() - since < (broken ? 1000 : done ? 6000 : 15000)) return;
    clearInterval(timer);
    var k = tries();
    if (k >= 2 || navigator.onLine === false) return help();
    try { sessionStorage.setItem(KEY, JSON.stringify([k + 1, Date.now()])); } catch (e) { return help(); }
    location.reload();
  }, 500);
})();
