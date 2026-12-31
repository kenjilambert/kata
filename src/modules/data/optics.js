// Vidro, véu, acrílico, película e interferência: a tabela vira textura na
// placa de vídeo, e cada ponto da tela faz a conta da luz que passa por ela.
import { MORE, STRAND_V, STRAND_F } from './optics-more.js';
import { BASE, WILD } from './optics-wild.js';
import { WILD2, pieceOf } from './optics-wild2.js';
const VERT = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D D; uniform ivec2 N; uniform vec2 R; uniform float T, day; uniform vec3 P[8]; uniform int np; uniform vec3 B; uniform float q[16];
in vec2 v; out vec4 o;
const float TAU = 6.2831853;
vec4 at(int x, int y){ return texelFetch(D, ivec2(clamp(x, 0, N.x - 1), clamp(y, 0, N.y - 1)), 0); }
vec3 rgb(vec3 c){ vec3 k = vec3(c.x + .3963377774 * c.y + .2158037573 * c.z, c.x - .1055613458 * c.y - .0638541728 * c.z, c.x - .0894841775 * c.y - 1.291485548 * c.z); k = k * k * k;
  return max(vec3(0.), vec3(4.0767416621 * k.x - 3.3077115913 * k.y + .2309699292 * k.z, -1.2684380046 * k.x + 2.6097574011 * k.y - .3413193965 * k.z, -.0041960863 * k.x - .7034186147 * k.y + 1.707614701 * k.z)); }
// as cores do tema em ordem, misturadas em OKLab
vec3 ramp(float t){ float x = clamp(t, 0., 1.) * float(np - 1); int i = int(min(floor(x), float(max(np - 2, 0)))); return rgb(mix(P[i], P[min(i + 1, np - 1)], smoothstep(0., 1., x - float(i)))); }
// a curva passa por todos os pontos
vec2 curve(float x, int r){ x -= .5; int i = int(floor(x)); float t = x - float(i); vec2 a = at(i - 1, r).xy, b = at(i, r).xy, c = at(i + 1, r).xy, d = at(i + 2, r).xy;
  return clamp(b + .5 * t * (c - a + t * (2. * a - 5. * b + 4. * c - d + t * (3. * (b - c) + d - a))), 0., 1.); }
vec4 w3(float t){ float s = 1. - t; return vec4(s * s * s, 3. * t * t * t - 6. * t * t + 4., 3. * s * s * s - 6. * s * s + 4., t * t * t) / 6.; }
vec2 soft(vec2 p){ p -= .5; ivec2 i = ivec2(floor(p)); vec2 f = p - vec2(i); vec4 a = w3(f.x), b = w3(f.y); vec2 s = vec2(0.);
  for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) s += at(i.x + x - 1, i.y + y - 1).xy * a[x] * b[y]; return s; }
float sq(float x){ return x * x; }
float hash(vec2 p){ vec3 k = fract(vec3(p.xyx) * .1031); k += dot(k, k.yzx + 33.33); return fract((k.x + k.y) * k.z); }
void put(vec3 c){ c = mix(12.92 * c, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c)); o = vec4(c + (hash(gl_FragCoord.xy) - .5) / 160., 1.); }
`;
const CODE = {
  // véus: uma cortina de luz por linha da tabela, cada uma caindo da própria curva
  veils: `void main(){ vec3 col = day > .5 ? vec3(0.) : vec3(0.), keep = vec3(1.); int n = N.y;
    for (int i = 0; i < 64; i++) { if (i >= n) break; float z = n > 1 ? float(i) / float(n - 1) : .5; float dir = i % 2 == 0 ? 1. : -1.;
      vec2 c = curve(v.x * float(N.x - 1) + .5 , i);
      float y0 = q[8] + (1. - z) * q[0] + c.x * q[1] + .010 * q[9] * sin(TAU * (v.x * 1.3 + z * 2.3 + T * dir));
      float d = v.y - y0; float b = .0011 + q[4] * .045 * pow(abs(sin(3.1416 * (v.x * 1.1 + z * 2.7 + .15 * sin(TAU * (T + z))))), 3.);
      float s = .5 + .5 * sin(TAU * (v.x * q[5] + c.x * 2.6 + z * 5.7 + d * 2.2 + T * dir));
      float body = exp(min(d, 0.) * q[3]) * smoothstep(b, -b, d) * mix(1., .12 + .88 * s * s * s, .82);
      float rim = exp(-abs(d) / (b * .8 + .0011)) * min(1., .0032 / b + .12);
      vec3 k = ramp(clamp(mix(z, c.y, q[7]) + .16 * (s - .5) + d * .5, 0., 1.));
      if (day > .5) { keep *= mix(vec3(1.), mix(k, vec3(1.), .08), clamp(body * q[2] * .9, 0., 1.)); keep = mix(keep, keep * k, clamp(rim * .9 * q[6], 0., 1.)); }
      else col += k * (body * q[2] * .62 + rim * q[6] * .9) * (n > 16 ? 14. / float(n) : 1.); }
    put(day > .5 ? B * keep : B + (1. - exp(-col * 1.35)) * (1. - B)); }`,
  // vidro canelado: cada canela é uma lente em pé e mostra um pedaço torto do que está atrás
  glass: `vec3 scene(float x, float y, float s){ float rows = float(N.y); float r = clamp(floor((1. - y) * rows), 0., rows - 1.); float f = 1. - fract((1. - y) * rows); if (y <= 0.) f = 0.;
      vec2 c = curve(clamp(x, 0., 1.) * float(N.x - 1) + .5, int(r)); float h = .03 + c.x * .93; h += .012 * q[9] * sin(TAU * (x * 2. + T + r * .31));
      float a = smoothstep(h + s, h - s, f); vec3 k = ramp(c.y * (.25 + .75 * f / max(h, .05)));
      vec3 low = ramp(max(0., c.y - .45)); vec3 lit = mix(low * .35 + k * .1, k, pow(clamp(f / max(h, .05), 0., 1.), 1.4));
      float halo = exp(-max(f - h, 0.) * 7.) * .34 * q[6];
      return day > .5 ? mix(mix(B, B * k, halo), mix(B * mix(vec3(1.), k, .55), k, clamp(f / max(h, .05), 0., 1.)), a) : mix(B * .75 + k * halo, lit, a); }
    void main(){ float u = v.x * q[0]; float k = floor(u), f = fract(u) * 2. - 1.; float jit = (hash(gl_FragCoord.xy + 7.) - .5) * q[4] * .0032; vec3 c; float s = .006 + q[4] * .05;
      for (int i = 0; i < 3; i++) { float b = q[1] * (1. + float(i - 1) * .16 * q[5]); vec3 g = scene((k + .5 - f * b * 2.3) / q[0] + jit, v.y + jit + (1. - f * f) * .006 * b, s); if (i == 0) c.r = g.r; else if (i == 1) c.g = g.g; else c.b = g.b; }
      float w = fwidth(u) * 2.; float dome = sqrt(max(0., 1. - f * f));
      c *= mix(1., mix(.5, 1.12, dome), q[2] * (day > .5 ? .35 : 1.)); vec3 top = ramp(1.);
      c += (day > .5 ? vec3(1.) : top) * exp(-sq((f + .52) / .1)) * .13 * q[2] + top * exp(-sq((f - .8) / .05)) * .08 * q[2];
      c *= 1. - .55 * q[2] * (day > .5 ? .4 : 1.) * smoothstep(1. - max(.07, w), 1., abs(f)); put(c); }`,
  // gotas: cada uma é uma lente do tamanho do valor, e gruda na vizinha
  drops: `float line(float x){ float w = fwidth(x) * .75; return smoothstep(.25 - w, .25 + w, abs(fract(x) - .5)); }
    vec3 wall(vec2 p){ float r = p.y * q[0]; float x = p.x * q[0] + T * 2. ; float y = r + .35 * sin(p.x * 5. + TAU * T) * q[9];
      vec3 a = ramp(.2), b = ramp(.62); float m = line(q[3] < .5 ? y : q[3] < 1.5 ? x + y : length(p) * q[0] - T * 2.);
      return mix(B, mix(b, a, smoothstep(-.5, .5, p.y + .25 * sin(p.x * 3. + TAU * T))), m * (day > .5 ? .8 : .62)); }
    void main(){ float as = R.x / R.y; vec2 p = (v - .5) * vec2(as, 1.); float F = 0., W = 0.; vec2 G = vec2(0.); vec3 tint = vec3(0.); float S = 0.;
      for (int i = 0; i < 64; i++) { if (i >= N.x) break; vec4 c = at(i, 0); vec2 d = p - c.xy; float r2 = c.z * c.z; float e = r2 / (dot(d, d) + r2 * .02); float k = pow(e, q[7]); F += k; G += d / max(length(d), 1e-4) * k / max(c.z, .001) * c.z; vec3 g = ramp(c.w); tint += g * k * k; W += k * k;
        vec2 h = p - c.xy - vec2(.25, -.45) * c.z; S += pow(r2 / (dot(h, h) + r2 * .05), q[7] * .8); }
      tint /= max(W, 1e-5); float t = min(1. / max(F, 1e-4), 40.); float aa = clamp(fwidth(t), .0005, .5); float in_ = smoothstep(1. + aa, 1. - aa, t);
      vec3 back = wall(p); back *= 1. - .5 * (1. - in_) * smoothstep(.55, 1.5, S) * (day > .5 ? .35 : 1.);
      vec2 dir = G / max(length(G), 1e-4); float s = sqrt(clamp(t, 0., 1.)); float lens = pow(s, 2.2); vec3 c;
      for (int i = 0; i < 3; i++) { float b = q[1] * (1. + float(i - 1) * .13 * q[5]); vec3 g = wall(p - dir * lens * b * .34 + dir * pow(s, 14.) * .3 * b); if (i == 0) c.r = g.r; else if (i == 1) c.g = g.g; else c.b = g.b; }
      vec3 n = normalize(vec3(dir * s, sqrt(max(0., 1. - s * s)) + .02)); float deep = 1. - s * s;
      c = day > .5 ? c * mix(vec3(1.), tint, q[2] * (.35 + .5 * lens)) : c * mix(1., .55, q[2] * .5) + tint * q[2] * (.10 + .42 * pow(s, 3.) + .16 * deep * smoothstep(-.6, .9, -n.y));
      float calm = (1. - smoothstep(.34, .78, s)) * q[8]; c = mix(c, day > .5 ? mix(tint, vec3(1.), .72) : tint * .10 + B * .5, calm * .82);
      float rim = pow(s, 16.); c += mix(tint, vec3(1.), .45) * rim * .55 * q[6] * (.35 + .65 * smoothstep(-.4, .9, n.y));
      vec3 L = normalize(vec3(-.45, .62, .64)); c += pow(max(dot(n, L), 0.), 90.) * .95 * q[6]; c += tint * pow(max(dot(n, normalize(vec3(.6, -.7, .4))), 0.), 14.) * .5 * q[6];
      put(mix(back, c, in_)); }`,
  // acrílico: a luz atravessa os blocos e ganha a cor de cada um
  crystal: `void main(){ float a = q[0], e = q[1]; vec3 dir = -vec3(cos(e) * sin(a), cos(e) * cos(a), sin(e)); vec3 rt = vec3(cos(a), -sin(a), 0.); vec3 up = cross(rt, dir); up = up.z < 0. ? -up : up;
      vec2 s = (v - .5) * vec2(R.x / R.y, 1.) * q[2] + vec2(q[3], q[4]); vec3 ro = rt * s.x + up * s.y - dir * 200.; float gx = float(N.x), gy = float(N.y); vec3 col = vec3(0.), Tr = vec3(1.);
      // entra na caixa toda
      vec3 inv = 1. / (dir + vec3(1e-6)); vec3 lo = vec3(-gx * .5, -gy * .5, 0.), hi = vec3(gx * .5, gy * .5, q[5] + .001); vec3 t0 = (lo - ro) * inv, t1 = (hi - ro) * inv; vec3 mn = min(t0, t1), mx = max(t0, t1); float A = max(max(mn.x, mn.y), mn.z), Z = min(min(mx.x, mx.y), mx.z);
      float px = q[2] / R.y;
      if (A < Z) { vec3 p = ro + dir * (A + 1e-3); ivec2 c = ivec2(clamp(floor(p.xy - lo.xy), vec2(0.), vec2(gx - 1., gy - 1.))); ivec2 st = ivec2(dir.x > 0. ? 1 : -1, dir.y > 0. ? 1 : -1);
        vec2 dt = abs(inv.xy); vec2 nx = vec2((lo.x + float(c.x + (st.x > 0 ? 1 : 0)) - ro.x) * inv.x, (lo.y + float(c.y + (st.y > 0 ? 1 : 0)) - ro.y) * inv.y);
        for (int i = 0; i < 140; i++) { if (i > N.x + N.y + 2 || c.x < 0 || c.y < 0 || c.x >= N.x || c.y >= N.y) break;
          vec4 d = at(c.x, c.y); if (d.z > .5) { float h = max(.03, d.x * q[5] * (1. + .1 * q[9] * sin(TAU * (T + d.w)))); vec3 l = vec3(lo.xy + vec2(c) + q[6] * .5, 0.), g = vec3(lo.xy + vec2(c) + 1. - q[6] * .5, h);
            vec3 b0 = (l - ro) * inv, b1 = (g - ro) * inv; vec3 m0 = min(b0, b1), m1 = max(b0, b1); float I = max(max(m0.x, m0.y), m0.z), O = min(min(m1.x, m1.y), m1.z);
            if (I < O) { vec3 k = ramp(d.y); vec3 e0 = ro + dir * I, e1 = ro + dir * O; float len = O - I; float z = clamp((e0.z + e1.z) * .5 / h, 0., 1.);
              float den = 1. - exp(-len * q[7] * mix(.10, 1.5, z * z)); vec3 f0 = min(e0 - l, g - e0), f1 = min(e1 - l, g - e1);
              float m = min(min(max(f0.x, f0.y), max(f0.y, f0.z)), max(f0.x, f0.z)), n = min(min(max(f1.x, f1.y), max(f1.y, f1.z)), max(f1.x, f1.z)); float w = max(px * 1.1, .018);
              float ed = smoothstep(w + px, w * .4, m) * mix(.25, 1., z) , eb = smoothstep(w + px, w * .4, n) * .4 * mix(.25, 1., z); float lid = step(abs(I - m0.z), 1e-4) * step(.02, h);
              vec3 fin = mix(k, vec3(1.), .5);
              if (day > .5) { Tr *= mix(vec3(1.), k, clamp(den, 0., 1.)); Tr *= mix(vec3(1.), k * .8, clamp(ed + eb, 0., 1.) * .6 * q[8]); col += Tr * lid * .06; }
              else { col += Tr * (k * den * (.95 + .3 * lid) + fin * (ed * .75 + lid * .07) * q[8] + k * eb * q[8]); Tr *= 1. - den * q[10]; } } }
          if (nx.x < nx.y) { nx.x += dt.x; c.x += st.x; } else { nx.y += dt.y; c.y += st.y; } } }
      // chão: a luz colorida que passou
      vec3 floor_ = B; float tz = -ro.z * inv.z; vec2 g = (ro + dir * tz).xy - lo.xy; vec2 out_ = max(-g, g - vec2(gx, gy)); float far = max(out_.x, out_.y);
      vec2 sp = soft(g + vec2(.5, .8) * q[5] * .10); vec3 k = ramp(sp.y); float fade = exp(-max(far, 0.) * 1.1) * sp.x * q[8];
      floor_ = day > .5 ? B * mix(vec3(1.), k, clamp(fade * .45, 0., 1.)) : B + k * fade * .22;
      put(day > .5 ? floor_ * Tr + col : floor_ * Tr + 1. - exp(-col * 1.15)); }`,
  // película: o relevo dos dados faz a cor escorrer como óleo na água
  film: `void main(){ vec2 g = vec2(N); vec2 p = vec2(v.x, 1. - v.y); vec2 w = p + .012 * q[9] * vec2(sin(TAU * (p.y * 1.7 + T)), cos(TAU * (p.x * 1.3 + T)));
      vec2 c = w * g; vec2 e = g * .004; float h = soft(c).x; vec2 n = vec2(soft(c + vec2(e.x, 0.)).x - h, soft(c + vec2(0., e.y)).x - h) / .004;
      vec3 N3 = normalize(vec3(-n * q[1] * .16, 1.)); float ph = h * q[0] + dot(N3.xy, vec2(.55, -.8)) * q[2]; vec3 k;
      for (int i = 0; i < 3; i++) { float x = ph + float(i - 1) * .05 * q[5] - T; float t = abs(fract(x * .5) * 2. - 1.); vec3 r = ramp(smoothstep(.02, .98, t)); if (i == 0) k.r = r.r; else if (i == 1) k.g = r.g; else k.b = r.b; }
      float df = dot(N3, normalize(vec3(-.5, -.62, .6))); k *= .42 + .85 * smoothstep(-.1, 1., df);
      vec3 H = normalize(vec3(-.42, -.5, 1.35)); k += pow(max(dot(N3, H), 0.), 70.) * .55 * q[6] + pow(max(dot(N3, H), 0.), 9.) * .10 * q[6];
      float l = h * q[0] * q[3]; float a = abs(fract(l) - .5) * 2.; float f = fwidth(l) * 2.; float ink = smoothstep(.16 + f, .16 - f, 1. - a) * step(.01, q[3]) * clamp(1.4 - f, 0., 1.) * smoothstep(.0004, .003, f);
      k = mix(k, day > .5 ? k * .45 : k * .32, ink * .8); put(k); }`,
  // interferência: três tramas quase iguais, e o dado empurra as linhas
  moire: `void main(){ float as = R.x / R.y; vec2 p = (v - .5) * vec2(as, 1.); vec2 c = vec2(v.x, 1. - v.y) * vec2(N); vec2 h = soft(c); vec3 col = B; vec3 add = vec3(0.);
      for (int i = 0; i < 3; i++) { float z = float(i - 1); float a = q[1] + z * .055 * q[5]; vec2 r = vec2(p.x * cos(a) + p.y * sin(a), -p.x * sin(a) + p.y * cos(a));
        float s = (q[3] < .5 ? r.y : q[3] < 1.5 ? length(p - vec2(.18 * z, .06 * z) * q[5]) : r.y + .06 * sin(r.x * 9.)) * q[0] * (1. + z * .012 * q[5]) + h.x * q[2] * (1. + z * .22) + T * float(i + 1) * (i == 1 ? -1. : 1.);
        float w = mix(.10, day > .5 ? .66 : .46, clamp(h.y, 0., 1.)) * q[6]; float x = abs(fract(s) - .5) * 2.; float f = fwidth(s) * 2.; float ink = smoothstep(w + f + q[4] * .5, w - f - q[4] * .5, x); ink = mix(ink, w, smoothstep(.7, 1.6, f));
        vec3 k = ramp(i == 0 ? .28 : i == 1 ? .62 : 1.); if (day > .5) col *= mix(vec3(1.), k, ink); else add = max(add, k * ink * 1.5) + k * ink * .12; }
      put(day > .5 ? col : B + (1. - exp(-add * 1.5)) * (1. - B)); }`,
};
// enxame: cada dado é um quadradinho na placa, com símbolo, foco e dither próprios
const SWARM_V = `#version 300 es
precision highp float; precision highp int; uniform sampler2D D, M; uniform ivec2 N; uniform vec2 R; uniform float T; uniform float q[16];
out vec2 u; flat out vec4 k; flat out vec3 s;
void main(){ int id = gl_InstanceID; ivec2 c = ivec2(id % N.x, id / N.x); vec4 p = texelFetch(D, c, 0), a = texelFetch(M, c, 0); vec2 e = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.;
  float w = 6.2831853; p.xyz += q[9] * vec3(sin(w * (T + a.z)), cos(w * (T + a.z * 1.7)), sin(w * (T + a.z * 2.3))) * vec3(.004, .004, q[6] > 0. ? .012 : 0.);
  float ca = cos(q[0]), sa = sin(q[0]); vec2 g = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca); float sl = sin(q[1]), cl = cos(q[1]);
  float z = g.y * cl - p.z * sl; float d = 1. / (1. + q[11] * z); vec2 o = vec2(g.x, g.y * sl + p.z * cl) * d;
  float px = max(q[5] * p.w * d * q[2] * R.y, .55); float far = abs(z - (q[7] * 2. - 1.) * -.9); float blur = q[6] * max(0., far - .22) * .016 * R.y * q[2] * 2.;
  float big = px + blur; s = vec3(px, blur, big); k = vec4(a.x, a.y, a.z, a.w); u = e * (1. + 1. / big);
  vec2 at = o * q[2] * vec2(R.y / R.x, 1.) * 2. + vec2(q[3], q[4]); gl_Position = vec4(at + e * (big + 1.) * 2. / R, 0., 1.); }`;
const SWARM_F = `in vec2 u; flat in vec4 k; flat in vec3 s;
float bay(ivec2 p){ int r = 0; for (int i = 0; i < 3; i++) { int x = (p.x >> i) & 1, y = (p.y >> i) & 1; r = r * 4 + ((x ^ y) * 2 + y); } return (float(r) + .5) / 64.; }
void main(){ float px = s.z, aa = 1.2 / px; vec2 p = u; float a; float soft_ = s.y / s.z; int kind = int(k.w + .5); vec3 c = ramp(k.x);
  float disc = smoothstep(1. + aa * .5, 1. - aa * .5 - soft_ * .85, length(p));
  if (soft_ > .55 || px < 2.4) a = disc;
  else { vec2 b = abs(p); float r = length(p);
    if (kind == 1) a = disc;
    else if (kind == 2) { ivec2 g = ivec2(floor((p * .5 + .5) * 8.)); a = step(max(b.x, b.y), 1.) * step(bay(g), k.y * .9 + .12); }
    else if (kind == 3) a = smoothstep(.86 + aa, .86, max(b.x, b.y));
    else if (kind == 4) a = smoothstep(aa, 0., abs(r - .68) - .26);
    else if (kind == 5) a = smoothstep(aa, 0., max(min(b.x, b.y) - .26, max(b.x, b.y) - .95));
    else if (kind == 6) a = smoothstep(aa, 0., max(b.x - .28, b.y - .98));
    else a = disc;
    // de perto, cada ponto tem o próprio dither
    if (px > 9. && kind != 2) { ivec2 g = ivec2(floor((p * .5 + .5) * 12.)); c = mix(c, ramp(min(1., k.x + .34)), step(bay(g), clamp(.5 + p.y * .7, 0., 1.))); }
    a = mix(a, disc, smoothstep(.2, .55, soft_)); }
  a *= clamp(pow(s.x / s.z, 1.35) * 1.15, .035, 1.) * min(1., q[8] * .95); if (a < .003) discard;
  vec3 e = mix(12.92 * c, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c)); o = vec4(e * a, a * (day > .5 ? 1. : mix(1., .55, clamp(soft_ * 1.3 * q[10], 0., 1.)))); }`;
CODE.micro = `uniform sampler2D M;
float bay(ivec2 p){ int r = 0; for (int i = 0; i < 3; i++) { int x = (p.x >> i) & 1, y = (p.y >> i) & 1; r = r * 4 + ((x ^ y) * 2 + y); } return (float(r) + .5) / 64.; }
float S(float d, float a){ return smoothstep(a, -a, d); }
void main(){ vec2 g = vec2(N); vec2 c = vec2(v.x, 1. - v.y) * g; float as = R.x / R.y; float z = 1.; float ring = 0., dim = 1.; float sh = 0.;
  for (int i = 0; i < 4; i++) { if (i >= int(q[0])) break; vec4 l = texelFetch(M, ivec2(i, 0), 0); vec2 d = (v - l.xy) * vec2(as, 1.); float r = length(d); float w = 1.5 / R.y;
    sh = max(sh, smoothstep(q[1] * 1.7, q[1], r) * step(q[1], r)); if (r < q[1]) { float bulge = 1. - .28 * pow(r / q[1], 4.); z = q[2]; c = l.zw + vec2(d.x / as, -d.y) * g / (z * bulge); } ring = max(ring, smoothstep(w * 3.4, w * 1.6, abs(r - q[1]))); }
  ivec2 id = ivec2(floor(c)); vec4 d = (id.x < 0 || id.y < 0 || id.x >= N.x || id.y >= N.y) ? vec4(0.) : at(id.x, id.y); vec2 f = fract(c) * 2. - 1.; vec2 cell = R / g * z; float a = 2.2 / min(cell.x, cell.y) ;
  // a peça fica quadrada mesmo se a célula não for
  float m = min(cell.x, cell.y); vec2 p = f * cell / m; float lv = clamp(d.y + .06 * q[9] * sin(TAU * (T + d.w)), 0., 1.); float s = 1. - q[3]; p /= s; a /= s; vec2 b = abs(p); float r = length(p);
  int kind = int(q[4] + .5); if (kind == 0) kind = lv < .10 ? 7 : lv < .24 ? 4 : lv < .38 ? 5 : lv < .52 ? 8 : lv < .66 ? 2 : lv < .80 ? 9 : lv < .93 ? 3 : 10; float sz = kind == int(q[4] + .5) ? mix(.18, 1., lv) : 1.; b /= sz; r /= sz; p /= sz; a /= sz;
  float k = 0., k2 = 0.; float box = max(b.x, b.y) - 1.;
  if (kind == 1) k = S(r - 1., a); else if (kind == 2) { ivec2 n = ivec2(floor((p * .5 + .5) * 8.)); k = box < 0. ? step(bay(n), lv) : 0.; if (m < 13.) k = box < 0. ? lv * .8 : 0.; }
  else if (kind == 3) { k = S(box, a); k2 = S(r - .42, a); } else if (kind == 4) k = S(abs(r - .6) - .2, a); else if (kind == 5) k = S(max(min(b.x, b.y) - .2, box), a); else if (kind == 6) k = S(max(b.x - .3, box), a); else if (kind == 7) k = S(r - .3, a);
  else if (kind == 8) k = S(max(length(p + vec2(1., -1.)) - 1.9, box), a); else if (kind == 9) { k = S(box, a); k2 = S(abs(r - .62) - .16, a); } else { k = S(box, a); k2 = S(max(min(b.x, b.y) - .2, box + .25), a); }
  vec3 ink = ramp(lv), alt = ramp(fract(lv + .42)); vec3 low = mix(B, ramp(max(0., lv - .3)), (day > .5 ? .16 : .22) * lv * q[6]); float in_ = d.z * step(max(abs(f.x), abs(f.y)), 1.);
  vec3 col = mix(low, ink, k * in_); col = mix(col, mix(B, alt, .85), k2 * in_); if (z > 1.) { ivec2 n = ivec2(floor((f * .5 + .5) * 16.)); col = mix(col, ramp(min(1., lv + .28)), k * (1. - k2) * in_ * step(bay(n), .34 + .3 * p.y) * .8); }
  col *= 1. - sh * (day > .5 ? .35 : .72) * (z > 1. ? 0. : 1.); col = mix(col, ramp(1.), ring); put(col); }`;
Object.assign(CODE, MORE);
for (const k in WILD) CODE[k] = BASE + WILD[k];
for (const k in WILD2) CODE[k] = pieceOf(k);
export const KINDS = Object.keys(CODE);
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const hexOf = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const labOf = (h) => {
  const [r, g, b] = hexOf(h);
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
let G = null;
const PHONE = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const KEEP = PHONE ? 10 : 60; // programas guardados: no celular a memória da placa acaba
const pace = new Map(); // peça → { k, n }: em que tamanho ela roda sem engasgar
const bad = new Map(); // peça → quantas vezes seguidas não saiu neste aparelho
let falls = [];
let missed = 0;
/** Quantas vezes, até agora, uma peça não saiu. */
export const opticMisses = () => missed;
/** Esta peça não roda neste aparelho? */
export const opticFails = (kind) => bad.get(kind)?.n > 1 && performance.now() - bad.get(kind).t < 60000;
let waits = 0;
/** Quantas vezes, até agora, uma peça ficou pra depois porque a placa ainda monta o programa dela. */
export const opticWaits = () => waits;
function boot() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  canvas.addEventListener('webglcontextlost', () => G?.canvas === canvas && (G = null));
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // a segunda textura leva o que não couber na primeira
  for (const unit of [1, 0]) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
  gl.disableVertexAttribArray(1);
  return { canvas, gl, made: new Map(), baking: new Map(), par: gl.getExtension('KHR_parallel_shader_compile'), max: Math.min(8192, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) };
}
/** later: não espera a placa montar o programa; volta null até ficar pronto. */
function program(kind, later) {
  const { gl, made, baking, par } = G;
  if (made.has(kind)) {
    const had = made.get(kind);
    made.delete(kind);
    made.set(kind, had);
    return had;
  }
  const pr = baking.get(kind)?.pr || gl.createProgram();
  const loose = { swarm: [SWARM_V, SWARM_F], strand: [STRAND_V, STRAND_F] }[kind];
  if (!baking.has(kind)) {
    const parts = [];
    for (const [t, s] of [[gl.VERTEX_SHADER, loose ? loose[0] : VERT], [gl.FRAGMENT_SHADER, loose ? HEAD.replace('in vec2 v; ', '') + loose[1] : HEAD + CODE[kind]]]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      gl.attachShader(pr, h);
      parts.push(h);
    }
    gl.bindAttribLocation(pr, 0, 'p');
    gl.linkProgram(pr);
    baking.set(kind, { pr, parts });
  }
  if (later && par && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR) && !gl.isContextLost()) return null;
  const { parts } = baking.get(kind);
  baking.delete(kind);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${kind}: ${parts.map((h) => gl.getShaderInfoLog(h)).join('')}${gl.getProgramInfoLog(pr)}`);
  parts.forEach((h) => gl.deleteShader(h));
  const at = {};
  for (const n of ['D', 'M', 'N', 'R', 'T', 'day', 'P', 'np', 'B', 'q']) at[n] = gl.getUniformLocation(pr, n);
  const now = { pr, at, n: 0 };
  made.set(kind, now);
  if (made.size > KEEP) {
    const [old, gone] = made.entries().next().value;
    gl.deleteProgram(gone.pr);
    made.delete(old);
  }
  return now;
}
const MARK = [254, 1, 253];
/**
 * A peça pronta, num canvas que vale até a próxima chamada. O celular derruba a
 * placa de vídeo quando quer: aí ela é ligada de novo, e se mesmo assim a peça
 * não sair volta null, nunca um quadro preto.
 * quick: em movimento, a resolução baixa até caber no tempo do quadro.
 * later: se o programa da peça ainda não está montado, volta null e conta em opticWaits.
 */
export function renderOptic(m, w, h, bg, day, quick = false, later = false) {
  for (let turn = 0; turn < 2; turn++) {
    if (G?.gl.isContextLost()) G = null;
    const now = performance.now();
    falls = falls.filter((t) => now - t < 12000);
    if (!G && falls.length > 5) break; // caiu demais: dá um respiro
    G ||= boot();
    if (!G) break;
    try {
      const got = attempt(m, w, h, bg, day, quick, later);
      if (got === null) return waits++, null;
      if (got) {
        bad.delete(m.kind);
        return G.canvas;
      }
    } catch (err) {
      console.error('Dataviz: peça de luz', err);
    }
    falls.push(now);
    G?.gl.getExtension('WEBGL_lose_context')?.loseContext();
    G = null;
  }
  missed++;
  bad.set(m.kind, { n: (bad.get(m.kind)?.n || 0) + 1, t: performance.now() });
  return null;
}
function attempt(m, w, h, bg, day, quick, later) {
  const { canvas, gl, max } = G;
  if (!pace.has(m.kind)) pace.set(m.kind, { k: PHONE ? 0.6 : 1, n: 0 });
  const speed = pace.get(m.kind);
  const k = Math.min(quick ? speed.k : 1, max / Math.max(w, h));
  const [W, H] = [Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))];
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const made = program(m.kind, later);
  if (!made) return null;
  const { pr, at } = made;
  const look = PHONE || made.n % 8 === 0; // confere se saiu mesmo, e em quanto tempo
  const began = performance.now();
  if (look && !m.count) {
    gl.clearColor(MARK[0] / 255, MARK[1] / 255, MARK[2] / 255, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
  gl.useProgram(pr);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, m.nx, m.ny, 0, gl.RGBA, gl.FLOAT, m.data);
  if (m.more) {
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, m.mw || m.nx, m.mh || m.ny, 0, gl.RGBA, gl.FLOAT, m.more);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(at.M, 1);
  }
  gl.uniform1i(at.D, 0);
  gl.uniform2i(at.N, m.nx, m.ny);
  gl.uniform2f(at.R, W, H);
  gl.uniform1f(at.T, m.t ?? 0);
  gl.uniform1f(at.day, day ? 1 : 0);
  const pal = m.pal.slice(0, 8);
  gl.uniform3fv(at.P, new Float32Array([...pal, ...Array(8 - pal.length).fill(pal.at(-1))].flatMap(labOf)));
  gl.uniform1i(at.np, Math.max(2, pal.length));
  gl.uniform3fv(at.B, hexOf(bg));
  const q = new Float32Array(16);
  q.set(m.q);
  gl.uniform1fv(at.q, q);
  if (m.count) {
    const c = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16) / 255);
    gl.clearColor(...c, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (m.kind === 'strand') {
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 50, m.count);
      q[15] = 1; // e por cima a ponta acesa de cada fio
      gl.uniform1fv(at.q, q);
    }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m.count);
    gl.disable(gl.BLEND);
  } else gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (look) {
    const px = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (gl.isContextLost() || px[3] !== 255 || (!m.count && MARK.every((v, i) => px[i] === v))) return false;
    // o primeiro quadro paga a montagem do programa, então não conta
    if (quick && made.n) {
      const ms = performance.now() - began;
      speed.n++;
      if (ms > 24) (speed.k = Math.max(0.3, speed.k * Math.max(0.6, Math.sqrt(16 / ms)))), (speed.n = 0);
      else if (ms < 9 && speed.k < 1 && speed.n > 12) (speed.k = Math.min(1, speed.k * 1.15)), (speed.n = 0);
    }
  }
  made.n++;
  return !gl.isContextLost();
}
