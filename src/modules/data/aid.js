// O apoio: painéis que conversam com a peça principal, ligados a ela por linhas.
// Serve em cima de qualquer gráfico. Tudo aqui é conta feita com a tabela.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sum = (l) => l.reduce((a, b) => a + (b || 0), 0);
const WORDS = {
  pt: { mean: 'Média', median: 'Mediana', low: 'Menor', high: 'Maior', of: (a, b) => `${a}º de ${b}`, dist: 'Distribuição', wave: 'Do começo ao fim', track: 'Valores', last: 'Menores', cols: 'Média por coluna', above: 'acima da média', rank: 'Maiores' },
  en: { mean: 'Average', median: 'Median', low: 'Lowest', high: 'Highest', of: (a, b) => `No. ${a} of ${b}`, dist: 'Distribution', wave: 'From start to end', track: 'Values', last: 'Lowest', cols: 'Average by column', above: 'above average', rank: 'Highest' },
};
/** O meio de uma peça, pra onde a linha aponta. */
export function heartOf(m) {
  if (m.at) return m.at;
  if (m.k === 'dot') return [m.x, m.y];
  if (m.k === 'arc') {
    const a = (m.a0 + m.a1) / 2 - (m.raw ? 0 : Math.PI / 2);
    const r = m.a1 - m.a0 > 6.27 ? 0 : (m.r0 + m.r1) / 2;
    return [m.x + r * Math.cos(a), m.y + r * Math.sin(a)];
  }
  if (m.k === 'line') return m.p[m.p.length >> 1];
  if (m.k === 'poly' || m.k === 'loops') {
    const p = m.k === 'loops' ? m.p[0] : m.p;
    return [sum(p.map((q) => q[0])) / p.length, sum(p.map((q) => q[1])) / p.length];
  }
  const w = m.w ?? m.s * (m.part ?? 1);
  return [m.x + w / 2, m.y + (m.h ?? m.s) / 2];
}

/** Reparte a área: a peça de um lado, o apoio do outro. */
export function roomOf(o, P, u, S = 1) {
  if (!o.aid || o.aid === 'none') return { main: P, side: null, foot: null };
  const share = o.aidSize ?? 0.26;
  const air = 40 * u;
  const T = clamp(19 * u * S, 9 * u, 40 * u);
  // o painel tem um mínimo pra caber texto: dali até o tamanho de costume a barra
  // continua andando, em vez de ficar um pedaço dela sem fazer nada
  const from = (least, full) => {
    const usual = Math.max(least, full * 0.26);
    return share >= 0.26 ? Math.max(least, full * share) : least + (usual - least) * Math.max(0, (share - 0.15) / 0.11);
  };
  let [side, foot] = [null, null];
  const main = { ...P };
  if (o.aid === 'side' || o.aid === 'both') {
    const w = from(190 * u, P.w);
    main.w -= w + air;
    side = { x: P.x + P.w - w, y: P.y, w, h: P.h };
  }
  if (o.aid === 'foot' || o.aid === 'both') {
    const h = from(o.aid === 'both' || !(o.links ?? 4) ? T * 7 : T * 12.5, P.h * (o.aid === 'both' ? 0.8 : 1.15));
    main.h -= h + air;
    foot = { x: P.x, y: P.y + P.h - h, w: main.w, h };
  }
  if (main.w < P.w * 0.3 || main.h < P.h * 0.3) return { main: P, side: null, foot: null };
  return { main, side, foot };
}

/** Escurece quem está fora da faixa escolhida. */
export function rangeOf(o, marks, valueOf) {
  const [a, b] = [o.cutLo ?? 0, o.cutHi ?? 1];
  const got = marks.map((m) => (m.tip ? valueOf(m.tip[2]) : null));
  const all = got.filter((v) => v != null).sort((x, y) => x - y);
  // do menor ao maior, como estão escritos: o painel mostra de onde até onde vai o destaque
  const names = new Map(marks.map((m, i) => [got[i], m.tip?.[2]]));
  const said = (q) => names.get(all[clamp(Math.round(q * (all.length - 1)), 0, all.length - 1)]);
  if (!all.length) return null;
  if (a <= 0 && b >= 1) return said;
  const at = (q) => all[clamp(Math.round(q * (all.length - 1)), 0, all.length - 1)];
  const [lo, hi] = [at(Math.min(a, b)), at(Math.max(a, b))];
  marks.forEach((m, i) => got[i] != null && (got[i] < lo || got[i] > hi) && (m.dim = true));
  return said;
}

/**
 * @param {object} L o gráfico pronto (marcas em L.out)
 * @param {object} e { o, main, side, foot, u, S (letra), measure, fmt, valueOf, numbers, series, names, lang, colorAt }
 */
// o link troca aspas e sinais por parecidos: a comparação ignora esses
const plain = (t) => String(t).replace(/[<>"'`‹›”’]/g, '');
export function aidOf(L, e) {
  const { o, u, measure, fmt, valueOf, main } = e;
  const w = WORDS[e.lang === 'en' ? 'en' : 'pt'];
  const hud = o.aidLook !== 'clean';
  const out = [];
  const add = (m) => out.push({ head: true, ...m });
  let T = clamp(19 * u * e.S, 9 * u, 40 * u);
  const thin = 1.7 * u;
  const text = (x, y, t, m = {}) => t !== '' && t != null && add({ k: 'text', role: 'aid', x, y, t: String(t), s: T, w: 600, al: 'l', b: 't', c: 'soft', ...m });
  const line = (p, m = {}) => add({ k: 'line', p, w: thin, c: 'fg', sharp: true, flat: true, ...m });
  const rect = (x, y, a, b, c, m = {}) => a > 0 && b > 0 && add({ k: 'rect', x, y, w: a, h: b, c, solid: true, key: true, ...m });
  // menor e maior valor nas pontas: a letra diminui até os dois caberem lado a lado
  const ends = (p) => {
    const [a, b] = [fmt(nums[0]), fmt(nums.at(-1))];
    const s = Math.min(T, (T * p.w) / Math.max(1, measure(a, T, 600) + measure(b, T, 600) + T * 0.9));
    if (s < 6 * u) return;
    text(p.x, p.y + p.h - s * 0.95, a, { s });
    text(p.x + p.w, p.y + p.h - s * 0.95, b, { al: 'r', s });
  };
  const fit = (t, room, s = T, k = 600) => {
    t = String(t);
    if (measure(t, s, k) <= room) return t;
    while (t.length > 1 && measure(t + '…', s, k) > room) t = t.slice(0, -1);
    return t.trimEnd() + '…';
  };
  const nums = e.numbers.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!nums.length) return out;
  const [lo, hi] = [nums[0], nums.at(-1)];
  const n = nums.length;
  const mean = sum(nums) / n;
  const place = (v) => clamp((v - lo) / (hi - lo || 1), 0, 1);
  const color = (v) => e.colorAt(place(v));

  // ---- quem ganha ligação: valores de verdade que estão na tela
  const seen = new Map();
  // "44,4 mi (22%)", "100% (44,4 mi)" e "Mediana: 4 mi" também dizem um valor
  const told = (t) => {
    for (const x of [t, ...String(t ?? '').split(/[()\n]| entre | e |: /).map((q) => q.trim())]) if (x && valueOf(x) != null) return [valueOf(x), x];
    return [null, t];
  };
  for (const m of L.out) {
    if (m.tips) for (const [x, y, name, part, v] of m.tips) {
      const [q, say] = told(v);
      if (q != null && !seen.has(`${name}|${part}`)) seen.set(`${name}|${part}`, { v: q, name, part, m: { k: 'dot', x, y, at: m.k === 'poly' && !y ? null : [x, y || heartOf(m)[1]] }, t: say });
    }
    if (!m.tip || m.dim) continue;
    const [q, say] = told(m.tip[2]);
    const key = `${m.tip[0]}|${m.tip[1]}`;
    if (q == null) continue;
    if (!seen.has(key)) seen.set(key, { v: q, name: m.tip[0], part: m.tip[1], t: say, list: [m] });
    else seen.get(key).list?.push(m);
  }
  // soma de vários não concorre com valor de um só
  const single = [...seen.values()].filter((x) => x.v <= hi + Math.abs(hi) * 0.01 && x.v >= lo - Math.abs(lo) * 0.01);
  // peça que não marca valor nenhum: os da tabela entram sem linha
  const table = seen.size ? [] : e.series.flatMap((z) => z.vals.map((v, i) => ({ v, name: String(e.day(e.names[i])), part: e.series.length > 1 ? z.name : '', t: fmt(v), m: null }))).filter((x) => Number.isFinite(x.v));
  const items = (single.length ? single : seen.size ? [...seen.values()] : table).map((x) => ({ ...x, m: x.m || x.list?.[x.list.length >> 1] || null })).sort((a, b) => b.v - a.v);
  L.linkable = items.map((x) => ({ key: `${x.name}|${x.part}`, name: [x.name, x.part].filter((t) => t && String(t).trim()).join(', '), t: x.t }));
  const want = o.linkBy === 'own' ? 24 : Math.round(o.links ?? 4);
  let chosen = [];
  const pick = (list) => {
    // valores iguais em fila não contam uma história: pula quem repete o anterior
    const got = [];
    for (const x of list) {
      if (got.length >= want) break;
      const [px, py] = x.m ? heartOf(x.m) : [0, -got.length * 1e4];
      if (list.length > want * 3 && got.some((g) => g.v === x.v || g.m && Math.hypot(heartOf(g.m)[0] - px, heartOf(g.m)[1] - py) < Math.min(main.w, main.h) * 0.12)) continue;
      got.push(x);
    }
    // pediu mais do que há de lugares separados: completa com os vizinhos
    for (const x of list) if (got.length >= want) break; else if (!got.includes(x)) got.push(x);
    return got;
  };
  if (want) {
    if (o.linkBy === 'own') chosen = (o.linkOwn || []).map((k) => items.find((x) => plain(`${x.name}|${x.part}`) === plain(k))).filter(Boolean);
    else if (o.linkBy === 'even') chosen = [...new Set(Array.from({ length: Math.min(want, items.length) }, (_, i) => items[Math.round((i * (items.length - 1)) / Math.max(1, want - 1))]))];
    else if (o.linkBy === 'low') chosen = pick([...items].reverse());
    else if (o.linkBy === 'both') {
      const a = pick(items).slice(0, Math.ceil(want / 2));
      chosen = [...a, ...pick([...items].reverse()).filter((x) => !a.includes(x)).slice(0, Math.floor(want / 2))];
    } else if (o.linkBy === 'middle') chosen = pick([...items].sort((a, b) => Math.abs(a.v - mean) - Math.abs(b.v - mean)));
    else chosen = pick(items);
  }
  const rank = (x) => items.filter((y) => y.v > x.v).length + 1;

  // ---- moldura de um painel
  const panel = (b, title) => {
    if (hud) {
      const k = 13 * u;
      line([[b.x + k, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h - k], [b.x + b.w - k, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y + k], [b.x + k, b.y]], { c: 'axis' });
      rect(b.x + b.w - 26 * u, b.y - 3 * u, 26 * u, 6 * u, e.colorAt(0.9));
    } else line([[b.x, b.y], [b.x + b.w, b.y]], { w: 3 * u });
    const p = hud ? 14 * u : 0;
    const top = title ? T * 1.55 : 0;
    if (title) text(b.x + p, b.y + (hud ? 11 : 12) * u, fit(title, b.w - p * 2 - 30 * u), { w: 700, c: 'fg' });
    return { x: b.x + p, y: b.y + (hud ? 11 : 12) * u + top, w: b.w - p * 2, h: b.h - top - (hud ? 24 : 14) * u };
  };
  const draw = {
    sum(b) {
      const p = panel(b, '');
      const big = Math.min(p.h * 0.56, T * 3.6, (p.w / Math.max(1, measure(fmt(mean), 100, 700))) * 100);
      text(p.x, p.y, w.mean);
      text(p.x, p.y + T * 1.1, fmt(mean), { s: big, w: 700, c: 'fg' });
      const list = [[w.low, lo], [w.median, nums[n >> 1]], [w.high, hi]];
      const y = p.y + p.h - T * 2.3;
      if (p.y + T * 1.1 + big * 1.05 < y) list.forEach(([t, v], i) => {
        const x = p.x + (i * p.w) / 3;
        rect(x, y - T * 0.35, p.w / 3 - 6 * u, 3 * u, color(v));
        text(x, y, fit(t, p.w / 3 - 6 * u, T * 0.88), { s: T * 0.88 });
        text(x, y + T * 1.05, fit(fmt(v), p.w / 3 - 4 * u, T, 700), { w: 700, c: 'fg' });
      });
    },
    dist(b) {
      const p = panel(b, w.dist);
      const N = clamp(Math.round(p.w / (11 * u)), 8, 48);
      const bins = new Array(N).fill(0);
      nums.forEach((v) => (bins[Math.min(N - 1, Math.floor(place(v) * N))] += 1));
      const top = Math.max(...bins);
      const h = p.h - T * 1.3;
      const cell = 6 * u;
      bins.forEach((c, i) => {
        const x = p.x + (i * p.w) / N;
        const tall = (c / top) * h;
        // no HUD a barra é feita de segmentos
        if (hud) for (let y = 0; y < tall - 0.5 || (c && !y); y += cell) rect(x, p.y + h - y - cell * 0.72, p.w / N - 2 * u, cell * 0.72, e.colorAt((i + 0.5) / N));
        else rect(x, p.y + h - tall, p.w / N - 2 * u, tall, e.colorAt((i + 0.5) / N));
      });
      const x = p.x + place(mean) * p.w;
      line([[x, p.y - 2 * u], [x, p.y + h]], { dashed: true });
      ends(p);
    },
    wave(b) {
      if (!e.flow && !o.aidRank) return draw.rank(b);
      const p = panel(b, w.wave);
      const many = e.series.length > 2;
      const list = (many ? e.series.map((s) => s.vals) : e.names.map((_, i) => e.series.map((s) => s.vals[i]))).map((l) => ((v) => (v.length ? sum(v) / v.length : null))(l.filter((v) => v != null))).map((v, i) => [i, v]).filter((x) => x[1] != null);
      if (list.length < 2) return;
      const names = many ? e.series.map((s) => s.name) : e.names;
      const vs = list.map((x) => x[1]);
      const [a, z] = [Math.min(...vs), Math.max(...vs)];
      const h = p.h - T * 1.4;
      const M = list.at(-1)[0] || 1;
      const X = (i) => p.x + (i / M) * p.w;
      const Y = (v) => p.y + h - ((v - a) / (z - a || 1)) * h * 0.92;
      // curva com muitos pontos vira faixa de menor a maior
      const k = Math.max(1, Math.floor(list.length / 160));
      const line2 = list.filter((_, i) => i % k === 0).map(([i, v]) => [X(i), Y(v)]);
      if (hud) for (let i = 1; i < 4; i++) line([[p.x, p.y + (h * i) / 4], [p.x + p.w, p.y + (h * i) / 4]], { c: 'grid', w: 1.2 * u });
      add({ k: 'poly', p: [...line2, [line2.at(-1)[0], p.y + h], [line2[0][0], p.y + h]], c: e.colorAt(0.35), solid: true, key: true, see: 0.4 });
      line(line2, { c: e.colorAt(0.95), w: 3 * u, sharp: false });
      const best = list.reduce((q, x) => (x[1] > q[1] ? x : q));
      add({ k: 'dot', x: X(best[0]), y: Y(best[1]), r: 5.5 * u, c: 'fg', solid: true, key: true });
      const [t0, t1] = [String(e.day(names[list[0][0]])), String(e.day(names[M]))];
      text(p.x, p.y + p.h - T * 0.95, fit(t0, p.w * 0.46));
      text(p.x + p.w, p.y + p.h - T * 0.95, fit(t1, p.w * 0.46), { al: 'r' });
    },
    // sem ordem de tempo não há começo nem fim: entram os maiores
    rank: (b) => draw.bars(b, w.rank, items),
    last: (b) => draw.bars(b, w.last, [...items].reverse()),
    cols: (b) => draw.bars(b, w.cols, e.series.map((q) => ((v) => ({ name: q.name, part: '', v: v.length ? sum(v) / v.length : null }))(q.vals.filter((v) => v != null))).filter((q) => q.v != null)),
    bars(b, title, from) {
      const p = panel(b, title);
      const list = from.filter((x, i, l) => l.findIndex((y) => y.name === x.name && y.part === x.part) === i).slice(0, Math.max(1, Math.floor(p.h / (T * 1.35))));
      const top = Math.max(...list.map((x) => Math.abs(x.v)), 0) || 1;
      const row = p.h / Math.max(1, list.length);
      const half = p.w * 0.44;
      list.forEach((x, i) => {
        const y = p.y + i * row;
        text(p.x, y + row / 2, fit(x.name || x.part, half - 8 * u, T * 0.9), { b: 'm', s: T * 0.9 });
        rect(p.x + half, y + row * 0.22, Math.max(3 * u, ((p.w - half) * Math.abs(x.v)) / top), row * 0.56, color(x.v));
      });
    },
    dial(b) {
      const p = panel(b, '');
      const part = nums.filter((v) => v > mean).length / n;
      const r = Math.min(p.w * 0.5, p.h * 0.62);
      const [cx, cy] = [p.x + p.w / 2, p.y + r + 2 * u];
      const [a0, a1] = [-2.2, 2.2];
      const N = hud ? 32 : 1;
      for (let i = 0; i < N; i++) {
        const [q0, q1] = [i / N, (i + 0.72) / N];
        if (hud) add({ k: 'arc', x: cx, y: cy, r0: r * 0.74, r1: r, a0: a0 + (a1 - a0) * q0, a1: a0 + (a1 - a0) * q1, c: q0 < part ? e.colorAt(q0) : 'quiet', solid: true, key: true });
      }
      if (!hud) (add({ k: 'arc', x: cx, y: cy, r0: r * 0.8, r1: r, a0, a1, c: 'quiet', solid: true, key: true }), add({ k: 'arc', x: cx, y: cy, r0: r * 0.8, r1: r, a0, a1: a0 + (a1 - a0) * part, c: e.colorAt(0.9), solid: true, key: true }));
      const t = `${Math.round(part * 100)}%`;
      const s = Math.min(r * 0.62, T * 3);
      text(cx, cy, t, { s, w: 700, al: 'c', b: 'm', c: 'fg' });
      text(cx, p.y + p.h - T * 0.95, fit(w.above, p.w), { al: 'c' });
    },
    track(b) {
      const p = panel(b, w.track);
      const room = Math.max(4 * u, p.h - T * 1.1 - 20 * u);
      const h = Math.min(room - 6 * u, 40 * u);
      const y = p.y + 4 * u + room / 2;
      const k = Math.max(1, Math.floor(n / 260));
      // um risco por valor: onde junta, há muitos parecidos
      nums.filter((_, i) => i % k === 0).forEach((v) => rect(p.x + place(v) * p.w - 0.8 * u, y - h / 2, 1.6 * u, h, color(v), { see: 0.85 }));
      line([[p.x, y + h / 2 + 5 * u], [p.x + p.w, y + h / 2 + 5 * u]], { c: 'axis' });
      const at = (q) => nums[clamp(Math.round(q * (n - 1)), 0, n - 1)];
      for (const q of [Math.min(o.cutLo ?? 0, o.cutHi ?? 1), Math.max(o.cutLo ?? 0, o.cutHi ?? 1)]) {
        const x = p.x + place(at(q)) * p.w;
        rect(x - 3 * u, y - h / 2 - 5 * u, 6 * u, h + 10 * u, 'fg');
      }
      chosen.forEach((c) => {
        const x = p.x + place(c.v) * p.w;
        add({ k: 'poly', p: [[x, y + h / 2 + 8 * u], [x + 6 * u, y + h / 2 + 18 * u], [x - 6 * u, y + h / 2 + 18 * u]], c: color(c.v), solid: true, key: true });
      });
      ends(p);
    },
  };
  // cada linha tem a própria pista no vão entre a peça e as caixas
  const lead = (x, to, way, lane, then) => x.m && (o.linkLine ?? 1) > 0 && add({ k: 'lead', of: x.m, to, then, way, main, lane, c: color(x.v), w: thin * 1.25 * (o.linkLine ?? 1), r: 10 * u, over: true, hud });
  /** Uma caixa por valor pedido: se faltar altura elas encolhem, viram uma linha só ou abrem outra coluna. */
  const boxes = (b, way) => {
    if (!chosen.length || b.h < T) return;
    const across = way === 'y';
    const list = [...chosen].sort((p, q) => (p.m && q.m ? heartOf(p.m)[across ? 0 : 1] - heartOf(q.m)[across ? 0 : 1] : 0));
    const n = list.length;
    const t0 = T * (o.linkSize ?? 1);
    let best = null;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      const gap = Math.min(12 * u, (b.h * 0.25) / rows);
      const [w, h] = [(b.w - 12 * u * (cols - 1)) / cols, (b.h - gap * (rows - 1)) / rows];
      const two = Math.min(1, w / (t0 * 6.3), h / (t0 * 3.4));
      const one = Math.min(1, w / (t0 * 9.5), h / (t0 * 1.75)) * 0.97;
      const score = Math.max(two, one) - (across ? rows - 1 : cols - 1) * 0.04;
      if (!best || score > best.score) best = { score, cols, rows, w, h: Math.min(h, across ? 1e9 : t0 * 6), gap, inline: one > two, z: Math.max(two, one) };
    }
    list.forEach((x, i) => {
      const [cx, cy] = across ? [i % best.cols, Math.floor(i / best.cols)] : [Math.floor(i / best.rows), i % best.rows];
      const r = { x: b.x + cx * (best.w + 12 * u), y: b.y + cy * (best.h + best.gap), w: best.w, h: best.h };
      const c = color(x.v);
      const t = t0 * best.z;
      const k = Math.min(11 * u, r.h * 0.3);
      if (hud) line([[r.x + k, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h - k], [r.x + r.w - k, r.y + r.h], [r.x, r.y + r.h], [r.x, r.y + k], [r.x + k, r.y]], { c: 'fg', w: thin });
      rect(r.x, r.y + (hud ? k : 0), 6 * u, r.h - (hud ? k : 0), c);
      const px = r.x + 18 * u;
      const room = r.w - 28 * u;
      const name = [x.name, x.part].filter((q) => q && String(q).trim()).join(', ');
      const bar = o.linkBar !== false;
      if (best.inline) {
        const s = Math.min(t * 1.15, r.h * 0.6);
        const own = measure(x.t, s, 700);
        const y = r.y + r.h / 2 - (bar && r.h > t * 1.6 ? 2.5 * u : 0);
        text(px, y, fit(name, Math.max(t, room - own - t * 0.7), t, 600), { s: t, w: 600, b: 'm' });
        text(px + room, y, x.t, { s, w: 700, al: 'r', b: 'm', c: 'fg' });
        if (bar && r.h > t * 1.6) (rect(px, r.y + r.h - 7 * u, room, 3 * u, 'quiet'), rect(px, r.y + r.h - 7 * u, Math.max(3 * u, room * place(x.v)), 3 * u, c));
      } else {
        const y0 = r.y + Math.min(10 * u, r.h * 0.1);
        text(px, y0, fit(name, room, t, 700), { s: t, w: 700, c: 'fg' });
        const s = Math.min(r.h * 0.34, t * 2, (room / Math.max(1, measure(x.t, 100, 700))) * 100);
        text(px, y0 + t * 1.15, x.t, { s, w: 700, c: 'fg' });
        if (o.linkRank !== false && r.h > 10 * u + t * 2.35 + s + 18 * u) text(px, y0 + t * 1.3 + s, fit(w.of(rank(x), items.length), room, t * 0.86), { s: t * 0.86 });
        // barra: onde o valor cai entre o menor e o maior
        const y = r.y + r.h - 12 * u;
        if (bar && r.h > t * 3.3) (rect(px, y, room, 5 * u, 'quiet'), rect(px, y, Math.max(3 * u, room * place(x.v)), 5 * u, c));
      }
      // da segunda fileira em diante a linha chega pelo vão, sem riscar a caixa da frente
      const lane = 9 * u + (22 * u * (i + 0.5)) / n;
      if (across) (cy ? lead(x, [r.x - 6 * u, b.y], way, lane, [[r.x - 6 * u, r.y + r.h / 2], [r.x, r.y + r.h / 2]]) : lead(x, [r.x + r.w / 2, r.y], way, lane));
      else if (cx) lead(x, [b.x, r.y - best.gap / 2], way, lane, [[r.x + r.w / 2, r.y - best.gap / 2], [r.x + r.w / 2, r.y]]);
      else lead(x, [r.x, r.y + r.h / 2], way, lane);
    });
  };
  const on = (k, or) => o[k] ?? or;
  const wide = !e.side;
  const parts = [['sum', on('aidSum', true), 1.35], ['dist', on('aidDist', true), 1.1], ['wave', on('aidWave', true), 1.1], ['rank', o.aidRank, 1.2], ['last', o.aidLast, 1.2], ['cols', o.aidCols, 1.2], ['dial', on('aidDial', false), 1.25], ['track', on('aidTrack', true), 0.85]].filter((x) => x[1]).map(([k, y, z]) => [k, y, z * (o['w' + k[0].toUpperCase() + k.slice(1)] ?? 1)]);
  // todo painel ligado aparece. Sem lugar, abre outra fileira; só depois a letra encolhe
  const rowOf = (b, list, way) => {
    const gap = 20 * u;
    const [need, wide1] = [T * 6.2, T * 9];
    const far = way === 'x';
    let best = null;
    for (let k = 1; k <= list.length; k++) {
      const most = Math.ceil(list.length / k);
      const long = ((far ? b.h : b.w) - gap * (most - 1)) / most;
      const across = ((far ? b.w : b.h) - gap * (k - 1)) / k;
      const z = Math.min(1, long / (far ? need : wide1), across / (far ? wide1 : T * 4.6));
      if (!best || z > best.z + 0.04) best = { k, most, across, z };
    }
    const was = T;
    T *= clamp(best.z, 0.5, 1);
    for (let j = 0; j < best.k; j++) {
      const some = list.slice(j * best.most, (j + 1) * best.most);
      if (!some.length) break;
      const all = sum(some.map((x) => x[2]));
      const span = (far ? b.h : b.w) - gap * (some.length - 1);
      let at = far ? b.y : b.x;
      const off = j * (best.across + gap);
      for (const [k, , s] of some) {
        const z = (span * s) / all;
        draw[k](far ? { ...b, x: b.x + off, w: best.across, y: at, h: z } : { ...b, y: b.y + off, h: best.across, x: at, w: z });
        at += z + gap;
      }
    }
    T = was;
  };
  // quanto do apoio é dos valores ligados; em zero, a conta de sempre
  const part = chosen.length ? (parts.length ? o.linkSpace || 0 : 1) : 0;
  if (e.side && e.foot) {
    const s = parts.filter((x) => ['sum', 'dial'].includes(x[0]));
    const f = parts.filter((x) => !s.includes(x));
    const h = !s.length ? 0 : !chosen.length ? e.side.h : part ? e.side.h * (1 - part) : Math.min(e.side.h * 0.44, T * 9 * s.length);
    if (s.length) rowOf({ ...e.side, h }, s, 'x');
    boxes({ ...e.side, y: e.side.y + (h ? h + 20 * u : 0), h: e.side.h - (h ? h + 20 * u : 0) }, 'x');
    if (f.length) rowOf(e.foot, f, 'y');
  } else if (e.side) {
    const h = !parts.length ? 0 : part ? e.side.h * (1 - part) : Math.min(e.side.h * (chosen.length ? 0.62 : 1), sum(parts.map((x) => x[2])) * T * 8);
    const left = e.side.h - h - (h ? 20 * u : 0);
    boxes({ ...e.side, h: part || !h ? left : Math.min(chosen.length * T * 6, left) }, 'x');
    if (h) rowOf({ ...e.side, y: e.side.y + e.side.h - h, h }, parts, 'x');
  } else if (e.foot) {
    const split = !chosen.length ? 0 : part ? (e.foot.h - (parts.length ? 20 * u : 0)) * part : Math.min(e.foot.h * 0.44, T * 6);
    if (split) boxes({ ...e.foot, h: split }, 'y');
    if (parts.length) rowOf({ ...e.foot, y: e.foot.y + (split ? split + 20 * u : 0), h: e.foot.h - (split ? split + 20 * u : 0) }, parts, 'y');
  }
  void wide;

  // ---- HUD em volta da peça: cantos, régua e mira
  if (hud && on('aidFrame', true)) {
    const g = 9 * u;
    const [x0, y0, x1, y1] = [main.x - g, main.y - g, main.x + main.w + g, main.y + main.h + g];
    const k = Math.min(main.w, main.h) * 0.06;
    for (const [x, y, a, b] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) line([[x + a * k, y], [x, y], [x, y + b * k]], { w: 3 * u });
    const N = 48;
    for (let i = 1; i < N; i++) {
      const long = i % 6 === 0 ? 9 * u : 4.5 * u;
      const x = x0 + ((x1 - x0) * i) / N;
      const y = y0 + ((y1 - y0) * i) / N;
      if (x > x0 + k * 1.2 && x < x1 - k * 1.2) line([[x, y0], [x, y0 - long]], { c: 'axis', w: 1.3 * u });
      if (y > y0 + k * 1.2 && y < y1 - k * 1.2) line([[x0, y], [x0 - long, y]], { c: 'axis', w: 1.3 * u });
    }
  }
  if (on('aidNet', false) && chosen.length > 1) chosen.forEach((x, i) => i && x.m && chosen[i - 1].m && add({ k: 'lead', of: chosen[i - 1].m, of2: x.m, c: 'fg', w: thin, r: 0, over: true, dashed: true }));
  if (on('aidCross', false) && chosen[0]?.m) add({ k: 'lead', of: chosen[0].m, cross: main, c: 'fg', w: thin, r: 0, over: true, dashed: true });
  return out;
}
