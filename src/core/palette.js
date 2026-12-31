export const PRESETS = {
  blank: {
    label: 'Limpo',
    background: '#ffffff',
    colors: [{ color: '#111111', weight: 1 }],
  },
  // paleta do site em si (mesmo --bg/--accent/--accent-2/--text de
  // style.css) — o primeiro tema de verdade que aparece ao abrir o site
  // (antes do Terracota), ver themes.json e o "find(key => key !== 'blank')"
  // em grid-icons/index.js (pega sempre o primeiro tema real da lista).
  kata: {
    label: 'Kata',
    background: '#0a0a0a',
    // era 4 cores (a 4ª, #141414, quase preta — tão perto do fundo #0a0a0a
    // que uma forma sorteada com essa cor ficava quase invisível, só uma
    // "mancha" um pouco mais clara que o fundo, do formato QUADRADO da
    // célula em vez do formato da própria forma — a diagonal de um losango/
    // triângulo não cobre a célula inteira, sobrando um canto do quadrado
    // da célula pintado nessa cor quase-preta por trás, bem visível contra
    // o fundo mesmo sendo um preto "quase igual"). Removida — só as 3 cores
    // de marca de verdade (vermelho/creme/azul).
    colors: [
      { color: '#ea4530', weight: 3 },
      { color: '#f1eec0', weight: 3 },
      { color: '#3aa1d8', weight: 2 },
    ],
  },
  tropical: {
    label: 'Tropical',
    background: '#0b3d2e',
    colors: [
      { color: '#ff6b6b', weight: 3 },
      { color: '#ffd166', weight: 3 },
      { color: '#06d6a0', weight: 2 },
      { color: '#f2f2f2', weight: 1 },
    ],
  },
  nordico: {
    label: 'Nórdico',
    background: '#eef1f4',
    colors: [
      { color: '#2b3a4a', weight: 3 },
      { color: '#8fb8de', weight: 3 },
      { color: '#d1495b', weight: 1 },
      { color: '#3d3d3d', weight: 2 },
    ],
  },
  terracota: {
    label: 'Terracota',
    background: '#f4e9dd',
    colors: [
      { color: '#c1502e', weight: 3 },
      { color: '#e0a458', weight: 3 },
      { color: '#5c3d2e', weight: 2 },
      { color: '#7d8c6c', weight: 1 },
    ],
  },
  oceano: {
    label: 'Oceano',
    background: '#08243a',
    colors: [
      { color: '#4cc9f0', weight: 3 },
      { color: '#0f6674', weight: 2 },
      { color: '#caf0f8', weight: 2 },
      { color: '#023e8a', weight: 2 },
    ],
  },
  monocromatico: {
    label: 'Monocromático',
    background: '#ffffff',
    colors: [
      { color: '#111111', weight: 3 },
      { color: '#4a4a4a', weight: 2 },
      { color: '#8a8a8a', weight: 2 },
      { color: '#cfcfcf', weight: 2 },
    ],
  },
  neon: {
    label: 'Neon',
    background: '#0a0a0a',
    colors: [
      { color: '#ff2fd0', weight: 2 },
      { color: '#00f5ff', weight: 2 },
      { color: '#c6ff00', weight: 2 },
      { color: '#7c3aed', weight: 2 },
    ],
  },
  sunset: {
    label: 'Sunset',
    background: '#2b1330',
    colors: [
      { color: '#ff5e5b', weight: 3 },
      { color: '#ff9f1c', weight: 3 },
      { color: '#ffd60a', weight: 2 },
      { color: '#c9184a', weight: 2 },
    ],
  },
  floresta: {
    label: 'Floresta',
    background: '#1b2a1e',
    colors: [
      { color: '#2d6a4f', weight: 3 },
      { color: '#74c69d', weight: 3 },
      { color: '#95753a', weight: 2 },
      { color: '#d8c9a3', weight: 1 },
    ],
  },
  pastel: {
    label: 'Pastel',
    background: '#fbf6f9',
    colors: [
      { color: '#ffc4d6', weight: 3 },
      { color: '#c4e0ff', weight: 3 },
      { color: '#d9c4ff', weight: 2 },
      { color: '#c4ffd9', weight: 2 },
    ],
  },
  urbano: {
    label: 'Urbano',
    background: '#2b2b2e',
    colors: [
      { color: '#9a9a9a', weight: 3 },
      { color: '#e4e4e4', weight: 2 },
      { color: '#f2601c', weight: 1 },
      { color: '#5a5a5e', weight: 2 },
    ],
  },
  vintage: {
    label: 'Vintage',
    background: '#e8dcc4',
    colors: [
      { color: '#a44a3f', weight: 3 },
      { color: '#c98a4b', weight: 2 },
      { color: '#5b7065', weight: 2 },
      { color: '#3c3229', weight: 1 },
    ],
  },
  acidico: {
    label: 'Ácido',
    background: '#1a2400',
    colors: [
      { color: '#c6ff00', weight: 3 },
      { color: '#6b8e00', weight: 2 },
      { color: '#eaffb0', weight: 1 },
      { color: '#2f3d00', weight: 2 },
    ],
  },
  amonia: {
    label: 'Amônia',
    background: '#eef7f2',
    colors: [
      { color: '#7fd8c4', weight: 3 },
      { color: '#2b8a72', weight: 2 },
      { color: '#d8f3e6', weight: 2 },
      { color: '#3d5a54', weight: 1 },
    ],
  },
  cromado: {
    label: 'Cromado',
    background: '#1c1e22',
    colors: [
      { color: '#b8bec7', weight: 3 },
      { color: '#6f7885', weight: 2 },
      { color: '#e8ecef', weight: 2 },
      { color: '#3a3f46', weight: 1 },
    ],
  },
  vulcanico: {
    label: 'Vulcânico',
    background: '#170606',
    colors: [
      { color: '#c1272d', weight: 3 },
      { color: '#ff6a00', weight: 2 },
      { color: '#3a0a0a', weight: 2 },
      { color: '#1a1a1a', weight: 1 },
    ],
  },
  jacquard: {
    label: 'Jacquard',
    background: '#050417',
    colors: [
      { color: '#e53e46', weight: 3 },
      { color: '#4a50b4', weight: 3 },
      { color: '#7cc7dc', weight: 2 },
      { color: '#aab2e4', weight: 2 },
      { color: '#254879', weight: 2 },
      { color: '#f3d9d2', weight: 1 },
    ],
  },
  cianotipo: {
    label: 'Cianótipo',
    background: '#08131e',
    colors: [
      { color: '#1b9fdc', weight: 3 },
      { color: '#0f6eb5', weight: 3 },
      { color: '#e8eee2', weight: 2 },
      { color: '#e6df86', weight: 2 },
      { color: '#0d437c', weight: 2 },
      { color: '#8fc9d6', weight: 1 },
    ],
  },
  ameixa: {
    label: 'Ameixa',
    background: '#36062e',
    colors: [
      { color: '#fbfbd8', weight: 3 },
      { color: '#cb3fa2', weight: 3 },
      { color: '#e2324e', weight: 2 },
      { color: '#f78fb0', weight: 2 },
      { color: '#8fdcb8', weight: 2 },
      { color: '#8a4fd6', weight: 1 },
    ],
  },
  risografia: {
    label: 'Risografia',
    background: '#efe9df',
    colors: [
      { color: '#f59928', weight: 3 },
      { color: '#f5589f', weight: 3 },
      { color: '#2c2f6e', weight: 2 },
      { color: '#462d27', weight: 2 },
      { color: '#f9a9d2', weight: 2 },
      { color: '#fadd9c', weight: 1 },
    ],
  },
  brinquedo: {
    label: 'Brinquedo',
    background: '#17181b',
    colors: [
      { color: '#0a74f7', weight: 3 },
      { color: '#2f9150', weight: 2 },
      { color: '#f66840', weight: 2 },
      { color: '#e6e4dc', weight: 2 },
      { color: '#8a8c89', weight: 1 },
    ],
  },
  fachada: {
    label: 'Fachada',
    background: '#0d0d10',
    colors: [
      { color: '#2c58d0', weight: 3 },
      { color: '#ee5a4b', weight: 2 },
      { color: '#f3f3f5', weight: 2 },
      { color: '#a5dbe4', weight: 1 },
      { color: '#152c7a', weight: 2 },
    ],
  },
  gel: {
    label: 'Gel',
    background: '#f9faf6',
    colors: [
      { color: '#13b3c0', weight: 3 },
      { color: '#ee5aa6', weight: 3 },
      { color: '#f0503f', weight: 2 },
      { color: '#e2a02f', weight: 2 },
      { color: '#4a46b8', weight: 2 },
      { color: '#94a63f', weight: 1 },
    ],
  },
  madras: {
    label: 'Madras',
    background: '#ebf1ed',
    colors: [
      { color: '#257bfe', weight: 3 },
      { color: '#fa6f31', weight: 2 },
      { color: '#176224', weight: 2 },
      { color: '#f47ecc', weight: 2 },
      { color: '#54040a', weight: 2 },
      { color: '#93e5fe', weight: 2 },
      { color: '#1a9dcb', weight: 1 },
      { color: '#feb886', weight: 1 },
      { color: '#fdb4e5', weight: 1 },
      { color: '#d3f9d3', weight: 1 },
    ],
  },
  sinal: {
    label: 'Sinal',
    background: '#04121e',
    colors: [
      { color: '#0445fc', weight: 3 },
      { color: '#d4fe03', weight: 2 },
      { color: '#f2eadb', weight: 2 },
      { color: '#dbcafd', weight: 2 },
      { color: '#b3f4f7', weight: 2 },
      { color: '#f2a61b', weight: 2 },
      { color: '#cac204', weight: 1 },
      { color: '#035b2a', weight: 1 },
      { color: '#fb7934', weight: 1 },
    ],
  },
  jujuba: {
    label: 'Jujuba',
    background: '#010101',
    colors: [
      { color: '#4986fd', weight: 3 },
      { color: '#f575fd', weight: 2 },
      { color: '#fefe87', weight: 2 },
      { color: '#fd5d36', weight: 2 },
      { color: '#7e73fd', weight: 2 },
      { color: '#fd728b', weight: 2 },
      { color: '#fed154', weight: 1 },
      { color: '#76fd94', weight: 1 },
      { color: '#fc9c58', weight: 1 },
      { color: '#0875fc', weight: 1 },
    ],
  },
  painel: {
    label: 'Painel LED',
    background: '#010101',
    colors: [
      { color: '#fbfbfb', weight: 3 },
      { color: '#1a3cf5', weight: 3 },
      { color: '#fb1e0c', weight: 2 },
      { color: '#fb5a1c', weight: 2 },
      { color: '#0b0b6e', weight: 1 },
      { color: '#8cd9db', weight: 1 },
      { color: '#edec9c', weight: 1 },
    ],
  },
  fosforo: {
    label: 'Fósforo',
    background: '#030102',
    colors: [
      { color: '#fdfde4', weight: 2 },
      { color: '#f8ed87', weight: 3 },
      { color: '#f0301c', weight: 2 },
      { color: '#fba7f2', weight: 2 },
      { color: '#1f8fec', weight: 3 },
      { color: '#9df5c4', weight: 1 },
    ],
  },
  vinho: {
    label: 'Vinho',
    background: '#31091a',
    colors: [
      { color: '#d95e41', weight: 3 },
      { color: '#eb78a8', weight: 2 },
      { color: '#d2db5b', weight: 2 },
      { color: '#5972f6', weight: 2 },
      { color: '#4e884a', weight: 1 },
    ],
  },
  oficina: {
    label: 'Oficina',
    background: '#fdf6d7',
    colors: [
      { color: '#fdd403', weight: 3 },
      { color: '#0379fc', weight: 2 },
      { color: '#fc24db', weight: 2 },
      { color: '#fc5c05', weight: 2 },
      { color: '#161517', weight: 2 },
      { color: '#fdbcd7', weight: 1 },
      { color: '#0b7a1c', weight: 1 },
      { color: '#fb143b', weight: 1 },
    ],
  },
  berinjela: {
    label: 'Berinjela',
    background: '#40303c',
    colors: [
      { color: '#ebdbc8', weight: 3 },
      { color: '#4b4cfa', weight: 3 },
      { color: '#e78913', weight: 2 },
      { color: '#eb6646', weight: 2 },
      { color: '#8665a7', weight: 1 },
    ],
  },
  nacar: {
    label: 'Nácar',
    background: '#050404',
    colors: [
      { color: '#fba679', weight: 2 },
      { color: '#2082ba', weight: 3 },
      { color: '#39a3ad', weight: 2 },
      { color: '#ccd960', weight: 2 },
      { color: '#de9ae9', weight: 2 },
      { color: '#e8e8e4', weight: 1 },
    ],
  },
  madrugada: {
    label: 'Madrugada',
    background: '#050707',
    colors: [
      { color: '#fcfcc8', weight: 3 },
      { color: '#60e5f4', weight: 2 },
      { color: '#1d4f9c', weight: 2 },
      { color: '#2f6b43', weight: 2 },
      { color: '#faf991', weight: 1 },
      { color: '#eaf9fa', weight: 1 },
    ],
  },
  silicio: {
    label: 'Silício',
    background: '#030102',
    colors: [
      { color: '#0797f8', weight: 3 },
      { color: '#fdfba7', weight: 2 },
      { color: '#fb95f5', weight: 2 },
      { color: '#f0301c', weight: 2 },
      { color: '#f5a02c', weight: 1 },
      { color: '#a79cf6', weight: 1 },
      { color: '#a6f5dc', weight: 1 },
    ],
  },
  relevo: {
    label: 'Relevo',
    background: '#332229',
    colors: [
      { color: '#f0241f', weight: 3 },
      { color: '#fb7a1c', weight: 2 },
      { color: '#fdd258', weight: 2 },
      { color: '#1ab786', weight: 2 },
      { color: '#7e1433', weight: 1 },
    ],
  },
  degelo: {
    label: 'Degelo',
    background: '#0c2233',
    colors: [
      { color: '#3dc97d', weight: 3 },
      { color: '#248c8a', weight: 2 },
      { color: '#f6ab7a', weight: 2 },
      { color: '#b6b6b5', weight: 2 },
      { color: '#27c838', weight: 1 },
      { color: '#f16e62', weight: 1 },
      { color: '#d9dad7', weight: 1 },
    ],
  },
  quadrante: {
    label: 'Quadrante',
    background: '#00449d',
    colors: [
      { color: '#fd5f21', weight: 3 },
      { color: '#ee7bc9', weight: 3 },
      { color: '#025ae3', weight: 2 },
      { color: '#fdd4e4', weight: 2 },
      { color: '#fefefe', weight: 1 },
    ],
  },
  pista: {
    label: 'Pista',
    background: '#080807',
    colors: [
      { color: '#d5f446', weight: 3 },
      { color: '#a97b38', weight: 2 },
      { color: '#0ba567', weight: 2 },
      { color: '#235db4', weight: 2 },
      { color: '#f36d45', weight: 2 },
      { color: '#7dc21c', weight: 1 },
      { color: '#0b4333', weight: 1 },
    ],
  },
  recorte: {
    label: 'Recorte',
    background: '#292424',
    colors: [
      { color: '#f56538', weight: 3 },
      { color: '#45823c', weight: 2 },
      { color: '#445ab0', weight: 2 },
      { color: '#f4b31a', weight: 2 },
      { color: '#a587c5', weight: 2 },
      { color: '#d8cfc0', weight: 2 },
      { color: '#a7583a', weight: 1 },
    ],
  },
};

export function pickWeighted(rng, entries) {
  const total = entries.reduce((sum, e) => sum + (e.weight ?? 1), 0);
  let r = rng() * total;
  for (const entry of entries) {
    r -= entry.weight ?? 1;
    if (r <= 0) return entry.color;
  }
  return entries[entries.length - 1].color;
}

// Trocar a cor de uma peça não pode mudar o desenho: o sorteio olha o peso e o
// contraste de cada cor. Cada entrada guarda em `was` a cor com que o desenho
// foi sorteado, e a cor nova só entra na hora de pintar.
export function recolor(entries, next, background) {
  if (entries.length !== next.length) return next.map((color) => ({ color, weight: 1 }));
  return entries.map((e, i) => {
    if (e.extra) return { color: next[i], weight: 1, extra: true };
    const d = e.was || { color: e.color, weight: e.weight ?? 1 };
    return { color: next[i], weight: 1, was: background && !d.on ? { ...d, on: background } : d, ...(e.more ? { more: e.more } : {}) };
  });
}
// Cor que sai: o que era dela passa pras que ficam (`more`). Cor que entra:
// pega uma parte das peças (`extra`). `at` guarda a ordem do sorteio.
const planned = (entries) => entries.some((e) => e.was || e.more || e.extra);
function plan(entries, background) {
  let at = 0;
  return entries.map((e) => {
    if (e.extra) return { ...e };
    const d = e.was || { color: e.color, weight: e.weight ?? 1 };
    return { ...e, was: { at: at++, ...d, ...(background && !d.on ? { on: background } : {}) } };
  });
}
/**
 * A pessoa somou ou tirou cores: escreve em `next` (no lugar) o que cada uma
 * carrega do desenho de antes, pra ele ficar como estava.
 */
export function keepDrawing(prev, next, background) {
  const stays = next.filter((e) => prev.includes(e));
  if (!prev.length || prev === next || (stays.length === next.length && next.length === prev.length)) return next;
  // paleta trocada inteira: casa pela ordem
  const pair = stays.length ? (i) => next.indexOf(prev[i]) : (i) => (i < next.length ? i : -1);
  const was = plan(prev, background);
  const loose = [];
  const taken = new Set();
  was.forEach((e, i) => {
    const to = pair(i);
    if (to < 0) return e.extra || loose.push(e.was, ...(e.more || []));
    taken.add(to);
    const { color, weight } = next[to];
    next[to] = { ...e, color, weight };
  });
  next.forEach((e, i) => taken.has(i) || (next[i] = { color: e.color, weight: e.weight ?? 1, extra: true }));
  for (const d of loose) {
    // vai pra quem tem menos, senão uma cor só tomava conta
    const e = next.reduce((a, b) => ((b.was ? 1 + (b.more?.length || 0) : 0) < (a.was ? 1 + (a.more?.length || 0) : 0) ? b : a));
    if (e.was) e.more = [...(e.more || []), d];
    else (e.was = d), delete e.extra;
  }
  return next;
}
/** Desenho novo: o sorteio volta a olhar as cores de agora. */
export const freshColors = (entries) => entries.map(({ was, more, extra, ...e }) => e);
/** As cores do sorteio e a tradução pras cores de agora. */
export function drawnColors(entries) {
  const plain = { drawn: entries, now: (c) => c };
  if (!planned(entries)) return plain;
  const all = entries.flatMap((e) => (e.extra ? [] : [e.was || e, ...(e.more || [])].map((d) => [d, e.color])));
  if (all.every(([d]) => Number.isFinite(d.at))) all.sort((a, b) => a[0].at - b[0].at);
  const drawn = all.map(([d]) => d);
  if (!drawn.length || new Set(drawn.map((d) => d.color)).size < drawn.length) return plain;
  const map = new Map(all.map(([d, color]) => [d.color, color]));
  const extra = entries.filter((e) => e.extra).map((e) => e.color);
  const owners = entries.length - extra.length;
  let n = 0;
  const now = (c) => {
    if (extra.length) {
      // passo áureo: a cor que entrou se espalha por igual, sem sorteio novo
      const r = (++n * 0.6180339887) % 1;
      const share = extra.length / (extra.length + owners);
      if (r < share) return extra[Math.min(extra.length - 1, Math.floor((r / share) * extra.length))];
    }
    return map.get(c) ?? c;
  };
  return { drawn, now };
}

/** A lista do sorteio, já com as cores de agora: pra quem escolhe só algumas por vez. */
export function drawList(entries) {
  const { drawn, now } = drawnColors(entries);
  return drawn === entries ? entries : drawn.map((was) => ({ color: now(was.color), weight: 1, was }));
}

export function clonePreset(preset) {
  return {
    label: preset.label,
    background: preset.background,
    colors: preset.colors.map((c) => ({ ...c })),
  };
}
