// Espera com a cara do Kata: peças que giram, retícula que cresce em onda,
// barras de som. Só transform e opacity, em divs: continua andando mesmo com a
// página ocupada desenhando um PNG. Rápido demais não aparece (nada pisca).
import { getLang } from '../core/i18n.js';

const COUNT = { tiles: 4, dots: 9, bars: 4 };
const KIND = { sound: 'bars', data: 'bars', video: 'dots', texture: 'dots', gradient: 'dots', studio: 'dots' };
export const loaderFor = (tab) => KIND[tab] || 'tiles';

/** @param {'tiles'|'dots'|'bars'} kind */
export function createLoader(kind = 'tiles') {
  const el = document.createElement('span');
  el.className = `kl kl-${kind}`;
  el.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < COUNT[kind]; i++) {
    const p = document.createElement('i');
    // a retícula acende na diagonal; as outras, uma peça por vez
    p.style.setProperty('--i', kind === 'dots' ? (i % 3) + Math.floor(i / 3) : i);
    el.append(p);
  }
  return el;
}

/** Mostra o carregador no meio de host enquanto a promessa não termina. */
export function showWhile(promise, host, kind = 'tiles', delay = 220) {
  let box = null;
  const timer = setTimeout(() => {
    if (!host?.isConnected) return;
    box = document.createElement('div');
    box.className = 'kl-over';
    box.setAttribute('role', 'status');
    const say = document.createElement('span');
    say.className = 'visually-hidden';
    say.textContent = getLang() === 'en' ? 'Loading' : 'Carregando';
    box.append(createLoader(kind), say);
    host.append(box);
  }, delay);
  const end = () => (clearTimeout(timer), box?.remove());
  Promise.resolve(promise).then(end, end);
  return promise;
}

const frames = (n) =>
  new Promise((done) => {
    const guard = setTimeout(done, 200); // aba escondida não tem quadro
    const next = () => (n-- > 0 ? requestAnimationFrame(next) : (clearTimeout(guard), done()));
    next();
  });

/** Montar uma aba pesada trava a página, e nenhum relógio de JS anda. Este
 *  entra na tela ANTES, invisível, e é o CSS que o acende se demorar.
 *  Devolve a função que espera o primeiro desenho da aba e tira tudo. */
export async function loadHeavy(kind) {
  let box = document.getElementById('boot'); // a abertura já trouxe o dela
  if (!box) {
    box = document.createElement('div');
    box.className = 'kl-over kl-late';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-label', getLang() === 'en' ? 'Loading' : 'Carregando');
    box.append(createLoader(kind));
    document.body.append(box);
    await frames(2);
  }
  return async () => {
    await frames(2);
    box.remove();
  };
}

/** O mesmo, dentro de um botão: as peças aparecem na hora, e só então a conta começa. */
export async function workInButton(el, job) {
  const mark = createLoader('dots');
  el.classList.add('is-waiting');
  el.setAttribute('aria-busy', 'true');
  el.append(mark);
  const from = performance.now();
  // dois quadros: o primeiro ainda não foi pintado (aba escondida não tem quadro)
  await new Promise((r) => {
    const t = setTimeout(r, 120);
    requestAnimationFrame(() => requestAnimationFrame(() => (clearTimeout(t), r())));
  });
  try {
    await job();
  } finally {
    // curto demais viraria uma piscada
    setTimeout(() => {
      mark.remove();
      el.classList.remove('is-waiting');
      el.removeAttribute('aria-busy');
    }, Math.max(0, 300 - (performance.now() - from)));
  }
}
