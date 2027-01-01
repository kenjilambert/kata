// Como se lê cada gráfico: o que nele muda com o valor, onde estão o maior e o menor,
// e a escala pra comparar. Vale pra todos, sem cada um precisar desenhar a sua.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** O que cresce com o valor. Só entra aqui gráfico em que isso é verdade no desenho. */
const BY = {
  wide: 'shades prisma prisms chutes plait tower spindle',
  thick: 'squeeze codefan panels flow chord arcs finesteps barcode chips plaidgrid crosslines plaid bundle',
  long: 'sift plates lightsteps signrows flares fallsline pixelstar cornerspire ledcube coredeck cableloops glide track flarefield cablerack lasers bolts worm marker redacted sunrays hudbars signlayers petals gelrun',
  high: 'cubes glowcards arcgrid spring chainlinks engraved isocity scalearch gel waveribbons voxelswarm softridge lightstrips wiresite ringrelief twinhills heatridge heatline heattide horizonwave rootflow floors scraps discs pulses flames crystal city range terrain glowslabs cloudbox stems massif torus',
  size: 'quilt threadtree suntapes bricktunnel network sunstrip heatstack heatdots hudDots drops cells smoke ferro bokeh gravity soap jelly agate flakes vitral torn tubes pinwheels quilling orbits blobs board overplan tagmass glowblocks mapbubbles harmonic dotstars starbursts boxes bubbles hours dotweek',
  many: 'mapstack gridfunnel lightfunnel rosewindow dotcensus cubeflow stripefield clumps gauge pinch dotring netgrid jar',
  far: 'scope airspace bloom',
  open: 'sunburst fans kirigami cutouts corners',
};
BY.high += ' lightpinch phasewave scanbox hudSpectrum';
BY.many += ' crossglass waffle';
BY.thick += ' ribbons';
BY.size += ' hudLamps';
BY.far += ' hudSweep';

BY.light = 'lanes voxels heatroads orbitdeck';
export const HOW = Object.fromEntries(Object.entries(BY).flatMap(([k, l]) => l.split(' ').map((c) => [c, k])));

const centre = (m) => {
  if (m.p?.length) {
    // fio comprido: um ponto em cima dele, longe do meio, onde os fios costumam se juntar
    if (m.k === 'line') return m.p.length > 8 ? m.p[Math.floor(m.p.length * 0.84)] : [(m.p[0][0] + m.p.at(-1)[0]) / 2, (m.p[0][1] + m.p.at(-1)[1]) / 2];
    const n = m.p.length;
    return [m.p.reduce((a, q) => a + q[0], 0) / n, m.p.reduce((a, q) => a + q[1], 0) / n];
  }
  if (m.k === 'arc' && m.a0 != null) { const [r, a] = [((m.r0 || 0) + (m.r1 || 0)) / 2, (m.a0 + m.a1) / 2]; return m.a1 - m.a0 > 6.2 ? [m.x, m.y] : [m.x + Math.cos(a) * r, m.y + Math.sin(a) * r]; }
  if (m.w != null && m.h != null && m.x != null) return [m.x + m.w / 2, m.y + m.h / 2];
  return m.x != null ? [m.x, m.y] : null;
};

/** O maior e o menor que o gráfico desenhou de verdade, e onde. */
export function endsOf(out, valueOf, box) {
  const at = new Map();
  const marks = out.flatMap((m) => (Array.isArray(m.tips) && !m.tip ? m.tips.filter(Array.isArray).map((t) => {
    let y = t[1];
    // faixa: o meio dela naquele ponto
    if (m.p?.length) { const gap = Math.min(...m.p.map((q) => Math.abs(q[0] - t[0]))); const near = m.p.filter((q) => Math.abs(q[0] - t[0]) <= gap + 0.5); y = near.reduce((a, q) => a + q[1], 0) / near.length; }
    return { k: 'dot', x: t[0], y, tip: t.slice(2) };
  }) : [m]));
  for (const m of marks) {
    if (!Array.isArray(m.tip)) continue;
    let v = null;
    let said = '';
    for (let i = m.tip.length - 1; i >= 1 && v == null; i--) if (typeof m.tip[i] === 'string' && m.tip[i]) (v = valueOf(m.tip[i]) ?? valueOf(m.tip[i].split(' (')[0])), (said = m.tip[i]);
    if (v == null) continue;
    const who = String(m.tip[0] ?? '');
    const part = m.tip.length > 2 && m.tip[1] !== said && m.tip[1] != null ? String(m.tip[1]) : '';
    const key = `${who}|${part}`;
    const was = at.get(key);
    const spot = centre(m);
    const seen = spot && Number.isFinite(spot[0] + spot[1]) && (!box || (spot[0] >= box.x && spot[0] <= box.x + box.w && spot[1] >= box.y && spot[1] <= box.y + box.h));
    const edge = spot && box && Number.isFinite(spot[0] + spot[1]) ? [clamp(spot[0], box.x, box.x + box.w), clamp(spot[1], box.y, box.y + box.h)] : null;
    if (!was) at.set(key, { v, said, who, part, spot: seen ? spot : null, edge });
    else if (seen) (was.spots ||= was.spot ? [was.spot] : []).push(spot), (was.spot ||= spot);
  }
  // trajeto "A até B" com o número que a própria cidade B já leva: conta uma vez só
  const list = [...at.values()].filter((x, _, all) => !/ (até|to) /.test(x.who) || !all.some((y) => y !== x && y.v === x.v && y.who.length > 2 && x.who.endsWith(y.who)));
  if (list.length < 2) return null;
  // vários pontos do mesmo item: fica o do meio da fila
  for (const x of list) if (x.spots?.length > 1) x.spot = x.spots[x.spots.length >> 1];
  // o que ficou fora do corte é apontado pela beirada
  for (const x of list) x.spot ||= x.edge;
  list.sort((a, b) => b.v - a.v);
  return list[0].v > list.at(-1).v ? list : null;
}
/** Nome inteiro de um valor. A coluna só entra quando ela diz qual é o item. */
/** Gráficos que já penduram a própria plaquinha em cada item. */
const OWN_TAGS = new Set(['tagmass', 'curtains', 'flightchart', 'nodefield', 'chipboard', 'digitmesh', 'glowblocks', 'glowslabs', 'strata3d']);
export const nameOf = (list, x) => (x.part && list.some((y) => y !== x && y.who === x.who) ? `${x.who} ${x.part}` : x.who);

/** Etiquetas com fio até o lugar do valor. */
export function pinsOf(list, { o, box, texts, m, u, S, W }) {
  const s = 21 * u * S * o.pinsSize;
  const pad = s * 0.42;
  const boxOf = (x) => { const w = m(x.t, x.s, x.w || 500); const l = x.x - (x.al === 'c' ? w / 2 : x.al === 'r' ? w : 0); const t = x.b === 't' ? x.y : x.b === 'm' ? x.y - x.s / 2 : x.y - x.s * 0.8; return [l, t, l + w, t + x.s]; };
  const own = texts.filter((t) => !t.head);
  const bits = (x) => [x.who, x.part, x.said].filter(Boolean).join(' ').split(/\s+/);
  // o que o gráfico já escreveu deste item, perto dele
  const wrote = (x) => own.filter((t) => (Math.hypot(t.x - x.spot[0], t.y - x.spot[1]) < W * 0.2 || (x.who.length > 2 && (t.t === x.who || (t.t === x.said && own.some((n) => n.t === x.who && Math.abs(n.x - t.x) < t.s * 2 && Math.abs(n.y - t.y) < t.s * 3))) && alone(x))) && (t.t === x.said || String(t.t).split(/\s+/).every((w) => bits(x).includes(w.replace(/,$/, '')) || bits(x).includes(w))));
  const alone = (x) => !list.some((y) => y !== x && y.who === x.who);
  const named = list.filter((x) => own.some((t) => String(t.t).length > 2 && x.who.startsWith(String(t.t).replace(/…$/, '')))).length > list.length / 3;
  const tops = clamp(Math.round(o.pinsTop < 0 ? (list.length <= 40 && !named ? 3 : 1) : o.pinsTop), 0, 12);
  const lows = clamp(Math.round(o.pinsLow), 0, 12);
  const pick = [...list.slice(0, tops).map((x) => [x, true]), ...list.slice(Math.max(tops, list.length - lows)).reverse().map((x) => [x, false])].filter(([x]) => {
    if (!x.spot) return false;
    const mine = wrote(x);
    const end = x === list[0] || x === list.at(-1);
    const big = s * (end ? 1.25 : 0.8);
    const number = mine.some((t) => t.t === x.said);
    // texto grande do próprio gráfico fica; pequeno dá lugar à etiqueta
    if (number && mine.every((t) => t.s >= big * 0.8) && mine.some((t) => t.s >= big)) return false;
    if (number && OWN_TAGS.has(o.chart)) return false;
    if (number) mine.forEach((t) => (t.hide = true));
    else if (mine.some((t) => t.t === x.who)) x.bare = true; // o nome já está lá: a etiqueta traz só o número
    return true;
  });
  const taken = texts.filter((t) => !t.hide).map(boxOf);
  const out = [];
  const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2];
  const [laid, wires] = [[], []];
  const hits = (b) => taken.some((t) => t[0] < b[2] && t[2] > b[0] && t[1] < b[3] && t[3] > b[1]);
  pick.forEach(([x, top], i) => {
    const [ax, ay] = x.spot;
    let name = x.bare ? '' : nameOf(list, x);
    const most = Math.min(box.w * 0.62, s * 17);
    const num = m(x.said, s, 700);
    while (name.length > 4 && m(name, s, 500) > most - num - pad * 3) name = name.slice(0, -2).trimEnd() + '…';
    const w = num + (name ? s * 0.42 + m(name, s, 500) : 0) + pad * 2;
    const h = s + pad * 1.5;
    const reach = s * 2.1 * o.pinsFar;
    // sai pra longe do centro; se cair em cima de outro texto, roda até achar lugar
    const a0 = Math.atan2(ay - cy || (top ? -1 : 1), ax - cx || 0.01);
    let best = null;
    for (let t = 0; t < 24 && !best; t++) {
      const a = a0 + (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 0.55;
      const far = reach + (t > 11 ? s * 2.2 : 0);
      const px = clamp(ax + Math.cos(a) * (far + w / 2) - w / 2, box.x, Math.max(box.x, box.x + box.w - w));
      const py = clamp(ay + Math.sin(a) * (far + h / 2) - h / 2, box.y, Math.max(box.y, box.y + box.h - h));
      const b = [px, py, px + w, py + h];
      const [lx, ly] = [clamp(ax, b[0], b[2]), clamp(ay, b[1], b[3])];
      const cross = [0.3, 0.55, 0.8].some((q) => laid.some((t) => ((X, Y) => X > t[0] && X < t[2] && Y > t[1] && Y < t[3])(ax + (lx - ax) * q, ay + (ly - ay) * q))) || [0.3, 0.55, 0.8].some((q) => wires.some(([x0, y0, x1, y1]) => ((X, Y) => X > b[0] && X < b[2] && Y > b[1] && Y < b[3])(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q)));
      if (!cross && !hits([b[0] - s * 0.3, b[1] - s * 0.3, b[2] + s * 0.3, b[3] + s * 0.3]) && !(ax > b[0] - s * 0.3 && ax < b[2] + s * 0.3 && ay > b[1] - s * 0.3 && ay < b[3] + s * 0.3)) best = b;
    }
    if (!best) return;
    taken.push(best, [ax - s * 0.4, ay - s * 0.4, ax + s * 0.4, ay + s * 0.4]);
    const [bx, by] = best;
    const [ex, ey] = [clamp(ax, bx, best[2]), clamp(ay, by, best[3])];
    laid.push(best);
    wires.push([ax, ay, ex, ey]);
    const r = s * 0.3;
    const d = Math.hypot(ex - ax, ey - ay) || 1;
    const line = Math.max(1.1 * u, s * 0.075);
    const base = { role: 'pin', solid: true, crisp: 1 };
    // contorno escuro por baixo: o fio aparece em cima de claro e de escuro
    for (const [c, e] of [['bg', line * 1.1], ['fg', 0]]) {
      if (d > r) out.push({ ...base, k: 'line', p: [[ax + ((ex - ax) / d) * r, ay + ((ey - ay) / d) * r], [ex, ey]], w: line + e * 2, c });
      out.push({ ...base, k: 'arc', x: ax, y: ay, r0: r - line / 2 - e, r1: r + line / 2 + e, a0: 0, a1: Math.PI * 2, c });
    }
    out.push({ ...base, k: 'rect', x: bx - line, y: by - line, w: w + line * 2, h: h + line * 2, c: top ? 'bg' : 'fg' }, { ...base, k: 'rect', x: bx, y: by, w, h, c: top ? 'fg' : 'bg' });
    const c = top ? 'bg' : 'fg';
    out.push({ k: 'text', role: 'pin', x: bx + pad, y: by + h / 2, t: x.said, s, w: 700, al: 'l', b: 'm', c });
    if (name) out.push({ k: 'text', role: 'pin', x: bx + pad + num + s * 0.42, y: by + h / 2, t: name, s, w: 500, al: 'l', b: 'm', c });
  });
  return out;
}

/** O desenhinho da escala: do menor ao maior, no que o gráfico usa. Devolve a largura. */
export function ruler(kind, x, y, s, add) {
  const box = (bx, by, w, h, more) => add({ crisp: 1, k: 'rect', x: bx, y: by, w, h, c: 'fg', key: true, solid: true, ...more });
  const disc = (cx, rad) => add({ crisp: 1, k: 'arc', x: cx, y: y + s * 0.5, r0: 0, r1: rad, a0: 0, a1: Math.PI * 2, c: 'fg', key: true, solid: true });
  const n = 5;
  const W = s * 4.6;
  const q = (i) => (i + 1) / n;
  const step = W / n;
  if (kind === 'wide' || kind === 'thick') add({ k: 'poly', p: [[x, y + s * 0.44], [x + W, y], [x + W, y + s], [x, y + s * 0.56]], c: 'fg', key: true, solid: true });
  else if (kind === 'light') for (let i = 0; i < 24; i++) box(x + (i * W) / 24, y, W / 24 + 0.6, s, { see: 0.06 + 0.94 * (i / 23) ** 1.4 });
  else if (kind === 'high') for (let i = 0; i < n; i++) box(x + i * step, y + s * (1 - q(i)), step * 0.72, s * q(i));
  else if (kind === 'long') for (let i = 0; i < 3; i++) box(x, y + s * (0.06 + i * 0.34), (W * (i + 1)) / 3, s * 0.2);
  else if (kind === 'many') for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) box(x + i * step + (j % 2) * s * 0.34, y + s * (0.72 - Math.floor(j / 2) * 0.34), s * 0.24, s * 0.24);
  else if (kind === 'far') { box(x, y + s * 0.44, W, s * 0.12); for (const i of [0, 1, 2]) disc(x + (W * i) / 2, s * 0.17); }
  else if (kind === 'open') for (let i = 0; i < 4; i++) { const a = 0.18 + i * 0.36; const px = x + (i + 0.5) * (W / 4); add({ k: 'poly', p: [[px, y + s], ...[-1, -0.5, 0, 0.5, 1].map((t) => [px + Math.sin(a * t) * s * 0.92, y + s - Math.cos(a * t) * s * 0.92])], c: 'fg', key: true, solid: true }); }
  else for (let i = 0; i < n; i++) disc(x + (i + 0.5) * step, s * 0.5 * Math.sqrt(q(i)));
  return W;
}
export const HOW_NAMES = {
  light: ['Brilho', 'Brightness', '明るさ'], wide: ['Largura', 'Width', '幅'], thick: ['Espessura', 'Thickness', '太さ'], long: ['Comprimento', 'Length', '長さ'], high: ['Altura', 'Height', '高さ'], size: ['Tamanho', 'Size', '大きさ'], many: ['Quantidade', 'Count', '数'], far: ['Distância do centro', 'Distance from center', '中心からの距離'], open: ['Abertura', 'Opening', '開き'],
};
