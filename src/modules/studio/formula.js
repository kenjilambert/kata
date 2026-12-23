// Fórmula própria: a pessoa escreve a conta, e aqui ela vira shader. Nada do
// que foi digitado entra no shader direto: só o que este leitor reconhece.
const VARS = { x: 'p.x', y: 'p.y', r: 'r', a: 'a', t: 't', l: 'l', n: 'n', A: 'A', B: 'B', pi: '3.14159265' };
const FN = {
  sin: 1, cos: 1, tan: 1, abs: 1, floor: 1, fract: 1, sign: 1, exp: 1, sqrt: 1, log: 1, atan: 2, mod: 2, min: 2, max: 2, pow: 2, step: 2, mix: 3, smoothstep: 3, noise: 2,
};
export const FORMULA_MAX = 120;
/** Devolve { glsl, timed } ou { error: posição }. */
export function readFormula(text) {
  const src = String(text ?? '').slice(0, FORMULA_MAX);
  const tok = [];
  const re = /\s*(?:(\d+\.?\d*|\.\d+)|([A-Za-z]+)|([-+*/^(),]))/y;
  let at = 0;
  while (src.slice(at).trim()) {
    re.lastIndex = at;
    const m = re.exec(src);
    if (!m) return { error: at };
    tok.push({ num: m[1], word: m[2], op: m[3], at: re.lastIndex - m[0].trimStart().length });
    at = re.lastIndex;
  }
  let i = 0;
  let depth = 0;
  let timed = false;
  const fail = () => {
    throw { at: tok[i]?.at ?? src.length };
  };
  const is = (op) => tok[i]?.op === op;
  const eat = (op) => (is(op) ? i++ : fail());
  function atom() {
    if (++depth > 40) fail();
    const k = tok[i];
    let out;
    if (!k) fail();
    if (k.num) (i++, (out = Math.min(1e6, +k.num).toFixed(5)));
    else if (is('(')) (i++, (out = `(${sum()})`), eat(')'));
    else if (is('-')) (i++, (out = `(-${power()})`));
    else if (k.word && Object.hasOwn(FN, k.word)) {
      i++;
      eat('(');
      const args = [sum()];
      while (is(',')) (i++, args.push(sum()));
      if (args.length !== FN[k.word]) fail();
      eat(')');
      out = `f_${k.word}(${args.join(',')})`;
    } else if (k.word && Object.hasOwn(VARS, k.word)) (i++, (timed ||= k.word === 't'), (out = VARS[k.word]));
    else fail();
    depth--;
    return out;
  }
  function power() {
    const a = atom();
    return is('^') ? (i++, `f_pow(${a},${power()})`) : a;
  }
  function product() {
    let a = power();
    while (is('*') || is('/')) a = tok[i++].op === '*' ? `(${a}*${power()})` : `f_div(${a},${power()})`;
    return a;
  }
  function sum() {
    let a = product();
    while (is('+') || is('-')) a = `(${a}${tok[i++].op}${product()})`;
    return a;
  }
  try {
    const glsl = sum();
    if (i < tok.length) fail();
    return { glsl, timed };
  } catch (e) {
    if (e?.at === undefined) throw e;
    return { error: e.at };
  }
}
export const FORMULA_DEFAULT = ['x + sin(y * 9 + t) * A * 0.2', 'y + sin(x * 9 + t) * B * 0.2', '1'];
export const FORMULA_IDEAS = [
  [['Ondas', 'Waves'], FORMULA_DEFAULT],
  [['Espiral', 'Spiral'], ['cos(a + r * A * 6) * r', 'sin(a + r * A * 6) * r', '1 - r * abs(B) * 0.5']],
  [['Pulso', 'Pulse'], ['x * (1 + sin(r * 24 - t) * A * 0.4)', 'y * (1 + sin(r * 24 - t) * A * 0.4)', '1 + sin(r * 24 - t) * B * 0.6']],
  [['Degraus', 'Steps'], ['x + floor(y * 12) / 12 * A', 'y + floor(x * 12) / 12 * B', '1']],
  [['Pela luz', 'By light'], ['x + (l - 0.5) * A', 'y + (l - 0.5) * B', '1']],
  [['Manchas', 'Patches'], ['x + (noise(x * 6, y * 6) - 0.5) * A', 'y + (noise(y * 6, x * 6) - 0.5) * B', '1']],
];
export const cleanFormula = (tx) => FORMULA_DEFAULT.map((d, i) => (typeof tx?.[i] === 'string' && readFormula(tx[i]).glsl ? tx[i].slice(0, FORMULA_MAX) : d));
export const formulaTimed = (tx) => (tx || FORMULA_DEFAULT).some((s) => readFormula(s).timed);
export function formulaGlsl(tx) {
  const [x, y, light] = (tx || FORMULA_DEFAULT).map((s, i) => readFormula(s).glsl || readFormula(FORMULA_DEFAULT[i]).glsl);
  return `
#define f_sin sin
#define f_cos cos
#define f_tan(v) clamp(tan(v),-50.,50.)
#define f_abs abs
#define f_floor floor
#define f_fract fract
#define f_sign sign
#define f_exp(v) exp(min(v,20.))
#define f_sqrt(v) sqrt(abs(v))
#define f_log(v) log(abs(v)+1e-5)
#define f_atan(v,w) atan(v,(w)+1e-6)
#define f_min min
#define f_max max
#define f_pow(v,w) pow(abs(v)+1e-6,w)
#define f_step(v,w) step(v,w)
#define f_mix(v,w,z) mix(v,w,z)
#define f_noise(v,w) noise(vec2(v,w))
float f_div(float v,float w){ return v/(abs(w)<1e-4?1e-4:w); }
float f_mod(float v,float w){ return mod(v,abs(w)<1e-4?1e-4:w); }
float f_smoothstep(float v,float w,float z){ float k=clamp(f_div(z-v,w-v),0.,1.); return k*k*(3.-2.*k); }
vec4 fx(vec2 uv){ vec2 p=Q(uv)*2.; float r=length(p),a=atan(p.y,p.x+1e-6),t=uPh,l=lum(SL(uv,2.).rgb),n=noise(p*4.),A=uP[0]*.01,B=uP[1]*.01;
  vec2 o=clamp(vec2(${x},${y}),-60.,60.); float k=clamp(${light},0.,8.); return vec4(S(iQ(o*.5)).rgb*k,1.); }`;
}
