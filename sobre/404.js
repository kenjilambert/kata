// A página que não existe fala a língua do endereço, a escolhida no Kata ou a do navegador.
const L = {
  en: ['This page doesn’t exist.', 'The address may have changed. All of Kata is on the home page.', 'Open Kata', 'Kata: page not found', '/?lang=en'],
  ja: ['このページは見つかりません。', 'URLが変わった可能性があります。Kataのすべての機能は、トップページから使えます。', 'Kataを開く', 'Kata：ページが見つかりません', '/?lang=ja'],
};
let saved = '';
try {
  saved = localStorage.getItem('gpg-lang') || '';
} catch {
  // sem memória no navegador: vale o endereço ou a língua dele
}
const at = /^\/(en|ja)(\/|$)/.exec(location.pathname)?.[1];
const lang = at || saved || navigator.language.slice(0, 2);
const t = L[lang] || (lang === 'pt' || saved ? null : L.en);
if (t) {
  document.documentElement.lang = t === L.ja ? 'ja' : 'en';
  document.body.style.wordBreak = 'auto-phrase';
  document.title = t[3];
  document.querySelector('h1').textContent = t[0];
  document.querySelector('p').textContent = t[1];
  const a = document.querySelector('main a');
  a.textContent = t[2];
  a.href = t[4];
}
