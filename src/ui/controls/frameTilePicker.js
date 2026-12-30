// Seletor visual de proporção de exportação — cada opção mostra um
// retangulozinho do jeito que ela realmente fica (quadrado, retrato,
// story...) em vez de só um texto num <select>, e o rótulo embaixo mostra
// o tamanho final em pixels. Inspirado no seletor de formato do
// playgrnd.tools, no estilo visual do Kata (pílulas, cores do tema).
import { t, getLang, words } from '../../core/i18n.js';
import { FILL_VALUE } from '../fillFormat.js';

const TILE_BOX = 20;

// formato sem chave exportFrame_* no i18n
const L = {
  pt: { poster: 'Pôster (2:3)' },
  en: { poster: 'Poster (2:3)' },
};

// nome completo do formato: algumas abas só mandam a proporção ("4:5")
// como label — aí tooltip e leitor de tela ficavam sem o nome
function fullName(opt) {
  if (opt.label && opt.label !== opt.caption) return opt.label;
  const local = words(L)[opt.value];
  if (local) return local;
  const key = opt.value === FILL_VALUE ? 'gradientFrameFull' : `exportFrame_${opt.value}`;
  const name = t(key);
  return name !== key ? name : opt.label ?? opt.caption;
}

// sem título "Formato de exportação" nem legenda de tamanho embaixo — só
// os ícones mesmo (cada um já vem com a proporção escrita, ex. "4:5", pra
// dar pra diferenciar retrato de story só de olhar).
export function createFrameTilePicker({ options, value, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'control control-frame-picker';

  const row = document.createElement('div');
  row.className = 'frame-picker-row';
  wrap.appendChild(row);

  let selected = value;
  const tiles = new Map();

  options.forEach((opt) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'frame-picker-tile';
    const name = fullName(opt);
    tile.title = name;
    tile.setAttribute('aria-label', name);

    const shape = document.createElement('span');
    shape.className = 'frame-picker-shape';
    const w = opt.ratio >= 1 ? TILE_BOX : TILE_BOX * opt.ratio;
    const h = opt.ratio >= 1 ? TILE_BOX / opt.ratio : TILE_BOX;
    shape.style.width = `${Math.round(w)}px`;
    shape.style.height = `${Math.round(h)}px`;
    tile.appendChild(shape);

    const caption = document.createElement('span');
    caption.className = 'frame-picker-caption';
    // só a proporção (ex. "4:5") — o nome (Retrato, Story...) já vai no
    // title/tooltip do botão, não precisa repetir escrito embaixo do ícone.
    caption.textContent = opt.caption ?? opt.label;
    tile.appendChild(caption);

    tiles.set(opt.value, tile);
    // setas andam de um formato pro outro
    tile.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const all = [...row.querySelectorAll('.frame-picker-tile')];
      all[(all.indexOf(tile) + d + all.length) % all.length].focus();
    });
    tile.addEventListener('click', () => {
      selected = opt.value;
      paintSelected();
      onChange(selected);
    });

    row.appendChild(tile);
  });

  // o escolhido também pro leitor de tela, não só pela cor
  function paintSelected() {
    tiles.forEach((el, key) => {
      el.classList.toggle('active', key === selected);
      el.setAttribute('aria-pressed', String(key === selected));
    });
  }
  paintSelected();

  return {
    el: wrap,
    // muda a seleção sem disparar onChange (quem chama já aplicou)
    setValue(v) {
      selected = v;
      paintSelected();
    },
  };
}
