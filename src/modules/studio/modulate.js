// Modular: um controle de efeito que se mexe sozinho ou muda pela imagem.
// Guardado em fx.q = { [chave do controle]: [jeito, quanto, ritmo] }.
// O jeito dá um número de 0 a 1; ele soma "quanto" à faixa do controle.

export const MOD_WAYS = [
  // no tempo (fecham a volta)
  { id: 'wave', n: ['Sine', 'Sine'], g: 'time' },
  { id: 'climb', n: ['Sawtooth', 'Sawtooth'], g: 'time' },
  { id: 'jump', n: ['Random', 'Random'], g: 'time' },
  { id: 'drift', n: ['Noise', 'Noise'], g: 'time' },
  // de fora
  { id: 'low', n: ['Grave do som', 'Sound: bass'], g: 'sound' },
  { id: 'high', n: ['Agudo do som', 'Sound: treble'], g: 'sound' },
  { id: 'mx', n: ['Mouse X', 'Mouse X'], g: 'mouse' },
  { id: 'my', n: ['Mouse Y', 'Mouse Y'], g: 'mouse' },
  // pela imagem: cada ponto com o seu valor
  { id: 'light', n: ['Mais nas luzes', 'More in highlights'], g: 'image' },
  { id: 'dark', n: ['Mais nas sombras', 'More in shadows'], g: 'image' },
  { id: 'right', n: ['Mais à direita', 'More to the right'], g: 'image' },
  { id: 'down', n: ['Mais embaixo', 'More at the bottom'], g: 'image' },
  { id: 'middle', n: ['Mais no centro', 'More in the center'], g: 'image' },
  { id: 'cloud', n: ['Em manchas', 'In patches'], g: 'image' },
  { id: 'area', n: ['Na seleção', 'In the selection'], g: 'image' },
  // peça de antes dos mapas por controle: só pra ler, não aparece na lista
  { id: 'map', n: ['Pelo mapa ligado', 'By the linked map'], g: 'image', old: true },
];
const FIELD = MOD_WAYS.findIndex((w) => w.g === 'image');
const CHANNEL = 7; // no shader, depois dos jeitos de imagem vêm os quatro mapas
export const wayOf = (q) => MOD_WAYS[q?.[0]];
import { valueAt } from './timeline.js';
export const canMod = (p) => p.t === 'r' || p.t === 'n';
export const isTimed = (f) => f.on && Object.values(f.q || {}).some((q) => wayOf(q)?.g === 'time');
const roll = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** De 0 a 1, o quanto o jeito empurra agora. ph: fase da volta (0 a 2π). */
export function pushNow([way, , speed = 1], ph, beat, mouse) {
  const s = Math.max(1, Math.round(speed));
  const id = MOD_WAYS[way]?.id;
  if (id === 'wave') return 0.5 - 0.5 * Math.cos(ph * s);
  if (id === 'climb') return ((ph / (Math.PI * 2)) * s) % 1;
  if (id === 'jump') return roll(Math.floor((ph / (Math.PI * 2)) * s * 4) % (s * 4));
  if (id === 'drift') return 0.5 + 0.28 * Math.sin(ph * s + 1.3) + 0.22 * Math.sin(ph * s * 2 + 4.1);
  if (id === 'low') return beat?.low || 0;
  if (id === 'high') return beat?.high || 0;
  if (id === 'mx') return mouse?.[0] ?? 0.5;
  if (id === 'my') return mouse?.[1] ?? 0.5;
  return 0;
}
/** Quantos lugares o efeito pede no shader. */
export const slots = (params) => Math.max(16, params.length);
const spanOf = (p) => (Number.isFinite(p.hi) && p.hi > p.lo ? p.hi - p.lo : p.max - p.min);
/** maps: { controle: canal }, os fios dos Nós: branco vale o controle inteiro,
 *  preto vale zero. Devolve os valores de agora, e o que ainda falta fazer ponto a ponto (field). */
export function modulated(fx, params, ph, beat, mouse, loop = true, maps = null) {
  const v = [...fx.v];
  const off = (p) => !!fx.z && Object.hasOwn(fx.z, p.k); // desligado: nada mexe nele
  params.forEach((p, i) => {
    const keys = fx.a?.[p.k];
    if (!keys?.length || !canMod(p) || off(p)) return;
    const x = Math.min(p.max, Math.max(p.min, valueAt(keys, ph / (Math.PI * 2), loop)));
    v[i] = p.t === 'n' ? Math.round(x) : x;
  });
  let field = null;
  let soft = false; // algum lê a imagem reduzida
  params.forEach((p, i) => {
    if (!canMod(p) || off(p)) return;
    const q = fx.q?.[p.k];
    const linked = maps && Object.hasOwn(maps, p.k);
    const put = (add, from) => {
      field ||= Float32Array.from({ length: slots(params) * 4 }, (_, j) => [0, 0, -1e6, 1e6][j % 4]);
      field.set([add, from, p.min, p.max], i * 4);
    };
    if (q && wayOf(q) && !wayOf(q).old) {
      const add = (q[1] / 100) * spanOf(p);
      // com fio, o fio manda no lugar; o que se mexe no tempo continua valendo
      if (q[0] >= FIELD) return linked ? wired() : ((soft = true), put(add, q[0] - FIELD));

      const x = Math.min(p.max, Math.max(p.min, v[i] + add * pushNow(q, ph, beat, mouse)));
      v[i] = p.t === 'n' ? Math.round(x) : x;
    }
    if (linked) wired();
    function wired() {
      put(v[i], CHANNEL + maps[p.k]);
      v[i] = 0;
    }
  });
  return { v, field, soft };
}
export function cleanMods(q, params) {
  const out = {};
  for (const p of params) {
    const m = q && typeof q === 'object' && Object.hasOwn(q, p.k) ? q[p.k] : null;
    if (!Array.isArray(m) || !canMod(p) || !MOD_WAYS[m[0]] || MOD_WAYS[m[0]].old) continue;
    const n = (x, a, b, d) => (Number.isFinite(x) ? Math.min(b, Math.max(a, Math.round(x))) : d);
    out[p.k] = [m[0], n(m[1], -200, 200, 60), n(m[2], 1, 12, 1)];
  }
  return out;
}

// uMd: quanto, jeito, mínimo, máximo
export const FIELD_HEAD = `
float gP[16]; uniform vec4 uMd[16]; uniform sampler2D uMaps;`;
export const FIELD_MAIN = `
  { float l=lum(SL(vUv,2.).rgb); float F[11]; vec4 mp=textureLod(uMaps,vUv,0.); F[7]=mp.x; F[8]=mp.y; F[9]=mp.z; F[10]=mp.w; F[0]=l; F[1]=1.-l; F[2]=vUv.x; F[3]=1.-vUv.y; F[4]=clamp(1.-length((vUv-uC)*uRes)/(.55*max(uRes.x,uRes.y)),0.,1.);
    F[5]=smoothstep(.25,.75,noise(vUv*uRes/(uU*140.)+vec2(cos(uPh),sin(uPh))*.6*step(1e-4,uMv))); F[6]=textureLod(uPaint,vUv,0.).r;
    for(int i=0;i<16;i++) gP[i]=clamp(uP[i]+uMd[i].x*F[int(uMd[i].y+.5)],uMd[i].z,uMd[i].w); }`;
