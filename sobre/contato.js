// Formulário de contato da página de apresentação (pt e en).
const form = document.querySelector('.write');
const note = form.querySelector('.note');
const send = form.querySelector('button');
const say = (kind) => {
  note.textContent = kind ? form.dataset[kind] : '';
  note.className = 'note ' + kind;
};
form.hidden = false;
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(form));
  if (!d.msg.trim()) {
    say('empty');
    form.elements.msg.focus();
    return;
  }
  if (!form.elements.mail.checkValidity()) {
    say('mail');
    form.elements.mail.focus();
    return;
  }
  send.disabled = true;
  say('wait');
  let ok = false;
  try {
    ok = (await fetch('/api/contato', { method: 'POST', body: JSON.stringify({ ...d, lang: document.documentElement.lang }) })).ok;
  } catch {
    /* sem rede */
  }
  send.disabled = false;
  say(ok ? 'done' : 'fail'); // se falhar, o texto continua no campo
  if (ok) {
    form.reset();
    document.dispatchEvent(new Event('kata-enviou'));
  }
});
