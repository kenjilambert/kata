// Kata dentro do Figma. A janela é o próprio Kata (kata.kenjilambert.com/figma/);
// aqui fica só o que mexe no arquivo: ler a seleção e pôr a arte de volta.
// As mensagens do outro lado estão em src/core/figma.js.
const MAX = 4096; // lado maior de uma imagem no Figma
const GAP = 40;
const KEEP = 'kata'; // a peça fica anotada na camada, pra continuar depois
// o Figma só entrega a mensagem se o endereço da janela for dito
const HOME = /^(https:\/\/kata\.kenjilambert\.com|http:\/\/(localhost|127\.0\.0\.1):\d+)$/;
let home = '';
let opened = false; // a peça só abre sozinha uma vez: a janela recarrega ao abrir
const say = (m) => home && figma.ui.postMessage(m, { origin: home });

(async () => {
  const saved = (await figma.clientStorage.getAsync('size').catch(() => null)) || {};
  const view = figma.viewport.bounds;
  const z = figma.viewport.zoom;
  const fit = (want, room, min) => Math.round(Math.max(min, Math.min(want, room)));
  figma.showUI(__html__, {
    title: 'Kata',
    width: fit(saved.w || 1160, view.width * z - 40, 820),
    height: fit(saved.h || 740, view.height * z - 80, 520),
  });
  figma.on('selectionchange', tellSoon);
})();

// ---- o que está selecionado ----
const HEX = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
function colorsOf(nodes) {
  const sum = new Map();
  let left = 400; // arquivo enorme: as primeiras camadas já dizem a paleta
  const add = (c, area) => sum.set(HEX(c), (sum.get(HEX(c)) || 0) + area);
  const paints = (list, area) => {
    if (!Array.isArray(list)) return; // figma.mixed
    for (const p of list) {
      if (p.visible === false) continue;
      if (p.type === 'SOLID') add(p.color, area * (p.opacity === undefined ? 1 : p.opacity));
      else if (p.gradientStops) p.gradientStops.forEach((s) => add(s.color, area / p.gradientStops.length));
    }
  };
  const walk = (n) => {
    if (left-- <= 0 || n.visible === false) return;
    const area = Math.max(1, (n.width || 1) * (n.height || 1));
    if ('fills' in n) paints(n.fills, n.type === 'TEXT' ? area * 0.2 : area);
    if ('strokes' in n) paints(n.strokes, area * 0.05);
    if ('children' in n) n.children.forEach(walk);
  };
  nodes.forEach(walk);
  return [...sum].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([c]) => c);
}
const pieceOf = (n) => {
  try {
    const p = JSON.parse(n.getPluginData(KEEP));
    return p && typeof p.hash === 'string' ? p : null;
  } catch (e) {
    return null;
  }
};
const canFill = (n) => 'fills' in n;
const canExport = (n) => 'exportAsync' in n && n.width > 0 && n.height > 0;

let turn = 0;
let timer = 0;
function tellSoon() {
  clearTimeout(timer);
  timer = setTimeout(tell, 120);
}
async function tell() {
  const mine = ++turn;
  const sel = figma.currentPage.selection;
  const n = sel[0];
  const base = {
    type: 'selection',
    count: sel.length,
    name: n ? n.name : '',
    fillable: sel.some(canFill),
    colors: colorsOf(sel),
    piece: sel.length === 1 && !!pieceOf(n),
    thumb: null,
  };
  say(base);
  if (!n || !canExport(n)) return;
  try {
    const tall = n.height > n.width;
    const thumb = await n.exportAsync({ format: 'PNG', constraint: { type: tall ? 'HEIGHT' : 'WIDTH', value: 96 } });
    if (mine === turn) say(Object.assign({}, base, { thumb }));
  } catch (e) {
    /* camada que não vira imagem: fica só o nome */
  }
}

async function readSelection() {
  const n = figma.currentPage.selection[0];
  if (!n || !canExport(n)) return say({ type: 'error', code: 'empty' });
  const long = Math.max(n.width, n.height);
  const tall = n.height > n.width;
  // o dobro do tamanho na tela, pra foto grande não chegar mole
  const value = Math.round(Math.min(MAX, Math.max(2000, long * 2)));
  const bytes = await n.exportAsync({ format: 'PNG', constraint: { type: tall ? 'HEIGHT' : 'WIDTH', value } });
  say({ type: 'image', bytes, name: n.name });
}

async function openPiece() {
  const n = figma.currentPage.selection[0];
  const p = n && pieceOf(n);
  if (!p) return say({ type: 'error', code: 'empty' });
  let photo = null;
  if (p.photo) {
    const img = figma.getImageByHash(p.photo);
    photo = img ? await img.getBytesAsync().catch(() => null) : null;
  }
  say({ type: 'piece', hash: p.hash, photo });
}

// ---- pôr a arte no arquivo ----
const boxOf = (n) => n.absoluteBoundingBox || { x: n.x, y: n.y, width: n.width, height: n.height };
function topOf(n) {
  while (n.parent && n.parent.type !== 'PAGE' && n.parent.type !== 'SECTION') n = n.parent;
  return n;
}
// um lugar vazio, à direita do que está selecionado
function freeSpot(sel, w, h, self) {
  const v = figma.viewport.center;
  let x = Math.round(v.x - w / 2);
  let y = Math.round(v.y - h / 2);
  if (sel.length) {
    const b = boxOf(topOf(sel[0]));
    x = Math.round(b.x + b.width + GAP);
    y = Math.round(b.y);
  }
  const all = figma.currentPage.children.filter((n) => n.id !== self).map(boxOf);
  for (let i = 0; i < 300; i++) {
    const hit = all.find((b) => x < b.x + b.width && x + w > b.x && y < b.y + b.height && y + h > b.y);
    if (!hit) break;
    x = Math.round(hit.x + hit.width + GAP);
  }
  return { x, y };
}
function sizeFor(m, sel) {
  const long = m.from && sel.length ? Math.max(sel[0].width, sel[0].height) : 1000;
  const k = long / Math.max(m.w, m.h);
  return [Math.max(1, Math.round(m.w * k)), Math.max(1, Math.round(m.h * k))];
}
function sign(node, m, photo, art) {
  if (!m.hash) return;
  const data = JSON.stringify({ v: 1, kind: m.kind, hash: m.hash, photo: photo || '', art: art || '' });
  if (data.length > 95000) return; // o Figma guarda até 100 KB por camada
  try {
    node.setPluginData(KEEP, data);
    node.setRelaunchData({ edit: '' });
  } catch (err) {
    console.warn('Kata: sem guardar a peça', err); // a arte entra do mesmo jeito
  }
}

// uma camada por cima de tudo que há dentro do frame, do tamanho dele
function coverOf(n, name) {
  if (!('children' in n) || !n.children.some((c) => c.visible)) return null;
  const r = figma.createRectangle();
  try {
    n.appendChild(r);
    if ('layoutMode' in n && n.layoutMode !== 'NONE') r.layoutPositioning = 'ABSOLUTE';
    r.name = name;
    r.resize(n.width, n.height);
    r.x = 0;
    r.y = 0;
    return r;
  } catch (e) {
    r.remove(); // dentro de uma instância não entra nada
    return null;
  }
}

async function place(m) {
  const sel = figma.currentPage.selection.slice();
  const over = m.where === 'fill';
  if (m.kind === 'svg') return placeVector(m, sel, over);

  let paint;
  if (m.kind === 'video') paint = { type: 'VIDEO', scaleMode: 'FILL', videoHash: (await figma.createVideoAsync(m.bytes)).hash };
  else paint = { type: 'IMAGE', scaleMode: 'FILL', imageHash: figma.createImage(m.bytes).hash };
  const fills = [paint];
  let photo = '';
  if (m.photo) {
    // a foto original vai junto, escondida embaixo: dá pra voltar pra ela
    photo = figma.createImage(m.photo).hash;
    fills.unshift({ type: 'IMAGE', scaleMode: 'FILL', imageHash: photo, visible: false });
  }

  const art = paint.imageHash || paint.videoHash;
  const targets = over ? sel.filter(canFill) : [];
  if (targets.length) {
    const made = [];
    for (const n of targets) {
      // a arte saiu deste frame: no fill ela ficaria atrás do que tem dentro
      const top = m.from && coverOf(n, m.name);
      if (top) {
        top.fills = fills;
        sign(top, m, photo, art);
        made.push(top);
        continue;
      }
      made.push(n);
      // o que já estava fica escondido embaixo; a arte anterior do Kata sai
      const past = pieceOf(n);
      const ours = (p) => past && [past.art, past.photo].includes(p.imageHash || p.videoHash || '-');
      const before = Array.isArray(n.fills) ? n.fills.filter((p) => !ours(p)).map((p) => Object.assign({}, p, { visible: false })) : [];
      n.fills = before.concat(fills);
      sign(n, m, photo, art);
    }
    return made;
  }
  const [w, h] = sizeFor(m, sel);
  const r = figma.createRectangle();
  r.name = m.name;
  r.resize(w, h);
  const at = freeSpot(sel, w, h, r.id);
  figma.currentPage.appendChild(r);
  r.x = at.x;
  r.y = at.y;
  r.fills = fills;
  sign(r, m, photo, art);
  return [r];
}

function placeVector(m, sel, over) {
  const node = figma.createNodeFromSvg(m.text);
  node.name = m.name;
  const old = over ? sel[0] : null;
  const [w] = old ? [old.width] : sizeFor(m, sel);
  node.rescale(Math.max(0.01, (old ? Math.max(old.width / node.width, old.height / node.height) * node.width : w) / node.width));
  let inside = false;
  if (old && old.parent) {
    try {
      old.parent.insertChild(old.parent.children.indexOf(old) + 1, node);
      if ('layoutMode' in old.parent && old.parent.layoutMode !== 'NONE') node.layoutPositioning = 'ABSOLUTE';
      node.x = old.x;
      node.y = old.y;
      inside = true;
    } catch (e) {
      /* dentro de uma instância não entra nada: vai pra página */
    }
  }
  if (!inside) {
    figma.currentPage.appendChild(node);
    const at = freeSpot(sel, node.width, node.height, node.id);
    node.x = at.x;
    node.y = at.y;
  }
  sign(node, m, '');
  const past = inside && pieceOf(old);
  if (past && past.kind === 'svg') old.remove(); // é a mesma peça, atualizada
  return [node];
}

const seen = (b) => {
  const v = figma.viewport.bounds;
  return b.x < v.x + v.width && b.x + b.width > v.x && b.y < v.y + v.height && b.y + b.height > v.y;
};

figma.ui.onmessage = async (m, from) => {
  if (!m || m.kata !== 1 || !from || !HOME.test(from.origin)) return;
  home = from.origin;
  try {
    if (m.type === 'ready') {
      await tell();
      if (figma.command === 'edit' && !opened) {
        opened = true;
        await openPiece();
      }
    } else if (m.type === 'read') await readSelection();
    else if (m.type === 'open') await openPiece();
    else if (m.type === 'resize') {
      const w = Math.round(Math.max(820, Math.min(2400, m.w)));
      const h = Math.round(Math.max(520, Math.min(1600, m.h)));
      figma.ui.resize(w, h);
      if (m.end) await figma.clientStorage.setAsync('size', { w, h }).catch(() => {});
    } else if (m.type === 'place') {
      const made = await place(m);
      figma.currentPage.selection = made;
      if (!seen(boxOf(made[0]))) figma.viewport.scrollAndZoomIntoView(made);
      figma.commitUndo();
      say({ type: 'placed', id: m.id, count: made.length, where: m.where });
      tellSoon();
    }
  } catch (err) {
    console.error('Kata:', err);
    say({ type: 'error', id: m.id, code: m.kind === 'video' && m.type === 'place' ? 'video' : 'fail', text: String((err && err.message) || err).slice(0, 200) });
  }
};
