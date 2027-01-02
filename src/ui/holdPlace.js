// O que a pessoa clicou fica parado embaixo do mouse. Muita aba refaz o painel
// inteiro no clique e controles abrem e fecham espaço com animação: aqui a
// rolagem é acertada a cada quadro, antes de ele ser pintado, até tudo assentar.
// Um lugar só pra todas as abas.
const PANEL = '.gi-controls, .mo-controls, .ps-panel, .ph-side, .ph-page, .cm-sheet';
const ITEM = 'button, [role="switch"], [role="slider"], input, select, label';
const TIME = 700; // cobre o rebuild e a animação de abrir (motion.js)
const TABS = '[role="tab"], .gi-stage-tabs-label, .st-nav';

let job = null;
export const releaseHold = () => (job = null);

// controle inteiro: o nome dele, e não o valor (que muda no clique)
// a dobra mostra ao lado o que está escolhido: o nome é só o primeiro pedaço
const textOf = (el) => (el.matches('.da-fold-head, .ph-fold') && el.querySelector('span')?.textContent.trim()) || (el.classList.contains('control') && el.querySelector('.control-label, .rs-name')?.textContent.trim()) || el.getAttribute('aria-label') || el.title || el.textContent.trim().slice(0, 40);
const sectionOf = (el) => {
  const s = el.closest('.control-section');
  return s ? s.dataset.sectionId || s.querySelector('.control-section-title')?.textContent || '' : '';
};
const seen = (el) => el.isConnected && el.getClientRects().length > 0;
// o topo de verdade: botão apertado encolhe em volta do centro, e isso não é o painel andando
const topOf = (el) => {
  const r = el.getBoundingClientRect();
  return el.offsetHeight ? r.top + (r.height - el.offsetHeight) / 2 : r.top;
};

// Chave de um slider: ligada ela mora dentro do controle, desligada vira a linha
// inteira. São elementos diferentes com o mesmo nome, e pra pessoa é a mesma.
const plain = (el) => textOf(el).replace(/\s*\(.*$/, '').trim();
function markSwitch(el) {
  const row = el.closest('.control') || el;
  const name = plain(el) || plain(row);
  const sec = sectionOf(el);
  const mid = (e) => { const q = (e.querySelector('.fx-pill') || e).getBoundingClientRect(); return q.top + q.height / 2; };
  let now = el;
  return { top: mid(el), at: mid, find: () => {
    if (seen(now)) return now;
    now = [...document.querySelectorAll(PANEL)].flatMap((p) => [...p.querySelectorAll('.fx-sw, .fx-line')]).find((e) => seen(e) && sectionOf(e) === sec && (plain(e) || plain(e.closest('.control') || e)) === name) ?? now;
    return seen(now) ? now : null;
  } };
}

// o mesmo elemento depois do rebuild: mesma seção, mesmo nome, mesma ordem
function mark(el, sel) {
  const name = textOf(el);
  const sec = sectionOf(el);
  const same = () => [...document.querySelectorAll(PANEL)].flatMap((p) => [...p.querySelectorAll(sel)]).filter((e) => textOf(e) === name && sectionOf(e) === sec && seen(e));
  const all = same();
  const n = all.indexOf(el);
  let now = el;
  return { top: topOf(el), find: () => {
    if (seen(now)) return now;
    const l = same();
    // um item da lista foi embora (o × de uma cor): o vizinho não é ele
    if (l.length < all.length) return null;
    now = l[n] ?? now;
    return seen(now) ? now : null;
  } };
}

function scrollerOf(el) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if (o === 'auto' || o === 'scroll') return p;
  }
  return null;
}

// painel ficou curto demais pra segurar o lugar: sobra um respiro no fim, que
// some conforme a pessoa rola pra cima
function trimRoom(box, pad) {
  const h = pad.offsetHeight;
  const extra = box.scrollHeight - box.clientHeight - box.scrollTop;
  if (h && extra > 1) pad.style.height = `${Math.max(0, h - extra)}px`;
}
function room(box, need) {
  let pad = box.querySelector(':scope > .hold-room');
  if (!pad) {
    pad = document.createElement('div');
    pad.className = 'hold-room';
    pad.setAttribute('aria-hidden', 'true');
    pad.style.cssText = 'flex:none;height:0;margin:0;padding:0';
    const dock = box.querySelector(':scope > .ob-dock');
    dock ? dock.before(pad) : box.append(pad);
    const trim = () => {
      if (!pad.isConnected) return box.removeEventListener('scroll', trim);
      if (!job) trimRoom(box, pad);
    };
    box.addEventListener('scroll', trim, { passive: true });
  }
  // nunca a ponto de deixar o painel só com o vazio
  pad.style.height = `${Math.min(pad.offsetHeight + need, box.clientHeight * 0.72)}px`;
}

// O contrário: o que estava em cima sumiu com o clique e não há rolagem pra
// devolver. O respiro entra no topo, e só fecha quando o mouse sai do painel.
function roomTop(box, need) {
  let pad = box.querySelector(':scope > .hold-top');
  if (!pad) {
    pad = document.createElement('div');
    pad.className = 'hold-top';
    pad.setAttribute('aria-hidden', 'true');
    pad.style.cssText = 'flex:none;height:0;margin:0;padding:0';
    const first = box.querySelector(':scope > .is-shown') || box.firstElementChild;
    const tall = box.scrollHeight;
    first ? first.before(pad) : box.append(pad);
    need -= Math.max(0, box.scrollHeight - tall); // o espaço entre seções já conta
    box.addEventListener('pointerleave', () => {
      if (!pad.isConnected) return;
      const h = pad.offsetHeight;
      // com rolagem de sobra ele some sem ninguém ver; no topo, fecha devagar
      if (box.scrollTop >= h) {
        const to = box.scrollTop - h;
        pad.remove();
        return void box.scrollTo({ top: to, behavior: 'instant' });
      }
      pad.style.transition = 'height 0.26s ease';
      pad.style.height = '0px';
      setTimeout(() => pad.remove(), 300);
    }, { once: true });
  }
  pad.style.height = `${Math.min(pad.offsetHeight + Math.max(0, need), box.clientHeight * 0.5)}px`;
}

// Abriu uma seção colada na barra azul: o conteúdo nasceria todo atrás dela.
// Desliza só o que falta pra aparecer o começo, sem perder o título de vista.
// O painel não anda: só cede este tanto quando nada do que abriu daria pra ver.
const PEEK = 44;
export function revealBody(sec) {
  setTimeout(() => {
    const box = sec.isConnected && scrollerOf(sec);
    if (!box) return;
    const dock = box.querySelector('.ob-dock');
    const b = box.getBoundingClientRect();
    const stuck = dock && getComputedStyle(dock).position === 'sticky';
    const floor = stuck ? dock.getBoundingClientRect().top - 28 : b.bottom;
    const r = sec.getBoundingClientRect();
    const by = Math.min(Math.min(r.bottom, (sec.querySelector('button')?.getBoundingClientRect().bottom ?? r.top) + PEEK) - floor, r.top - b.top - 60);
    if (by < 2) return;
    releaseHold();
    box.scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }, 280);
}

// Listas que rolam por conta própria dentro do painel (a faixa de prontos no
// celular, uma grade com rolagem): o painel refeito nasce no começo. Guarda
// onde cada uma estava e devolve no elemento novo, uma vez só.
const INNER = PANEL.split(', ').concat('.pp-host', '.ph-side').map((s) => `${s} *`).join(', ');
const keyOf = (el) => `${el.closest('.control-section')?.dataset.sectionId || ''}|${el.classList[0] || el.tagName}|${el.classList[1] || ''}|${el.dataset.roll || ''}`;
function rolls() {
  const seenKeys = new Map();
  return [...document.querySelectorAll(INNER)].flatMap((el) => {
    const x = el.scrollLeft;
    const y = el.scrollTop;
    if (el.scrollWidth <= el.clientWidth + 2 && el.scrollHeight <= el.clientHeight + 2) return [];
    const key = keyOf(el);
    const n = seenKeys.get(key) || 0;
    seenKeys.set(key, n + 1);
    return [{ el, key, n, x, y }];
  });
}
function reroll(was) {
  const lost = was.filter((r) => (r.x || r.y) && !r.done && !r.el.isConnected);
  if (!lost.length) return;
  const now = rolls();
  for (const r of lost) {
    const twin = now.find((q) => q.key === r.key && q.n === r.n);
    if (!twin) continue;
    r.done = true;
    twin.el.scrollTo({ left: r.x, top: r.y, behavior: 'instant' });
  }
}

function settle({ marks, was }) {
  reroll(was);
  for (const m of marks) {
    const el = m.find();
    if (!el) continue;
    const box = scrollerOf(el);
    const off = (m.at ? m.at(el) : topOf(el)) - m.top;
    if (!box || Math.abs(off) < 1) return;
    const to = box.scrollTop + off;
    const max = box.scrollHeight - box.clientHeight;
    if (to > max + 1) room(box, Math.ceil(to - max));
    // no celular a folha cresce pra cima de propósito: ali não entra respiro no topo
    if (to < -1 && !document.body.classList.contains('phone-ui')) roomTop(box, -to);
    // instant: painel com rolagem suave transformaria o acerto em passeio
    box.scrollTo({ top: to, behavior: 'instant' });
    return;
  }
}

// ligou ou abriu a última linha da folha: o que nasceu ficou atrás da barra
function peekNew(el, grew) {
  const box = el.isConnected && scrollerOf(el);
  if (!box) return;
  const b = box.getBoundingClientRect();
  const r = (el.closest('.sw-row, .control, .control-section-header, .da-fold-head') || el).getBoundingClientRect();
  const by = Math.min(r.bottom + Math.min(grew, PEEK) - b.bottom, r.top - b.top - 8);
  if (by < 3) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void (box.scrollTop += by);
  // quadro a quadro: a rolagem suave do navegador morre quando a folha se mede no meio
  const from = box.scrollTop;
  const t0 = performance.now();
  const step = (t) => {
    if (!box.isConnected || job) return;
    const p = Math.min(1, Math.max(0, (t - t0) / 220));
    box.scrollTop = from + by * (1 - (1 - p) ** 3);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Pelo teclado, o painel refeito derrubava o foco pro começo da página, e o
// espaço seguinte caía em outro botão. Ele volta pro mesmo controle.
let back = 0;
function keepFocus(e) {
  if (!/^(Enter| |Arrow.*|Home|End|Delete|Backspace)$/.test(e.key) && !((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key))) return;
  // com uma lista aberta, quem recebe o foco é o botão que abriu a lista
  const lists = PANEL.split(', ').map((p) => `${p} [aria-haspopup="listbox"][aria-expanded="true"]`).join(', ');
  const el = document.querySelector(lists) || document.activeElement?.closest?.(ITEM);
  if (!el?.closest(PANEL)) return;
  const m = mark(el, ITEM);
  // o nome do botão de uma lista é o valor, que acabou de mudar: vale o controle
  const ctl = el.matches('[aria-haspopup]') && el.closest('.control');
  const c = ctl && mark(ctl, '.control');
  const now = ++back;
  const until = performance.now() + 1500;
  const look = () => {
    if (now !== back) return;
    const at = document.activeElement;
    if (at && at !== document.body) return void (performance.now() < until && requestAnimationFrame(look));
    let to = el.isConnected && seen(el) ? el : c ? c.find()?.querySelector('[aria-haspopup]') : m.find();
    // desfazer chegou no fim: o vizinho é o refazer
    if (to?.disabled) to = to.parentElement?.querySelector('button:not(:disabled)');
    // a seta escolheu a vizinha: o foco vai pra marcada, não pra que tinha antes
    if (/^(Arrow|Home|End)/.test(e.key) && to?.getAttribute('role') === 'radio') to = to.closest('[role=radiogroup]')?.querySelector('[role=radio][aria-checked=true]') || to;
    to?.focus({ preventScroll: true });
    if (performance.now() < until) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

export function initHoldPlace() {
  document.addEventListener('keydown', keepFocus, true);
  document.addEventListener('pointerdown', () => back++, true);
  // o − e o + mudam o painel no aperto, e o botão some antes de o clique existir:
  // por isso o lugar é guardado já no aperto, e o clique só estica o prazo
  const arm = (e) => {
    if (!e.isTrusted) return; // clique dado pelo próprio código não é da pessoa
    const el = e.target.closest?.(ITEM);
    // o botão apertado já foi refeito: o clique cai no painel, e o lugar guardado continua valendo
    if (e.type === 'click' && job && !job.el.isConnected) return void (job.until = performance.now() + TIME);
    // trocar de aba é pra mudar de assunto mesmo
    if (!el || !el.closest(PANEL) || el.closest(TABS) || el.closest('.ob-dock')) return void (job = null);
    if (e.type === 'click' && job?.el === el) return void (job.until = performance.now() + TIME);
    const ctl = el.closest('.control');
    const sec = el.closest('.control-section');
    // opção de uma lista some quando a lista fecha: quem fica parado é o controle
    const marks = el.closest('[role="listbox"]') ? [] : [el.matches('.fx-sw, .fx-line') ? markSwitch(el) : mark(el, ITEM)];
    if (ctl && ctl !== el) marks.push(mark(ctl, '.control'));
    const head = sec?.querySelector('.control-section-toggle');
    if (head && head !== el) marks.push(mark(head, '.control-section-toggle'));
    const box = document.body.classList.contains('phone-ui') && (el.matches('[role="switch"], [aria-expanded]')) ? scrollerOf(el) : null;
    const tall = box?.scrollHeight;
    const mine = (job = { el, until: e.type === 'click' ? performance.now() + TIME : Infinity, t0: performance.now(), marks, was: rolls() });
    const tick = () => {
      if (job !== mine) return;
      settle(mine);
      if (box?.isConnected) mine.grew = box.scrollHeight - (box.querySelector(':scope > .hold-room')?.offsetHeight || 0) - tall;
      // em máquina lenta 700 ms passam em três quadros, e o painel se refazia
      // depois de solto: vale o que demorar mais, o tempo ou os quadros
      if (performance.now() < mine.until) requestAnimationFrame(tick);
      else if (mine.until !== Infinity && (mine.calm = (mine.calm || 0) + 1) < 12) requestAnimationFrame(tick);
      else {
        job = null;
        const now = mine.grew > 20 && (marks[0]?.find() || el);
        if (now) peekNew(now, mine.grew);
        // o que voltou a aparecer já enche o painel: o respiro não sobra embaixo
        for (const pad of document.querySelectorAll('.hold-room')) trimRoom(pad.parentElement, pad);
        // no Studio do celular quem fecha o vazio é aqui; nas outras abas, a folha (phoneSheet.js)
        if (matchMedia('(max-width: 768px)').matches && !document.body.classList.contains('phone-ui')) setTimeout(() => {
          if (job) return;
          for (const pad of document.querySelectorAll('.hold-room')) ((pad.style.transition = 'height 0.26s ease'), (pad.style.height = '0px'));
        }, 300);
      }
    };
    requestAnimationFrame(tick);
  };
  document.addEventListener('pointerdown', (e) => (e.button > 0 ? releaseHold() : arm(e)), true);
  document.addEventListener('click', arm, true);
  for (const t of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(t, () => job && (job.until = Math.min(job.until, performance.now() + TIME)), true);
  // o painel já foi refeito quando o clique chega aqui: acerta antes de pintar
  window.addEventListener('click', () => job && settle(job));
  // a mão da pessoa manda mais
  for (const t of ['touchmove', 'keydown']) document.addEventListener(t, (e) => (t === 'keydown' && /^(Enter| )$/.test(e.key) ? 0 : releaseHold()), { capture: true, passive: true });
  // o trackpad ainda manda restinho de rolagem depois do clique: isso não é a mão
  document.addEventListener('wheel', (e) => job && (Math.abs(e.deltaY) > 4 || performance.now() - job.t0 > TIME) && releaseHold(), { capture: true, passive: true });
}
