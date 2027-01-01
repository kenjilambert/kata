// A lista de instrumentos e o painel de voo de fábrica: só dados, sem depender de ninguém.
/** id, nome, proporção, e se lê um número só ou uma fileira. */
export const DIALS = {
  dial: ['Relógio de ponteiro', 'Dial', 1, 1], clock: ['Ponteiros', 'Hands', 1, 3], ring: ['Anel', 'Ring', 1, 1], knobs: ['Botões', 'Knobs', 4, 9],
  screen: ['Tela com rumo', 'Heading screen', 1, 9], plot: ['Mira', 'Target', 1, 9], globe: ['Globo de linhas', 'Wire globe', 1, 9], sweep: ['Radar', 'Radar', 1, 9],
  horizon: ['Horizonte', 'Horizon', 1.3, 2], arch: ['Arco de rumo', 'Heading arc', 1.1, 9], scheme: ['Esquema', 'Scheme', 1, 9], tank: ['Tanques', 'Tanks', 1.7, 9],
  keys: ['Teclado', 'Keypad', 1.3, 9], list: ['Lista', 'List', 0.9, 9], ruler: ['Régua', 'Ruler', 0.35, 1], ticks: ['Marcas', 'Marks', 5, 9], alert: ['Alerta', 'Alert', 1.1, 1],
  lamps: ['Luzes', 'Lamps', 3, 9], levels: ['Níveis', 'Levels', 1.6, 9], line: ['Traço', 'Trace', 2.2, 9], spectrum: ['Espectro', 'Spectrum', 2.6, 9], meter: ['Barra em blocos', 'Block bar', 5, 1],
  number: ['Número', 'Number', 2, 1], dots: ['Pontos acesos', 'Lit dots', 1.4, 9], orbit: ['Órbitas', 'Orbits', 1, 9], tray: ['Moldura com controle', 'Frame with slider', 0.8, 1],
};
export const DIAL_IDS = Object.keys(DIALS);
/** Uma peça do painel. x e y contam do centro, tudo na medida do painel. */
export const part = (k, x, y, w, h, c = 0, r = 0, more) => ({ k, x, y, w, h, c, r, v: 0, down: false, full: false, back: false, clean: false, t: 1, l: 1, text: true, ...more });
export const PART_RULES = { x: [-1.5, 1.5], y: [-1.5, 1.5], w: [0.01, 2.5], h: [0.01, 2.5], c: [0, 23, 1], r: [0, 5000, 1], v: [0, 59, 1], t: [0, 4], l: [0.1, 8], down: true, full: true, text: true, back: true, clean: true };
export const MOST_PARTS = 80;
export function tidyParts(list, isChart) {
  return (Array.isArray(list) ? list : []).filter((p) => p && typeof p === 'object' && (DIALS[p.k] || (typeof p.k === 'string' && p.k.startsWith('c:') && isChart(p.k.slice(2))))).slice(0, MOST_PARTS).map((p) => {
    const out = part(p.k, 0, 0, 0.3, 0.3);
    for (const [k, rule] of Object.entries(PART_RULES)) {
      if (rule === true) out[k] = typeof p[k] === 'boolean' ? p[k] : out[k];
      else if (Number.isFinite(p[k])) out[k] = Math.min(rule[1], Math.max(rule[0], rule[2] ? Math.round(p[k]) : p[k]));
    }
    return out;
  });
}

/** O painel de voo de fábrica: é só um arranjo dessas peças, e a pessoa mexe em todas. */
const seat = (list) => list.map(([k, x, y, w, h, c, more], i) => part(k, x, y, w, h, c, i, more));
export const DECK = seat([
  ['arch', 0.005, -0.41, 0.21, 0.18, 0], ['lamps', -0.152, -0.31, 0.02, 0.05, 1, { text: false }],
  ['alert', -0.216, -0.25, 0.036, 0.036, 0], ['alert', 0.216, -0.25, 0.036, 0.036, 0], ['list', -0.14, -0.24, 0.06, 0.07, 2], ['list', 0.15, -0.24, 0.06, 0.07, 2], ['lamps', 0.075, -0.25, 0.045, 0.03, 1],
  ['knobs', -0.228, -0.207, 0.06, 0.04, 2], ['knobs', 0.236, -0.207, 0.06, 0.04, 2], ['keys', 0.016, -0.152, 0.163, 0.125, 0, { down: true }],
  ['knobs', -0.09, -0.202, 0.03, 0.036, 2], ['knobs', -0.09, -0.168, 0.03, 0.036, 2], ['knobs', -0.09, -0.134, 0.03, 0.036, 2], ['knobs', -0.09, -0.1, 0.03, 0.036, 2],
  ['knobs', 0.003, -0.073, 0.21, 0.036, 2, { full: true }], ['knobs', 0, -0.036, 0.18, 0.05, 2], ['knobs', 0.004, 0.002, 0.11, 0.036, 2],
  ['scheme', -0.233, -0.08, 0.19, 0.19, 0], ['plot', 0.233, -0.08, 0.19, 0.19, 0],
  ['knobs', -0.332, 0.022, 0.03, 0.036, 2], ['knobs', -0.128, 0.022, 0.03, 0.036, 2], ['knobs', 0.13, 0.022, 0.03, 0.036, 0], ['knobs', 0.336, 0.022, 0.03, 0.036, 0],
  ['list', -0.378, -0.115, 0.05, 0.03, 2], ['alert', -0.383, -0.076, 0.05, 0.034, 3], ['list', -0.38, -0.045, 0.05, 0.03, 0, { full: true }], ['knobs', -0.38, -0.01, 0.03, 0.04, 2], ['alert', -0.38, 0.03, 0.05, 0.014, 3, { text: false }], ['alert', -0.38, 0.052, 0.036, 0.036, 3], ['list', -0.38, 0.115, 0.05, 0.06, 2], ['ticks', -0.38, 0.17, 0.04, 0.03, 2], ['list', -0.38, 0.225, 0.05, 0.07, 2],
  ['knobs', 0.366, -0.103, 0.03, 0.05, 2], ['ruler', 0.38, -0.056, 0.045, 0.022, 2], ['alert', 0.38, 0.012, 0.05, 0.076, 3],
  ['knobs', -0.334, 0.085, 0.03, 0.036, 2], ['knobs', -0.334, 0.124, 0.03, 0.036, 2], ['knobs', -0.334, 0.163, 0.03, 0.036, 2], ['tank', -0.23, 0.122, 0.17, 0.115, 0],
  ['screen', 0, 0.148, 0.18, 0.18, 1, { full: true, down: true }], ['horizon', 0.2, 0.106, 0.1, 0.085, 1], ['sweep', 0.338, 0.114, 0.115, 0.115, 0],
  ['dial', 0.18, 0.223, 0.078, 0.078, 2], ['dial', 0.268, 0.223, 0.078, 0.078, 2], ['dial', 0.358, 0.223, 0.078, 0.078, 2], ['knobs', -0.234, 0.233, 0.22, 0.042, 2],
  ['alert', -0.076, 0.298, 0.063, 0.04, 3], ['knobs', 0.034, 0.3, 0.14, 0.045, 2], ['tray', -0.042, 0.408, 0.13, 0.16, 2], ['clock', 0.075, 0.366, 0.075, 0.075, 2], ['clock', 0.075, 0.452, 0.075, 0.075, 2],
]);

