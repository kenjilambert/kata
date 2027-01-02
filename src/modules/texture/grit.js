// Textura de sobrepor: tom grande e irregular por baixo, cortado por um grão
// miúdo de borda mole. É isso que separa tinta gasta de chuvisco digital.

/** As origens de tom, na ordem do shader (as sete primeiras moram no engine.js). */
export const GRIT_NOISES = { press: 7, scratch: 8, plaster: 9, crack: 10, ebru: 11, pull: 12, fold: 13, edge: 14, chrome: 15, warp: 16, stars: 17, rings: 18, ktile: 19, knest: 20, khalo: 21, kpleat: 22, kwave: 23, kpetal: 24, kband: 25, kpixel: 26, keven: 27 };
/** Estas olham pro quadro inteiro: não têm como fechar a volta. */
export const NO_TILE = ['edge', 'rings'];

// entra na primeira passada, que já tem fbm, noise3, grid e wrap3
export const SOURCES_GLSL = `
float soft(vec2 p) {
  vec2 per = gPer;
  float a = noise3(loopP(p, 0.5));
  gPer = per * 2.0;
  float b = noise3(loopP(p * 2.0 + 5.0, 0.7));
  gPer = per;
  return a * 0.72 + b * 0.28;
}
// rolo: mancha larga, faixas deitadas e uma ou outra em pé, como cópia e riso
float press(vec2 uv) {
  float blot = fbm(grid(uv, vec2(0.26), 1.0));
  float band = noise3(loopP(grid(uv, vec2(0.02, 1.1), 1.0), 0.3));
  float thin = noise3(loopP(grid(uv, vec2(0.03, 5.0), 1.0) + 9.0, 0.3));
  float side = noise3(loopP(grid(uv, vec2(0.9, 0.02), 1.0) + 3.0, 0.3));
  return clamp(0.5 + (blot - 0.5) * 1.5 + (band - 0.5) * 0.62 + (thin - 0.5) * 0.3 + (side - 0.5) * 0.34, 0.0, 1.0);
}
// riscos: fios compridos que se juntam em feixes
float scratch(vec2 uv) {
  float bend = soft(grid(uv, vec2(0.14, 0.5), 1.0));
  vec2 g = grid(uv, vec2(0.13, 7.0), 1.0);
  float a = 1.0 - abs(fbm(g + vec2(0.0, bend * 3.0)) * 2.0 - 1.0);
  float pack = soft(grid(uv, vec2(0.1, 0.8), 1.0) + 21.0);
  return clamp(1.08 - pow(a, 5.0) * smoothstep(0.25, 0.75, pack) * 1.25 - smoothstep(0.6, 0.9, pack) * 0.35, 0.0, 1.0);
}
// reboco: a luz de lado num relevo
float plaster(vec2 uv) {
  vec2 p = grid(uv, vec2(1.0), 1.0);
  float a = fbm(p);
  float b = fbm(p + vec2(0.16, -0.16));
  return clamp(0.62 + (a - b) * 3.6, 0.0, 1.0);
}
float rift(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 c = wrap3(vec3(i + g, 0.0)).xy;
      vec2 o = 0.5 + 0.42 * (vec2(hash(c + 5.0), hash(c + 11.0)) * 2.0 - 1.0);
      float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d);
    }
  return d2 - d1;
}
// rachado: placas grandes, trincas menores dentro de umas delas
float crack(vec2 uv) {
  vec2 j = grid(uv, vec2(1.7), 1.0);
  vec2 push = vec2(fbm(j), fbm(j + 17.0)) - 0.5;
  float a = rift(grid(uv, vec2(0.42, 0.56), 1.0) + push * 0.9);
  float b = rift(grid(uv, vec2(1.2, 1.5), 1.0) + push * 1.3);
  float where_ = soft(grid(uv, vec2(0.3), 1.0) + 7.0);
  float wide = 0.05 + 0.13 * where_;
  float big = smoothstep(wide * 0.3, wide, a);
  float small_ = mix(1.0, smoothstep(0.02, 0.13, b), smoothstep(0.5, 0.62, where_));
  return clamp(min(big, small_) * (0.86 + 0.14 * where_), 0.0, 1.0);
}
// marmorizado: a tinta puxada três vezes, com a borda ainda nítida
float ebru(vec2 uv) {
  vec2 p = grid(uv, vec2(0.26), 1.0);
  for (int i = 0; i < 3; i++) {
    float a = soft(p + float(i) * 13.0) * TAU * 1.6;
    p += vec2(cos(a), sin(a)) * 0.34;
  }
  float v = soft(p + 31.0);
  return abs(fract(v * 4.5) - 0.5) * 2.0;
}
// scanner puxado: o papel andou enquanto a luz passava
float pull(vec2 uv) {
  vec2 y = grid(uv, vec2(0.0, 0.34), 1.0);
  float slip = soft(vec2(0.5, y.y)) * 3.4;
  gPer = vec2(0.0);
  vec2 p = grid(uv, vec2(1.0, 0.07), 1.0);
  float v = fbm(p + vec2(slip, 0.0));
  return clamp(0.5 + (v - 0.5) * 2.6, 0.0, 1.0);
}
// dobras: o vinco clareia, a tinta cai em volta dele
float fold(vec2 uv) {
  vec2 p = grid(uv, vec2(0.11), 1.0) + 0.5;
  vec2 j = grid(uv, vec2(1.6), 1.0);
  float rough = fbm(j);
  vec2 d = abs(fract(p) - 0.5) * 2.0;
  d = 1.0 - d;
  float line = min(d.x, d.y) + (rough - 0.5) * 0.07;
  float near = exp(-max(line, 0.0) * 34.0) + 0.4 * exp(-max(line, 0.0) * 7.0) * rough;
  vec2 k = floor(p);
  float face = 0.06 * sin(k.x * 2.1 + k.y * 3.7);
  return clamp(0.93 + face - near * 0.95 - smoothstep(0.62, 0.9, rough) * 0.35, 0.0, 1.0);
}
// bordas gastas: o meio limpo, a sujeira chegando pelos lados
float edge(vec2 uv) {
  vec2 a = vec2(uRes.x / uRes.y, 1.0);
  vec2 d = min(uv, 1.0 - uv) * a / min(a.x, 1.0);
  float near = min(d.x, d.y);
  float corner = length(max(0.34 - d, 0.0)) * 0.9;
  float blot = fbm(grid(uv, vec2(0.4), 1.0));
  return clamp(near * 3.6 + 0.16 - corner + (blot - 0.5) * 1.25 + smoothstep(0.1, 0.34, near) * 0.5, 0.0, 1.0);
}
// cromado: reflexo de estúdio numa superfície líquida
float chrome(vec2 uv) {
  vec2 p = grid(uv, vec2(0.3), 1.0);
  float h = soft(p);
  vec2 n = vec2(soft(p + vec2(0.05, 0.0)) - h, soft(p + vec2(0.0, 0.05)) - h) / 0.05;
  // o que a superfície reflete: céu, a linha do horizonte, chão
  float y = n.y * 0.62 + n.x * 0.24 + (h - 0.5) * 1.5;
  float b = fract(y * 1.5 + 0.5);
  float sky = mix(0.42, 1.0, smoothstep(0.5, 1.0, b));
  float ground = mix(0.0, 0.86, pow(smoothstep(0.0, 0.5, b), 1.7));
  float c = b < 0.5 ? ground : sky;
  return clamp(c * smoothstep(0.0, 0.03, abs(b - 0.5)), 0.0, 1.0);
}
// xadrez torto
float warped(vec2 uv) {
  vec2 j = grid(uv, vec2(0.16), 1.0);
  vec2 push = vec2(soft(j), soft(j + 23.0)) - 0.5;
  vec2 p = grid(uv, vec2(0.6), 2.0) + push * 4.2;
  return mod(floor(p.x) + floor(p.y), 2.0);
}
// brilhos de quatro pontas
float stars(vec2 uv) {
  vec2 p = grid(uv, vec2(0.42), 1.0);
  vec2 i = floor(p), f = fract(p);
  float t = 1.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 c = wrap3(vec3(i + g, 0.0)).xy;
      float h = hash(c + 3.0);
      if (h < 0.28) continue;
      vec2 v = abs(g + 0.5 + 0.34 * (vec2(hash(c + 5.0), hash(c + 11.0)) * 2.0 - 1.0) - f);
      float r = mix(0.1, 0.62, h * h) * (0.8 + 0.2 * cos(uTh * 2.0 + h * 40.0));
      float d = sqrt(v.x / r) + sqrt(v.y / r);
      t = min(t, smoothstep(0.8, 1.06, d + 0.25 * length(v) / r));
    }
  return t;
}
// duas famílias de anéis que se cruzam
float rings(vec2 uv) {
  vec2 c = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  vec2 o = vec2(0.17 + 0.04 * cos(uTh), 0.05 * sin(uTh));
  float k = uScale * 5.0;
  return clamp(0.5 + 0.5 * sin(length(c - o) * k) * sin(length(c + o) * k), 0.0, 1.0);
}
// uma forma do Kata em ponto grande; lod alto = desfocada
float kForm(vec2 c, float k, float a, float lod) {
  c = mat2(cos(a), sin(a), -sin(a), cos(a)) * c;
  if (uShapeN < 1) return smoothstep(0.5, 0.42, length(c));
  if (max(abs(c.x), abs(c.y)) > 0.5) return 0.0;
  return textureLod(uAtlas, vec3(clamp(c + 0.5, 0.004, 0.996), k), lod).a;
}
float kPick(vec2 w) { return floor(hash(w + 3.0) * float(max(uShapeN, 1))); }
// azulejos: forma e fundo, cada um com o seu degradê
float ktile(vec2 uv) {
  vec2 p = grid(uv, vec2(1.0), 1.0), i = floor(p), f = fract(p) - 0.5;
  vec2 w = wrap3(vec3(i, 0.0)).xy;
  float r = floor(hash(w + 9.0) * 4.0) * PI * 0.5;
  float m = kForm(f, kPick(w), r, 0.0);
  float a = floor(hash(w + 15.0) * 8.0) * PI * 0.25 + uTh, b = a + PI * (0.5 + floor(hash(w + 27.0) * 3.0) * 0.5);
  float ga = dot(f, vec2(cos(a), sin(a))) + 0.5, gb = dot(f, vec2(cos(b), sin(b))) + 0.5;
  return clamp(mix(0.52 + 0.5 * gb, 0.5 - 0.52 * ga, m), 0.0, 1.0);
}
// concêntricas: a mesma forma dentro dela mesma, em degraus macios
float knest(vec2 uv) {
  vec2 p = grid(uv, vec2(0.7), 1.0), i = floor(p), f = fract(p) - 0.5;
  vec2 w = wrap3(vec3(i, 0.0)).xy;
  float k = kPick(w), r = floor(hash(w + 9.0) * 4.0) * PI * 0.5, d = 0.0;
  for (int j = 0; j < 12; j++) d += kForm(f / (1.0 - float(j) / 12.0), k, r, 1.0);
  return 0.5 + 0.5 * cos(d / 12.0 * TAU * 1.75 + hash(w + 41.0) * PI + uTh);
}
// difusas: formas sem foco, umas por cima das outras
float khalo(vec2 uv) {
  vec2 p = grid(uv, vec2(0.62), 1.0), i = floor(p), f = fract(p);
  float s = 0.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y)), w = wrap3(vec3(i + g, 0.0)).xy;
      vec2 o = 0.5 + 0.34 * (vec2(hash(w + 5.0), hash(w + 11.0)) * 2.0 - 1.0) + 0.06 * vec2(cos(uTh + hash(w) * TAU), sin(uTh + hash(w) * TAU));
      vec2 c = (f - g - o) / (0.8 + 0.7 * hash(w + 19.0));
      float a = floor(hash(w + 9.0) * 8.0) * PI * 0.25, k = kPick(w), m = 0.0;
      for (int q = 0; q < 8; q++) m += kForm(c + 0.075 * vec2(cos(float(q) * 0.785), sin(float(q) * 0.785)), k, a, 3.0);
      m /= 8.0;
      float lit = hash(w + 33.0) > 0.45 ? 1.0 : -0.75;
      s = mix(s, lit, m * 0.92);
    }
  return clamp(0.5 - s * 0.5, 0.0, 1.0);
}
// pregas: cada casa é um leque de dobras, virado pra um lado
float kpleat(vec2 uv) {
  vec2 p = grid(uv, vec2(0.8), 1.0), i = floor(p), f = fract(p) - 0.5;
  vec2 w = wrap3(vec3(i, 0.0)).xy;
  float a = floor(hash(w + 9.0) * 4.0) * PI * 0.5;
  f = mat2(cos(a), sin(a), -sin(a), cos(a)) * f;
  float n = 2.0 + floor(hash(w + 13.0) * 4.0);
  float kind = hash(w + 29.0);
  float d = kind < 0.4 ? f.x + 0.5 : kind < 0.7 ? (f.x + f.y) * 0.5 + 0.5 : length(f + 0.5) * 0.99;
  return clamp(fract(d * n + uTh / TAU) * 0.96 + 0.02, 0.0, 1.0);
}
// ondas cruzadas: duas ondas largas que se empurram
float kwave(vec2 uv) {
  vec2 p = grid(uv, vec2(0.4), 1.0);
  float a = sin(TAU * (p.x + 0.34 * sin(TAU * p.y + uTh)));
  float b = sin(TAU * (p.y + 0.34 * sin(TAU * p.x - uTh)));
  return 0.5 + 0.27 * (a + b);
}
// flor: anéis que ondulam em pétalas
float kpetal(vec2 uv) {
  vec2 p = grid(uv, vec2(0.5), 1.0), i = floor(p), f = fract(p) - 0.5;
  vec2 w = wrap3(vec3(i, 0.0)).xy;
  float n = 4.0 + floor(hash(w + 9.0) * 5.0) * 2.0;
  float r = length(f) * (1.0 + 0.3 * cos(n * atan(f.y, f.x + 1e-6)) * smoothstep(0.02, 0.2, length(f)));
  return 0.5 + 0.5 * cos(r * TAU * (2.0 + floor(hash(w + 17.0) * 3.0)) - uTh);
}
// faixas: fileiras de alturas diferentes, cada uma partida em trechos de um tom
float kband(vec2 uv) {
  vec2 p = grid(uv, vec2(1.0), 1.0);
  float y = p.y * 2.0, r = floor(y), h = hash(vec2(wrap3(vec3(floor(p), 0.0)).y, 51.0));
  if (h > 0.55) r = floor(p.y) * 2.0; // umas são o dobro das outras
  float ry = gPer.y > 0.0 ? mod(r, gPer.y * 2.0) : r;
  float k = 1.0 + floor(hash(vec2(ry, 61.0)) * 3.0);
  float x = p.x * k + floor(hash(vec2(ry, 71.0)) * 5.0) * 0.25, i = floor(x);
  float ix = gPer.x > 0.0 ? mod(i, gPer.x * k) : i;
  if (hash(vec2(ix, ry + 81.0)) > 0.6) i -= 1.0; // e uns trechos emendam no vizinho
  ix = gPer.x > 0.0 ? mod(i, gPer.x * k) : i;
  float t = hash(vec2(ix + 7.0, ry + 91.0));
  return clamp(t + (fract(x) - 0.5) * 0.34 * (hash(vec2(ry, 97.0)) > 0.5 ? 1.0 : -1.0), 0.0, 1.0);
}
// pixel: a nuvem lida em blocos grandes, uns partidos em quatro
float kpixel(vec2 uv) {
  vec2 p = grid(uv, vec2(3.0), 1.0), per = gPer;
  vec2 i = floor(p);
  float big = hash(wrap3(vec3(floor(i * 0.5), 3.0)).xy + 5.0);
  vec2 c = big > 0.6 ? (floor(p * 2.0) + 0.5) * 0.5 : i + 0.5;
  gPer = per.x > 0.0 ? max(floor(per / 3.0 + 0.5), 1.0) : vec2(0.0);
  vec2 q = per.x > 0.0 ? c / per * gPer : c / 3.0;
  float t = fbm(q);
  gPer = per;
  return clamp(t + (hash(wrap3(vec3(floor(c), 0.0)).xy + 13.0) - 0.5) * 0.16, 0.0, 1.0);
}
// uniforme: um tom só, com uma variação bem leve
float keven(vec2 uv) { return 0.5 + (fbm(grid(uv, vec2(1.0), 1.0)) - 0.5) * 0.2; }
float gritNoise(vec2 uv) {
  if (uNoise == 27) return keven(uv);
  if (uNoise == 25) return kband(uv);
  if (uNoise == 26) return kpixel(uv);
  if (uNoise == 19) return ktile(uv);
  if (uNoise == 20) return knest(uv);
  if (uNoise == 21) return khalo(uv);
  if (uNoise == 22) return kpleat(uv);
  if (uNoise == 23) return kwave(uv);
  if (uNoise == 24) return kpetal(uv);
  if (uNoise == 7) return press(uv);
  if (uNoise == 8) return scratch(uv);
  if (uNoise == 9) return plaster(uv);
  if (uNoise == 10) return crack(uv);
  if (uNoise == 11) return ebru(uv);
  if (uNoise == 12) return pull(uv);
  if (uNoise == 13) return fold(uv);
  if (uNoise == 14) return edge(uv);
  if (uNoise == 15) return chrome(uv);
  if (uNoise == 16) return warped(uv);
  if (uNoise == 17) return stars(uv);
  return rings(uv);
}
`;

// entra na passada das formas e na das tintas: o grão, o desgaste e o fundo que
// some. Ruído próprio, que fecha a volta sozinho, com ou sem repetição
export const grainGLSL = (inks, count) => `
uniform int uGritForm;    // 0 grão de tinta, 1 formas do Kata
uniform float uGritPull;  // grão esticado: 0 redondo, 1 fio
uniform float uGritVary;  // formas de tamanhos diferentes
uniform float uBoil;      // a vez do grão, quando ele ferve
uniform int uLight;       // 1 = fundo claro: a tinta vai no escuro
uniform float uWear;      // desgaste: quanto da tinta falta
uniform float uWearSize;
uniform float uWearBlot;
uniform int uClear;       // 1 = a cor de fundo vira transparência
float gh(vec2 p, float z) { p = mod(p, 1009.0); return fract(sin(dot(p, vec2(269.5, 183.3)) + uSeed * 3.7 + z * 17.17) * 43758.5453); }
float gv(vec2 p, vec2 per, float z) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(gh(a, z), gh(vec2(b.x, a.y), z), f.x), mix(gh(vec2(a.x, b.y), z), gh(b, z), f.x), f.y);
}
// sorteio por pixel, com número inteiro: o de cima repete desenho na tela cheia
float gp(vec2 p, float z) {
  uvec3 q = uvec3(uint(p.x), uint(p.y), uint((z + 200.0) * 7.0 + uSeed * 31.0));
  q = q * 1664525u + 1013904223u;
  q.x += q.y * q.z; q.y += q.z * q.x; q.z += q.x * q.y;
  q ^= q >> 16u;
  q.x += q.y * q.z; q.y += q.z * q.x; q.z += q.x * q.y;
  return float(q.x >> 8u) / 16777216.0;
}
float gn(vec2 p, vec2 per, float z) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(gp(a, z), gp(vec2(b.x, a.y), z), f.x), mix(gp(vec2(a.x, b.y), z), gp(b, z), f.x), f.y);
}
// quanto o grão já é maior que um pixel: 0 é um grão por pixel. Entre um e
// três pixels o ruído em casas bate com a grade da tela e faz listras
float grainBig(float size, float pull) { return smoothstep(1.4, 4.2, size * (1.0 - pull * 0.25)); }
float grainAt(vec2 uv, float size, float pull, float z) {
  float big = grainBig(size, pull);
  float fine = 0.0;
  if (big < 1.0) fine = gp(floor(uv * max(floor(uRes / vec2(1.0 + pull * 7.0, 1.0) + 0.5), 1.0)), z + 9.0);
  if (big <= 0.0) return fine;
  vec2 per = max(floor(uRes / (size * vec2(1.0 + pull * 7.0, 1.0 - pull * 0.25)) + 0.5), 1.0);
  float v = gn(uv * per, per, z) * 0.66 + gn(uv * per * 2.0, per * 2.0, z + 5.0) * 0.34;
  return mix(fine, smoothstep(0.2, 0.8, v), big);
}
vec3 worn(vec3 col, vec2 uv) {
  if (uWear <= 0.0) return col;
  vec2 per = max(floor(vec2(uRes.x / uRes.y, 1.0) * 3.0 + 0.5), 1.0);
  float blot = gv(uv * per, per, 41.0) * 0.6 + gv(uv * per * 3.0, per * 3.0, 43.0) * 0.4;
  float th = uWear * 1.06 * mix(1.0, smoothstep(0.28, 0.76, blot) * 1.5, uWearBlot);
  float g = grainAt(uv, uWearSize, 0.0, uBoil + 71.0);
  float aa = fwidth(g) * 0.8 * grainBig(uWearSize, 0.0) + 0.002;
  return mix(uBg, col, th <= 0.0 ? 1.0 : smoothstep(th - aa, th + aa, g));
}
vec4 cut(vec3 c) {
  if (uClear == 0) return vec4(c, 1.0);
  vec3 d = c - uBg;
  if (dot(d, d) < 0.0004) return vec4(0.0);
  float best = 0.0034, a = 1.0;
  vec3 k = c;
  for (int i = 0; i < ${count}; i++) {
    vec3 v = ${inks}[i] - uBg;
    float l = dot(v, v);
    if (l < 0.002) continue;
    float q = clamp(dot(d, v) / l, 0.0, 1.0);
    vec3 e = d - q * v;
    float far = dot(e, e) + (1.0 - q) * 0.0001;
    if (far < best) { best = far; a = q; k = ${inks}[i]; }
  }
  return vec4(k * a, a);
}
`;

// o modo Grit: a mesma conta do pontilhado, com grão de tinta no lugar do padrão
export const PRINT_GLSL = `
vec3 gritPrint(vec2 uv, float base, float row) {
  int op = 0;
  if (uPaintOp > 0 && textureLod(uPaint, uv, 0.0).r > 0.5) op = uPaintOp;
  if (uMaskOn > 0 && (textureLod(uMask, uv, 0.0).r > 0.5) != (uMaskOn == 1)) return uBg;
  if (op == 3) return uBg;
  vec3 sc = textureLod(uPre, uv, 0.0).rgb;
  float t = tone(sc);
  if (uEdge > 0.001) {
    vec2 e = vec2(max(base, 1.0) / uRes.x, max(base, 1.0) / uRes.y) * 0.75;
    vec4 g = tone4(uv, vec2(e.x, 0.0), vec2(-e.x, 0.0), vec2(0.0, e.y), vec2(0.0, -e.y), row);
    t = 1.0 - clamp(length(vec2(g.x - g.y, g.z - g.w)) * (1.5 + uEdge * 12.0), 0.0, 1.0);
    if (uLight == 0) t = 1.0 - t;
  }
  t = post(t);
  float a = uLight == 1 ? 1.0 - t : t;
  if (op == 1) a = 1.0 - a;
  float g = grainAt(uv, base * 1.7, uGritPull, uBoil);
  float aa = fwidth(g) * 0.7 * grainBig(base * 1.7, uGritPull) + 0.002;
  // casa cheia: uma tinta dá lugar à outra, o papel não aparece
  if (uSolid == 1 && uToneN > 1 && uColor != 2) {
    float d = clamp(uLight == 1 ? a : 1.0 - a, 0.0, 0.9999) * float(uToneN - 1);
    int i = int(floor(d));
    int j = op == 2 ? (i + 2) % uToneN : i + 1;
    return mix(uTones[i], uTones[j], smoothstep(-aa, aa, mix(-aa, 1.0 + aa, fract(d)) - g));
  }
  int n = uColor == 1 ? 1 : max(uToneN, 1);
  float s = clamp(a, 0.0, 0.9999) * float(n);
  int k = int(floor(s));
  // nas pontas é papel limpo ou tinta cheia, sem poeira
  float fr = mix(-aa, 1.0 + aa, fract(s));
  // do fundo pra tinta mais longe dele, uma de cada vez
  int top = uLight == 1 ? k : n - 1 - k;
  int low = uLight == 1 ? k - 1 : n - k;
  if (uColor == 1) top = uLight == 1 ? max(uToneN - 1, 0) : 0;
  if (op == 2) top = top + 1 >= uToneN ? 0 : top + 1;
  vec3 over = uColor == 2 ? pal(nearestIdx(sc)) : uTones[top];
  vec3 under = k == 0 || uColor == 2 ? uBg : uTones[low];
  return mix(under, over, smoothstep(-aa, aa, fr - g));
}
`;
