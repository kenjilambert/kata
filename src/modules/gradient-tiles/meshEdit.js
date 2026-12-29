// Os pontos do mesh por cima da imagem: arrasta, gira, estica, apaga. É só
// página (não sai no PNG nem no vídeo).
import { getLang } from '../../core/i18n.js';
import { MAX_KNOTS, knot } from './mesh.js';

const L = { pt: { dot: 'Ponto de cor', grip: 'Girar e esticar' }, en: { dot: 'Color point', grip: 'Turn and stretch' } };
const tl = (k) => (L[getLang()] || L.pt)[k];

/**
 * @param {object} o
 * @param {HTMLElement} o.wrap  caixa da imagem
 * @param {Function} o.get      () => { on, mesh, colorOf(c) }
 * @param {Function} o.change   desenha de novo (enquanto arrasta)
 * @param {Function} o.done     terminou: guarda no histórico
 * @param {Function} o.pick     (i) => a escolha mudou
 */
export function createMeshEdit({ wrap, get, change, done, pick }) {
  const box = document.createElement('div');
  box.className = 'gm-box';
  wrap.append(box);
  let sel = -1;
  let dots = [];
  const grip = document.createElement('button');
  grip.type = 'button';
  grip.className = 'gm-grip';
  grip.title = tl('grip');
  grip.setAttribute('aria-label', tl('grip'));
  const line = document.createElement('i');
  line.className = 'gm-line';
  const unit = () => Math.min(box.clientWidth, box.clientHeight) || 1;
  function place() {
    const { on, mesh, colorOf } = get();
    box.hidden = !on;
    if (!on) return;
    if (sel >= mesh.length) sel = -1;
    if (dots.length !== mesh.length) build();
    mesh.forEach((p, i) => {
      const b = dots[i];
      // fora da imagem, o ponto fica na borda pra dar pra pegar de volta
      b.style.left = Math.min(1, Math.max(0, p.x)) * 100 + '%';
      b.style.top = Math.min(1, Math.max(0, p.y)) * 100 + '%';
      b.style.setProperty('--dot', colorOf(p.c));
      b.classList.toggle('is-on', i === sel);
      b.setAttribute('aria-pressed', String(i === sel));
      b.setAttribute('aria-label', `${tl('dot')} ${i + 1}`);
    });
    const p = mesh[sel];
    grip.hidden = line.hidden = !p || p.k === 'dot';
    if (!grip.hidden) {
      const a = (p.a * Math.PI) / 180;
      const far = reach(p) * unit();
      grip.style.left = `calc(${p.x * 100}% + ${Math.cos(a) * far}px)`;
      grip.style.top = `calc(${p.y * 100}% + ${Math.sin(a) * far}px)`;
      line.style.left = p.x * 100 + '%';
      line.style.top = p.y * 100 + '%';
      line.style.width = far + 'px';
      line.style.rotate = p.a + 'deg';
    }
  }
  // o feixe é estreito: o puxador fica longe pra dar pra mirar
  const reach = (p) => (p.k === 'beam' ? 0.14 + p.l : p.l);
  const at = (e) => {
    const r = box.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r];
  };
  function drag(el, move) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      e.stopPropagation();
      el.focus({ preventScroll: true });
      el.setPointerCapture(e.pointerId);
      let moved = false;
      const from = [e.clientX, e.clientY];
      move.start?.(e);
      el.onpointermove = (v) => {
        if (!moved && Math.hypot(v.clientX - from[0], v.clientY - from[1]) < 3) return;
        moved = true;
        move(v);
        place();
        change();
      };
      el.onpointerup = el.onpointercancel = () => {
        el.onpointermove = el.onpointerup = el.onpointercancel = null;
        if (moved) done();
      };
    });
  }
  function choose(i) {
    if (sel === i) return;
    sel = i;
    place();
    pick(i);
  }
  function build() {
    dots.forEach((b) => b.remove());
    dots = get().mesh.map((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gm-dot';
      const move = (e) => {
        const [x, y] = at(e);
        const p = get().mesh[i];
        p.x = Math.min(1.2, Math.max(-0.2, x));
        p.y = Math.min(1.2, Math.max(-0.2, y));
      };
      move.start = () => choose(i);
      drag(b, move);
      b.addEventListener('focus', () => choose(i));
      b.addEventListener('keydown', (e) => {
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        const { mesh } = get();
        if (step) {
          e.preventDefault();
          e.stopPropagation();
          mesh[i].x += step[0] * (e.shiftKey ? 0.05 : 0.01);
          mesh[i].y += step[1] * (e.shiftKey ? 0.05 : 0.01);
          place();
          change();
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          e.stopPropagation();
          remove(i);
        } else if (e.key === 'Escape') (e.stopPropagation(), b.blur(), choose(-1));
      });
      return b;
    });
    box.append(line, ...dots, grip);
  }
  const turn = (e) => {
    const p = get().mesh[sel];
    if (!p) return;
    const r = box.getBoundingClientRect();
    const dx = e.clientX - (r.left + p.x * r.width);
    const dy = e.clientY - (r.top + p.y * r.height);
    p.a = Math.round((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
    const far = Math.hypot(dx, dy) / unit();
    p.l = Math.min(1.5, Math.max(0.02, p.k === 'beam' ? far - 0.14 : far));
  };
  turn.start = () => {};
  drag(grip, turn);
  function remove(i) {
    const { mesh } = get();
    if (mesh.length < 2 || !mesh[i]) return;
    mesh.splice(i, 1);
    sel = -1;
    place();
    pick(-1);
    change();
    done();
  }
  function add(over) {
    const { mesh } = get();
    if (mesh.length >= MAX_KNOTS) return;
    mesh.push(knot(over));
    sel = mesh.length - 1;
    place();
    pick(sel);
    change();
    done();
  }
  // clique no vazio solta; dois cliques põem um ponto ali
  box.addEventListener('pointerdown', (e) => e.target === box && choose(-1));
  box.addEventListener('dblclick', (e) => {
    if (e.target !== box) return;
    const [x, y] = at(e);
    add({ x, y, c: get().mesh.length % 4 });
  });
  const ro = new ResizeObserver(place);
  ro.observe(box);
  return { place, add, remove, choose, sel: () => sel, destroy: () => (ro.disconnect(), box.remove()) };
}
