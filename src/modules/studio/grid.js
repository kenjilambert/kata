// A grade da folha: módulos com margem e espaço, onde tudo encaixa.
// Medidas em alturas da folha (altura = 1, largura = asp), y pra baixo.

export const newGrid = () => ({ on: false, cols: 6, rows: 8, square: true, m: 5, g: 2, lay: '', flip: false, asp: 0, sig: 0 });
export const GRID_RANGES = { cols: [1, 24, 1], rows: [1, 24, 1], m: [0, 30, 0.5], g: [0, 12, 0.5] };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * square: "cols" conta os módulos do lado menor e o outro lado acompanha, pra
 * eles ficarem quadrados em qualquer formato.
 */
export function gridOf(o, asp) {
  const short = Math.min(asp, 1);
  const long = Math.max(asp, 1);
  const M = (short * o.m) / 100;
  let G = (short * o.g) / 100;
  let [cols, rows] = [o.cols, o.rows];
  if (o.square) {
    const side = Math.max(short * 0.004, (short - 2 * M - (o.cols - 1) * G) / o.cols);
    const other = clamp(Math.round((long - 2 * M + G) / (side + G)), 1, 60);
    [cols, rows] = asp >= 1 ? [other, o.cols] : [o.cols, other];
  }
  // espaço grande com muito módulo: o espaço cede, o módulo não some
  for (const [n, L] of [[cols, asp], [rows, 1]]) if (n > 1) G = Math.min(G, ((L - 2 * M) * 0.6) / (n - 1));
  const cw = (asp - 2 * M - (cols - 1) * G) / cols;
  const ch = (1 - 2 * M - (rows - 1) * G) / rows;
  const x0 = (i) => M + i * (cw + G);
  const y0 = (j) => M + j * (ch + G);
  return {
    asp, cols, rows, M, G, cw, ch,
    /** O retângulo do módulo (i, j) até (k, l), incluídos. */
    span: (i, j, k = i, l = j) => ({ l: x0(Math.min(i, k)), t: y0(Math.min(j, l)), r: x0(Math.max(i, k)) + cw, b: y0(Math.max(j, l)) + ch }),
    /** O módulo mais perto de um ponto em fração da folha. */
    at: ([x, y]) => [clamp(Math.floor((x * asp - M + G / 2) / (cw + G)), 0, cols - 1), clamp(Math.floor((y - M + G / 2) / (ch + G)), 0, rows - 1)],
  };
}
/** As linhas onde uma beirada encaixa, em fração da folha: [começos, fins]. */
export function gridLines(g) {
  const list = (n, start, size, L) => [0, 1].map((e) => Array.from({ length: n }, (_, i) => (start + i * (size + g.G) + e * size) / L));
  return { asp: g.asp, x: list(g.cols, g.M, g.cw, g.asp), y: list(g.rows, g.M, g.ch, 1) };
}
/** Os módulos como caminho SVG, num quadro de lado side. */
export function gridPath(g, side) {
  let d = '';
  const f = (v) => (v * side).toFixed(2);
  for (let j = 0; j < g.rows; j++)
    for (let i = 0; i < g.cols; i++) {
      const c = g.span(i, j);
      d += `M${f(c.l / g.asp)} ${f(c.t)}H${f(c.r / g.asp)}V${f(c.b)}H${f(c.l / g.asp)}Z`;
    }
  return d;
}
/**
 * Depois de puxar uma alça: a beirada que andou gruda na linha mais perto.
 * f: a caixa já puxada. hx, hy: a alça. keep: não muda a proporção.
 */
export function snapPull(f, hx, hy, lines, { keep, mid, near = 0.014 }) {
  const none = { frame: f, gx: null, gy: null };
  if (!lines || Math.abs(f.rot % 180) > 0.01) return none;
  const { asp } = lines;
  const find = (h, c, half, sets, L) => {
    if (!h) return null;
    const edge = c + (h * half) / L;
    const list = [...sets[h < 0 ? 0 : 1], ...(lines.page === false ? [] : [h < 0 ? 0 : 1])];
    if (!list.length) return null;
    const best = list.reduce((a, b) => (Math.abs(b - edge) < Math.abs(a - edge) ? b : a));
    return Math.abs(best - edge) * L < near ? { to: best, add: (best - edge) * h * L } : null;
  };
  let x = find(hx, f.cx, f.w / 2, lines.x, asp);
  let y = find(hy, f.cy, f.h / 2, lines.y, 1);
  if (!x && !y) return none;
  const k = mid ? 2 : 1;
  let { w, h } = f;
  if (keep && hx && hy) {
    // uma linha só manda: as duas juntas mudariam a proporção
    if (x && y) Math.abs(x.add) <= Math.abs(y.add) ? (y = null) : (x = null);
    const s = x ? (w + x.add * k) / w : (h + y.add * k) / h;
    w *= s;
    h *= s;
  } else {
    if (x) w += x.add * k;
    if (y) h += y.add * k;
  }
  if (w < 0.01 || h < 0.01) return none;
  const move = mid ? [0, 0] : [(hx * (w - f.w)) / 2, (hy * (h - f.h)) / 2];
  return { frame: { ...f, w, h, cx: f.cx + move[0] / asp, cy: f.cy + move[1] }, gx: x ? x.to : null, gy: y ? y.to : null };
}

// o mesmo módulo dentro do shader. un: quanto as linhas se desencontram, s: sorteio.
// Devolve (coluna, linha, de lado 0 a 1, de cima 0 a 1); coluna -1 = fora dos módulos
export const CELL_GLSL = `
uniform vec4 uGr;
float edgeAt(float k,float n,float s,float un){ return k+(k>.5&&k<n-.5?un*.42*sin(k*12.9+s*4.7+TURN*uPh):0.); }
vec2 cell1(float q,float n,float g,float s,float un){ float i=clamp(floor(q),0.,n-1.); if(q<edgeAt(i,n,s,un)) i-=1.; else if(q>=edgeAt(i+1.,n,s,un)) i+=1.; if(i<0.||i>n-1.) return vec2(-1.); float a=edgeAt(i,n,s,un),b=edgeAt(i+1.,n,s,un)-g; float f=(q-a)/max(1e-4,b-a); return f<0.||f>1.?vec2(-1.):vec2(i,f); }
vec2 cellSize(){ return (vec2(uRes.x/uRes.y,1.)-2.*uGr.z-(uGr.xy-1.)*uGr.w)/uGr.xy; }
vec4 cellAt(vec2 uv,float s,float un){ vec2 z=cellSize(), st=z+uGr.w, q=(vec2(uv.x*uRes.x/uRes.y,1.-uv.y)-uGr.z)/st; vec2 a=cell1(q.x,uGr.x,uGr.w/st.x,s,un), b=cell1(q.y,uGr.y,uGr.w/st.y,s+3.,un); return a.x<0.||b.x<0.?vec4(-1.):vec4(a.x,b.x,a.y,b.y); }
`;
