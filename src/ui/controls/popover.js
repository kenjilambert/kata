// O que todo menu suspenso precisa: abrir pro lado que tem espaço, seguir o
// botão quando a página rola, fechar tocando fora ou com Esc, e andar pelas
// opções com as setas. O painel é fixed porque a seção corta o que sai dela.

/**
 * @param {object} o
 * @param {HTMLElement} o.trigger
 * @param {HTMLElement} o.panel   já no documento e visível
 * @param {HTMLElement} o.wrap    tocar aqui dentro não fecha
 * @param {number} [o.gap]
 * @param {(up: boolean) => void} [o.onSide]
 * @param {(focus: boolean) => void} o.close  focus: devolver o foco ao botão
 * @returns {() => void} desliga tudo
 */
export function anchorPanel({ trigger, panel, wrap, gap = 0, onSide, close }) {
  // o botão encolhe enquanto está apertado: vale a medida dele solto
  const still = (el) => {
    const b = el.getBoundingClientRect();
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    // no Tema a lista vai de seta a seta: só a largura do botão cortava os nomes
    const row = el.closest('.theme-row')?.getBoundingClientRect();
    if (row) return { left: row.left, top: b.top - (h - b.height) / 2, width: row.width, bottom: b.top - (h - b.height) / 2 + h };
    const [left, top] = [b.left - (w - b.width) / 2, b.top - (h - b.height) / 2];
    return { left, top, width: w, bottom: top + h };
  };
  // no celular a barra das ferramentas cobre o pé da tela
  const barTop = () => (trigger.closest('.ps-sheet') ? document.querySelector('.ps-bar')?.getBoundingClientRect().top : 0);
  const floor = () => barTop() || window.innerHeight;
  // na gaveta do celular o iPhone corta até o que é fixed: o menu sobe pra
  // camada de cima da página. Sem isso (iOS velho), cabe dentro da gaveta.
  const sheet = trigger.closest('.ps-sheet');
  const lifted = !!sheet && !!panel.showPopover;
  if (lifted) {
    panel.setAttribute('popover', 'manual');
    panel.showPopover();
  }
  const scroller = () => {
    for (let p = trigger.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p;
    return null;
  };
  const roof = () => (sheet && !lifted ? Math.max(0, scroller()?.getBoundingClientRect().top || 0) : 0);
  let base = null; // onde o fixed começa: um pai com blur ou transform muda isso
  function place() {
    const r = still(trigger);
    const below = floor() - r.bottom - gap - 8;
    const above = r.top - roof() - gap - 8;
    const want = Math.min(320, panel.scrollHeight + 2);
    const up = below < want && above > below;
    onSide?.(up);
    const room = Math.max(96, Math.min(up || below > 420 ? 420 : 320, up ? above : below));
    const s = panel.style;
    s.position = 'fixed';
    s.right = s.bottom = 'auto';
    s.width = `${r.width}px`;
    s.maxHeight = `${room}px`;
    // abre pra cima e tem categorias: altura fixa, senão a linha tocada foge do dedo
    if (up && panel.querySelector('.control-select-group')) s.height = `${Math.min(room, 300, panel.scrollHeight + 2)}px`;
    if (!base) {
      s.left = s.top = '0px';
      s.animation = 'none';
      const p = panel.getBoundingClientRect();
      base = [p.left, p.top];
      s.animation = '';
    }
    const h = Math.min(room, panel.offsetHeight);
    s.left = `${r.left - base[0]}px`;
    s.top = `${(up ? r.top - gap - h : r.bottom + gap) - base[1]}px`;
  }
  // o botão saiu de vista (rolou pra fora do painel de ajustes)?
  function gone() {
    const r = trigger.getBoundingClientRect();
    for (let p = trigger.parentElement; p && p !== document.body; p = p.parentElement) {
      if (!/auto|scroll/.test(getComputedStyle(p).overflowY)) continue;
      const b = p.getBoundingClientRect();
      if (r.bottom < b.top + 4 || r.top > b.bottom - 4) return true;
    }
    return r.bottom < 0 || r.top > window.innerHeight;
  }
  const follow = (e) => {
    if (e?.target === panel) return;
    if (!trigger.isConnected) off();
    else if (gone()) close(false);
    else place();
  };
  const outside = (e) => !wrap.contains(e.target) && close(false);
  const keys = (e) => {
    if (e.key === 'Escape') return e.stopPropagation(), close(true);
    if (e.key === 'Tab') return close(true);
    const list = [...panel.querySelectorAll('button:not(:disabled)')];
    const at = list.indexOf(document.activeElement);
    const to = { ArrowDown: at + 1, ArrowUp: at < 0 ? list.length - 1 : at - 1, Home: 0, End: list.length - 1 }[e.key];
    if (to === undefined || !wrap.contains(document.activeElement)) return;
    e.preventDefault();
    e.stopPropagation();
    // a primeira seta começa na opção marcada
    const go = at < 0 && e.key.startsWith('Arrow') ? list.find((b) => b.classList.contains('active')) : null;
    (go || list[(to + list.length) % list.length])?.focus();
  };
  function off() {
    if (lifted) panel.removeAttribute('popover');
    document.removeEventListener('scroll', follow, true);
    window.removeEventListener('resize', follow);
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', keys, true);
  }
  document.addEventListener('scroll', follow, true);
  window.addEventListener('resize', follow);
  document.addEventListener('pointerdown', outside, true);
  document.addEventListener('keydown', keys, true);
  place();
  // a seção ainda estava entrando: mede de novo quando ela parar
  const moving = document.getAnimations().filter((a) => a.effect?.target?.contains?.(trigger) && a.effect.target !== trigger && a.playState === 'running' && a.effect.getComputedTiming().endTime < 2000);
  if (moving.length) Promise.allSettled(moving.map((a) => a.finished)).then(() => panel.isConnected && trigger.isConnected && ((base = null), place()));
  // abre já na opção marcada
  const on = panel.querySelector('.active');
  if (on) panel.scrollTop = on.offsetTop - (panel.clientHeight - on.offsetHeight) / 2;
  return off;
}
