// Sorteio com memória. Acaso puro repete: sai o mesmo três vezes seguidas e
// parece defeito. Aqui o que acabou de sair fica de fora, o que saiu há pouco
// volta devagar, e o parecido com o último também espera.
import { PRESETS } from './palette.js';

const KEY = 'kata-sorte';
let past = null; // nome do sorteio → o que saiu, do mais novo pro mais velho
function load() {
  if (past) return past;
  past = {};
  try {
    const got = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const k in got) if (Array.isArray(got[k])) past[k] = got[k].filter((v) => typeof v === 'string').slice(0, 80);
  } catch {}
  return past;
}

/**
 * Um item da lista. Repetido na lista vale mais chance, como sempre.
 * @param {string} name          que sorteio é este (cada um tem a própria memória)
 * @param {any[]} list
 * @param {object} [o]
 * @param {(item: any) => any} [o.like]  a família do item: parecidos têm a mesma
 * @param {() => number} [o.rnd]
 * @param {number} [o.span]      quantos sorteios até o item voltar à chance cheia
 */
export function fresh(name, list, { like = null, rnd = Math.random, span = 0 } = {}) {
  if (list.length < 2) return list[0];
  const seen = (load()[name] ||= []);
  const id = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
  const kinds = new Set(list.map(id)).size;
  const far = span || Math.min(60, Math.ceil(kinds * 0.75));
  const kin = like ? seen.slice(0, 3).map((s) => like(list.find((v) => id(v) === s) ?? s)) : [];
  const weight = (v) => {
    const age = seen.indexOf(id(v));
    // com duas ou três opções, a última ainda pode voltar: senão vira pingue-pongue
    let w = age < 0 || age >= far ? 1 : kinds < 4 ? 0.3 + 0.7 * (age / far) : (age / far) ** 2;
    const k = like ? kin.indexOf(like(v)) : -1;
    if (k >= 0) w *= [0.12, 0.4, 0.7][k];
    return w;
  };
  const all = list.map(weight);
  const sum = all.reduce((a, b) => a + b, 0);
  let at = rnd() * sum;
  let i = sum > 0 ? all.findIndex((w) => (at -= w) < 0) : Math.floor(rnd() * list.length);
  if (i < 0) i = all.findLastIndex((w) => w > 0);
  const out = list[i];
  remember(name, id(out));
  return out;
}

/** Anota que este saiu, pra quem escolhe por nota em vez de sorteio. */
export function remember(name, id) {
  const seen = (load()[name] ||= []);
  past[name] = [id, ...seen.filter((s) => s !== id)].slice(0, 80);
  try {
    localStorage.setItem(KEY, JSON.stringify(past));
  } catch {}
}

/** De 1 (acabou de sair) a 0 (faz tempo, ou nunca). */
export function stale(name, id, span = 8) {
  const age = (load()[name] || []).indexOf(id);
  return age < 0 || age >= span ? 0 : 1 - age / span;
}

/** A família de cor de um tema: fundo claro ou escuro e a cor que manda. */
export function themeKin(key) {
  const p = PRESETS[key];
  if (!p) return key;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const [r, g, b] = rgb(p.background);
  const [x, y, z] = rgb(p.colors[0].color);
  const [hi, lo] = [Math.max(x, y, z), Math.min(x, y, z)];
  const d = hi - lo;
  const hue = d < 0.12 ? 'cinza' : Math.floor((((hi === x ? (y - z) / d : hi === y ? 2 + (z - x) / d : 4 + (x - y) / d) + 6.5) % 6));
  return `${r * 0.3 + g * 0.55 + b * 0.15 > 0.5 ? 'claro' : 'escuro'} ${hue}`;
}

/** Um tema pro Sorte: a memória é uma só pra todas as abas. */
export const freshTheme = (themes, rnd = Math.random) => fresh('tema', Object.keys(themes || {}).filter((k) => k !== 'blank'), { like: themeKin, rnd });
