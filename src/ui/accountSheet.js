// Janela da conta: entrar com digital, rosto, PIN ou uma rede; ver o que está
// guardado; sair e apagar. O botão do topo e o do menu do celular abrem ela.
import { dressTip } from './tip.js';
import { getLang, onLangChange, words, langNow } from '../core/i18n.js';
import { account, onAccount, onEnter, loadAccount, sync, canPasskey, createPasskey, usePasskey, makeCode, useCode, askLetter, openLetter, openNet, rename, leaveAccount, eraseAccount, isIn, startLink, linkSign, approveLink } from '../core/account.js';
import { showToast } from './toast.js';
import { offDialog } from './offDialog.js';
import { isDesktop } from '../core/desktop.js';

const L = {
  pt: {
    in: 'Entrar', mine: 'Conta', title: 'Sua galeria em qualquer aparelho', hint: 'Entre e as peças que você guarda aparecem no celular e no computador.',
    with: 'Continuar com', key: 'Entrar com digital, rosto ou PIN', keyNew: 'Criar conta com digital, rosto ou PIN', keyHow: 'Usa o desbloqueio do seu aparelho. Sem senha e sem email.',
    name: 'Seu nome', first: 'Primeira vez', had: 'Já tenho conta', make: 'Criar conta', close: 'Fechar', privacy: 'O que fica guardado', page: '/privacidade/',
    hi: (n) => `Oi, ${n}`, n: (n) => (n === 1 ? '1 peça na conta' : `${n} peças na conta`), used: (a, b) => `${a} de ${b} MB`,
    s_wait: 'Conferindo sua conta', s_busy: 'Guardando suas peças', s_ok: 'Tudo guardado', s_fail: 'Sem conexão com a conta. Suas peças continuam aqui e sobem depois.', s_full: 'Sua conta está cheia. Apague peças que não usa e tente de novo.', s_big: (n) => (n === 1 ? '1 peça é grande demais pra conta e ficou só neste aparelho.' : `${n} peças são grandes demais pra conta e ficaram só neste aparelho.`),
    now: 'Conferir agora', ways: 'Formas de entrar', chave: 'Digital, rosto ou PIN', add: 'Adicionar', more: 'Adicionar outra', other: 'Entrar em outro aparelho', otherHow: 'No outro aparelho, abra Entrar, Já tenho conta e digite este código. Vale por 10 minutos, uma vez só.', code: 'Código', codeGo: 'Entrar', codeHow: 'Já entrou em outro aparelho? Abra Conta nele e peça um código.', e_code: 'Esse código não vale mais. Peça outro.', out: 'Sair', outWipe: 'Sair e limpar daqui', outHint: 'Num computador emprestado, saia e limpe: as peças saem daqui e continuam na conta.',
    erase: 'Apagar minha conta', eraseSure: 'Apagar mesmo? Não tem volta', erased: 'Conta apagada. As peças deste aparelho continuam aqui', left: 'Você saiu da conta',
    mail: 'Email', mailAsk: 'Entrar com email', mailHint: 'Mando um código de 6 números. Sem senha.', yours: 'Seu email', send: 'Mandar código', back: 'Voltar', sentTo: (m) => `Código enviado pra ${m}. Se não aparecer, olhe no spam.`, six: 'Código de 6 números', again: 'Mandar outro', againIn: (n) => `Mandar outro em ${n}s`, sent: 'Mandei outro código', callMe: 'Como te chamo?', ready: 'Pronto', later: 'Agora não',
    e_mail: 'Confira o email.', e_six: 'Código errado ou vencido. Confira ou peça outro.', e_wait: 'Espere um pouco antes de pedir outro código.', e_many: 'Muitos códigos por hoje. Entre de outra forma ou tente amanhã.', e_send: 'O email não saiu. Tente de novo ou entre de outra forma.',
    web: 'Entrar pelo navegador', webHow: 'Google, digital, rosto ou PIN: você entra no site e volta pra cá.', webWait: 'Confirme no navegador', webSame: 'O site tem que mostrar estas mesmas letras.', webAgain: 'Abrir de novo', webLate: 'O tempo acabou. Tente de novo.', linkAsk: 'Ligar o Kata do computador?', linkHow: 'Confirme só se você acabou de abrir isto pelo programa e as letras são iguais.', linkYes: 'Ligar', linkFirst: 'Entre na sua conta e o programa do computador entra junto.', linked: 'Pronto. Pode voltar pro programa',
    entrou: 'Você entrou', criou: 'Conta criada', somou: 'Agora dá pra entrar por aí também', desistiu: 'Você não terminou de entrar', falhou: 'Não deu pra entrar. Tente de novo.', outra: 'Essa conta já é de outra pessoa no Kata.',
    e_unknown: 'Não achei uma conta com essa chave. Crie uma em Primeira vez.', e_cancel: 'Entrada cancelada', e_net: 'Sem conexão. Tente de novo.', none: 'Este navegador não aceita digital, rosto ou PIN. Tente num navegador atualizado.',
  },
  en: {
    in: 'Sign in', mine: 'Account', title: 'Your gallery on any device', hint: 'Sign in and the pieces you save show up on your phone and your computer.',
    with: 'Continue with', key: 'Sign in with fingerprint, face or PIN', keyNew: 'Create an account with fingerprint, face or PIN', keyHow: 'It uses your device unlock. No password, no email.',
    name: 'Your name', first: 'First time', had: 'I have an account', make: 'Create account', close: 'Close', privacy: 'What gets stored', page: '/en/privacy/',
    hi: (n) => `Hi, ${n}`, n: (n) => (n === 1 ? '1 piece in the account' : `${n} pieces in the account`), used: (a, b) => `${a} of ${b} MB`,
    s_wait: 'Checking your account', s_busy: 'Saving your pieces', s_ok: 'Everything saved', s_fail: "Can't reach the account. Your pieces are still here and go up later.", s_full: "Your account is full. Delete pieces you don't use and try again.", s_big: (n) => (n === 1 ? '1 piece is too big for the account and stayed on this device.' : `${n} pieces are too big for the account and stayed on this device.`),
    now: 'Check now', ways: 'Ways to sign in', chave: 'Fingerprint, face or PIN', add: 'Add', more: 'Add another', other: 'Sign in on another device', otherHow: 'On the other device, open Sign in, I have an account, and type this code. It works once, for 10 minutes.', code: 'Code', codeGo: 'Sign in', codeHow: 'Signed in somewhere else? Open Account there and ask for a code.', e_code: 'That code no longer works. Ask for a new one.', out: 'Sign out', outWipe: 'Sign out and clear', outHint: 'On a borrowed computer, sign out and clear: the pieces leave it and stay in your account.',
    erase: 'Delete my account', eraseSure: "Delete for real? There's no undo", erased: 'Account deleted. The pieces on this device are still here', left: 'You signed out',
    mail: 'Email', mailAsk: 'Sign in with email', mailHint: 'You get a 6-digit code. No password.', yours: 'Your email', send: 'Send code', back: 'Back', sentTo: (m) => `Code sent to ${m}. If it doesn’t show up, check spam.`, six: '6-digit code', again: 'Send another', againIn: (n) => `Send another in ${n}s`, sent: 'I sent another code', callMe: 'What should I call you?', ready: 'Done', later: 'Not now',
    e_mail: 'Check the email address.', e_six: 'Wrong or expired code. Check it or ask for another.', e_wait: 'Wait a moment before asking for another code.', e_many: 'Too many codes for today. Sign in another way or try tomorrow.', e_send: 'The email didn’t go out. Try again or sign in another way.',
    web: 'Sign in with the browser', webHow: 'Google, fingerprint, face or PIN: you sign in on the site and come back here.', webWait: 'Confirm in the browser', webSame: 'The site has to show these same letters.', webAgain: 'Open again', webLate: 'Time ran out. Try again.', linkAsk: 'Connect Kata on your computer?', linkHow: 'Confirm only if you just opened this from the app and the letters match.', linkYes: 'Connect', linkFirst: 'Sign in and the computer app signs in too.', linked: 'Done. You can go back to the app',
    entrou: 'You are in', criou: 'Account created', somou: 'You can sign in that way too now', desistiu: "You didn't finish signing in", falhou: "Couldn't sign in. Try again.", outra: 'That account already belongs to someone else on Kata.',
    e_unknown: "I couldn't find an account with that key. Create one under First time.", e_cancel: 'Sign in cancelled', e_net: 'No connection. Try again.', none: "This browser doesn't support fingerprint, face or PIN. Try an updated browser.",
  },
};
export const accountText = (k, ...a) => {
  const v = words(L)[k];
  return typeof v === 'function' ? v(...a) : v;
};
const tl = accountText;
const NETS = {
  google: ['Google', '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>'],
  apple: ['Apple', '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>'],
  facebook: ['Facebook', '<svg viewBox="0 0 24 24"><path fill="#0866FF" d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14C17.17 2.1 15.94 2 14.64 2 11.93 2 10 3.66 10 6.7v2.8H7v4h3V22h4z"/></svg>'],
};
// a carta em dois triângulos do Azulejo
const LETTER = '<svg viewBox="0 0 24 24"><path d="M2 5h20L12 13.5ZM2 8v11h20V8l-10 8.5Z" fill="currentColor"/></svg>';
// a pessoa em duas formas do Azulejo: círculo e meio círculo
export const PERSON = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM3 22a9 9 0 0 1 18 0Z" fill="currentColor"/></svg>';

const make = (tag, cls = '', ...kids) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (tag === 'button') el.type = 'button';
  el.append(...kids);
  return el;
};
const button = (text, go, main) => {
  const b = make('button', 'control-button' + (main ? ' control-button-primary' : ''), text);
  b.addEventListener('click', () => go(b));
  return b;
};

const MAILS = { email: 'e_mail', espera: 'e_wait', cartas: 'e_many', envio: 'e_send' };
let open = null;
// pedido do programa de computador; sobrevive à ida e volta de uma rede
const LINK = 'kata-programa';
// com os dados do site bloqueados, só tocar no sessionStorage já dá erro
const keep = (v) => {
  try {
    if (v === undefined) return sessionStorage.getItem(LINK) || '';
    v ? sessionStorage.setItem(LINK, v) : sessionStorage.removeItem(LINK);
  } catch {}
  return '';
};
const linkMark = () => (/^[\w-]{43}$/.test(keep()) ? keep() : '');
export function openAccount() {
  if (open) return;
  const d = (open = make('dialog', 'keys-dialog acc-dialog'));
  let fresh = true; // primeira vez ou já tem conta
  let typed = '';
  let code = '';
  let step = ''; // email: 'mail' pede o endereço, 'six' o código, 'name' o nome
  let mail = '';
  let wait = 0; // quando dá pra pedir outro código
  let clock = 0;
  // um pedido por vez; cancelar no aparelho não é erro
  const tryIt = (fn) => async (b) => {
    b.disabled = true;
    d.querySelector('.acc-err')?.remove();
    try {
      await fn();
    } catch (err) {
      const why = err.name === 'NotAllowedError' || err.name === 'AbortError' ? 'e_cancel' : err.message === 'desconhecida' ? 'e_unknown' : err.message === 'codigo' ? (step === 'six' ? 'e_six' : 'e_code') : MAILS[err.message] ? MAILS[err.message] : err instanceof TypeError ? 'e_net' : 'falhou';
      if (why === 'falhou') console.error('Conta', err);
      if (why === 'e_cancel' || !b.isConnected) showToast(tl(why), { kind: why === 'e_cancel' ? 'info' : 'error', duration: 4500 });
      else {
        // dentro da janela: atrás dela o aviso ficaria apagado
        const box = b.closest('.acc-key, .acc-box, .acc-other, .acc-ways, .acc-out');
        const say = make('p', 'acc-err', tl(why));
        say.setAttribute('role', 'alert');
        if (box) box.querySelector(':scope > input') ? box.querySelector(':scope > input').after(say) : box.append(say);
        else b.before(say);
      }
    }
    b.disabled = false;
  };
  const netButton = (id, label) => {
    const b = make('button', 'acc-net');
    const ico = make('i');
    ico.innerHTML = NETS[id][1];
    b.append(ico, label);
    b.addEventListener('click', () => openNet(id));
    return b;
  };
  let link = null; // no programa: a espera pelo navegador
  const goTo = (s) => {
    step = s;
    paint();
    d.scrollTop = 0;
    d.querySelector('.acc-step input')?.focus();
  };
  const mailButton = () => {
    const b = make('button', 'acc-net');
    const ico = make('i');
    ico.innerHTML = LETTER;
    b.append(ico, `${tl('with')} email`);
    b.addEventListener('click', () => goTo('mail'));
    return b;
  };
  const field = (label, o) => {
    const f = Object.assign(make('input', 'preset-name-input'), { placeholder: label, spellcheck: false, ...o });
    f.setAttribute('aria-label', label);
    return f;
  };
  const enterKey = (f, b) => f.addEventListener('keydown', (e) => e.key === 'Enter' && (e.preventDefault(), b.click()));
  const send = async () => {
    await askLetter(mail, langNow());
    wait = Date.now() + 46e3;
  };
  function linkStep() {
    const big = make('p', 'acc-code', step === 'web' ? link.sign : linkSign(linkMark()));
    if (step === 'web')
      return [make('h2', '', tl('webWait')), make('p', 'acc-hint', tl('webSame')), big, make('div', 'acc-key acc-step', button(tl('webAgain'), () => link.open()), button(tl('back'), () => (link.stop(), goTo(''))))];
    const drop = () => (keep(''), goTo(''));
    const yes = button(tl('linkYes'), tryIt(async () => (await approveLink(linkMark()), keep(''), d.close(), showToast(tl('linked'), { duration: 6000 }))), true);
    return [make('h2', '', tl('linkAsk')), make('p', 'acc-hint', tl('linkHow')), big, make('div', 'acc-key acc-step', yes, button(tl('later'), drop))];
  }
  const goWeb = async () => {
    link?.stop();
    const mine = (link = await startLink());
    mine.open();
    goTo('web');
    mine.done.then((ok) => link === mine && step === 'web' && d.isConnected && (goTo(''), ok || showToast(tl('webLate'), { kind: 'info' })), (err) => (console.error('Conta', err), link === mine && step === 'web' && (goTo(''), showToast(tl('falhou'), { kind: 'error' }))));
  };
  function mailStep() {
    if (step === 'name') {
      const f = field(tl('name'), { maxLength: 40, autocomplete: 'given-name' });
      const ok = button(tl('ready'), tryIt(async () => (f.value.trim() && (await rename(f.value)), goTo(''))), true);
      enterKey(f, ok);
      return [make('h2', '', tl('callMe')), make('div', 'acc-key acc-step', f, ok, button(tl('later'), () => goTo('')))];
    }
    if (step === 'mail') {
      const f = field(tl('yours'), { type: 'email', maxLength: 160, autocomplete: 'email', inputMode: 'email', value: mail });
      f.addEventListener('input', () => (mail = f.value.trim()));
      const ok = button(tl('send'), tryIt(async () => (await send(), goTo('six'))), true);
      enterKey(f, ok);
      return [make('h2', '', tl('mailAsk')), make('p', 'acc-hint', tl('mailHint')), make('div', 'acc-key acc-step', f, ok, button(tl('back'), () => goTo('')))];
    }
    const f = field(tl('six'), { maxLength: 7, autocomplete: 'one-time-code', inputMode: 'numeric' });
    f.classList.add('acc-six');
    const ok = button(tl('codeGo'), tryIt(async () => {
      const how = await openLetter(f.value);
      mail = '';
      goTo(how === 'criou' ? 'name' : '');
    }), true);
    enterKey(f, ok);
    // colou ou digitou os seis: já entra
    f.addEventListener('input', () => f.value.replace(/\D/g, '').length === 6 && !ok.disabled && ok.click());
    const more = button('', tryIt(async () => (await send(), showToast(tl('sent')), tick())));
    const tick = () => {
      clearTimeout(clock);
      const left = Math.ceil((wait - Date.now()) / 1000);
      more.textContent = left > 0 ? tl('againIn', left) : tl('again');
      more.setAttribute('aria-disabled', String(left > 0));
      if (left > 0 && more.isConnected) clock = setTimeout(tick, 1000);
    };
    setTimeout(tick);
    more.addEventListener('click', (e) => Date.now() < wait && e.stopImmediatePropagation(), true);
    return [make('h2', '', tl('mailAsk')), make('p', 'acc-hint', tl('sentTo', mail)), make('div', 'acc-key acc-step', f, ok, make('div', 'acc-two', more, button(tl('back'), () => goTo('mail'))))];
  }
  function outside(S) {
    const kids = [make('h2', '', tl('title')), make('p', 'acc-hint', tl('hint'))];
    if (linkMark()) kids[1].textContent = tl('linkFirst');
    if (isDesktop) {
      const c = field(tl('code'), { maxLength: 9, autocomplete: 'one-time-code', autocapitalize: 'characters' });
      const go = button(tl('codeGo'), tryIt(() => useCode(c.value)));
      enterKey(c, go);
      kids.push(make('div', 'acc-key', button(tl('web'), tryIt(goWeb), true), make('p', 'acc-small', tl('webHow'))));
      if (S.mail) kids.push(make('div', 'acc-nets', mailButton()));
      kids.push(make('div', 'acc-key', make('p', 'acc-small', tl('codeHow')), make('div', 'acc-line', c, go)));
      return kids;
    }
    if (S.nets.length || S.mail) kids.push(make('div', 'acc-nets', ...S.nets.map((id) => netButton(id, `${tl('with')} ${NETS[id][0]}`)), ...(S.mail ? [mailButton()] : [])));
    {
      const seg = make('div', 'acc-seg');
      for (const v of [true, false]) {
        const b = make('button', '', tl(v ? 'first' : 'had'));
        b.setAttribute('aria-pressed', String(fresh === v));
        b.addEventListener('click', () => ((fresh = v), paint(), d.querySelector('.acc-seg [aria-pressed="true"]')?.focus()));
        seg.append(b);
      }
      const box = make('div', 'acc-key', seg);
      if (fresh && !canPasskey()) box.append(make('p', 'acc-small', tl('none')));
      else if (fresh) {
        const name = make('input', 'preset-name-input');
        name.maxLength = 40;
        name.placeholder = tl('name');
        name.value = typed;
        name.autocomplete = 'given-name';
        name.setAttribute('aria-label', tl('name'));
        const go = button(tl('keyNew'), tryIt(() => createPasskey(typed)), true);
        name.addEventListener('input', () => (typed = name.value));
        name.addEventListener('keydown', (e) => e.key === 'Enter' && go.click());
        box.append(name, go, make('p', 'acc-small', tl('keyHow')));
      } else {
        const c = make('input', 'preset-name-input');
        c.maxLength = 9;
        c.placeholder = tl('code');
        c.autocomplete = 'one-time-code';
        c.autocapitalize = 'characters';
        c.spellcheck = false;
        c.setAttribute('aria-label', tl('code'));
        const go = button(tl('codeGo'), tryIt(() => useCode(c.value)));
        c.addEventListener('keydown', (e) => e.key === 'Enter' && go.click());
        if (canPasskey()) box.append(button(tl('key'), tryIt(usePasskey), true));
        box.append(make('p', 'acc-small', tl('codeHow')), make('div', 'acc-line', c, go));
      }
      kids.push(box);
    }
    return kids;
  }
  function inside(S) {
    const who = make('h2', '', tl('hi', S.account.nome));
    const mb = (n) => (n / 1e6).toLocaleString(getLang() === 'en' ? 'en' : 'pt-BR', { maximumFractionDigits: 1 });
    const state = make('p', 'acc-state is-' + S.state, tl('s_' + S.state, S.big));
    state.setAttribute('role', 'status');
    const bar = make('div', 'acc-bar', make('i'));
    bar.firstChild.style.width = `${S.limit ? Math.max(1, Math.min(100, (S.used / S.limit) * 100)) : 0}%`;
    const fill = S.limit ? [bar, make('p', 'acc-small', `${tl('n', S.count)}, ${tl('used', mb(S.used), mb(S.limit))}`)] : [];
    const name = make('input', 'preset-name-input');
    name.maxLength = 40;
    name.value = S.account.nome;
    name.setAttribute('aria-label', tl('name'));
    name.addEventListener('change', () => name.value.trim() && rename(name.value).catch(() => showToast(tl('e_net'), { kind: 'error' })));
    const has = new Set(S.account.vias);
    const way = (icon, text, on, go) => {
      const ico = make('i');
      ico.innerHTML = icon;
      return make('div', 'acc-way', ico, make('span', '', text), ...(on ? [make('b', '', '✓')] : []), ...(on && !go.again ? [] : [go]));
    };
    const small = (go, again) => {
      const b = make('button', 'acc-add', tl(again ? 'more' : 'add'));
      b.again = again;
      b.addEventListener('click', () => go(b));
      return b;
    };
    const ways = [
      ...S.nets.filter((id) => !isDesktop || has.has(id)).map((id) => way(NETS[id][1], NETS[id][0], has.has(id), small(() => openNet(id)))),
      ...(S.mail || has.has('email') ? [way(LETTER, tl('mail'), has.has('email'), small(() => goTo('mail')))] : []),
      ...(has.has('chave') || canPasskey() ? [way(PERSON, tl('chave'), has.has('chave'), small(tryIt(() => createPasskey()), has.has('chave') && canPasskey()))] : []),
    ];
    const other = code
      ? [make('p', 'acc-label', tl('other')), make('p', 'acc-code', `${code.slice(0, 4)} ${code.slice(4)}`), make('p', 'acc-small', tl('otherHow'))]
      : [button(tl('other'), tryIt(async () => ((code = await makeCode()), paint())), true)];
    let sure = 0;
    const erase = button(tl('erase'), (b) => {
      if (!sure) {
        b.textContent = tl('eraseSure');
        b.classList.add('is-sure');
        sure = setTimeout(() => ((sure = 0), (b.textContent = tl('erase')), b.classList.remove('is-sure')), 4000);
        return;
      }
      clearTimeout(sure);
      tryIt(async () => (await eraseAccount(), d.close(), showToast(tl('erased'), { duration: 4500 })))(b);
    });
    erase.classList.add('acc-erase');
    const go = (wipe) => tryIt(async () => (await leaveAccount(wipe), d.close(), showToast(tl('left'))));
    return [
      who,
      make('div', 'acc-box', state, ...fill, button(tl('now'), tryIt(sync))),
      make('label', 'acc-label', tl('name'), name),
      make('div', 'acc-other', ...other),
      make('div', 'acc-ways', make('p', 'acc-label', tl('ways')), ...ways),
      make('div', 'acc-out', button(tl('out'), go(false)), button(tl('outWipe'), go(true)), make('p', 'acc-small', tl('outHint'))),
      erase,
    ];
  }
  function paint() {
    const S = account();
    d.setAttribute('aria-label', tl(S.account ? 'mine' : 'in'));
    const more = make('a', '', tl('privacy'));
    more.href = tl('page');
    more.target = '_blank';
    const x = make('button', 'acc-x', '×');
    x.setAttribute('aria-label', tl('close'));
    x.addEventListener('click', () => d.close());
    if (!step && S.account && linkMark()) step = 'link';
    d.replaceChildren(...(step === 'web' || step === 'link' ? linkStep() : step ? mailStep() : S.account ? inside(S) : outside(S)), make('div', 'acc-foot', more), x);
  }
  // digitando o nome, não refaz a janela por baixo do dedo
  const calm = () => step || (d.contains(document.activeElement) && document.activeElement.matches('input') && !!account().account);
  // resposta que chega no meio de um clique espera o dedo soltar, senão o botão some debaixo dele
  const fill = () => {
    if (calm()) return;
    if (d.querySelector('button:active')) window.addEventListener('pointerup', () => setTimeout(() => d.isConnected && fill()), { once: true });
    else paint();
  };
  const offs = [onAccount(fill), onLangChange(paint)];
  paint();
  d.addEventListener('click', (e) => offDialog(e, d) && d.close());
  d.addEventListener('close', () => (offs.forEach((f) => f()), clearTimeout(clock), link?.stop(), d.remove(), (open = null)));
  document.body.append(d);
  d.showModal();
  loadAccount().catch(() => account().account || showToast(tl('e_net'), { kind: 'error' }));
}

/** O nome do botão e a cara dele, em qualquer lugar que ele apareça. */
export function dressAccountButton(b, withName) {
  const paint = () => {
    const name = tl(isIn() ? 'mine' : 'in');
    b.classList.toggle('is-in', isIn());
    b.dataset.state = account().state;
    if (withName) b.lastChild.textContent = name;
    else dressTip(b, name), b.setAttribute('aria-label', name);
  };
  paint();
  onAccount(paint);
  onLangChange(paint);
}
export function initAccountSheet() {
  const url = new URL(location.href);
  const mark = url.searchParams.get('programa');
  if (mark && !isDesktop) {
    url.searchParams.delete('programa');
    history.replaceState(history.state, '', url);
    keep(mark);
  }
  if (!isDesktop && linkMark()) openAccount();
  onEnter((how) => {
    if (!tl(how) || !['entrou', 'criou', 'somou', 'desistiu', 'falhou', 'outra'].includes(how)) return;
    showToast(tl(how), { kind: ['entrou', 'criou', 'somou'].includes(how) ? 'success' : how === 'desistiu' ? 'info' : 'error', duration: 3500 });
    if (how === 'somou') loadAccount().catch(() => {});
  });
}
