// Revelar: a imagem nasce em formas, fica um tempo inteira e se desfaz. Tudo
// sai de uma fase de 0 a 1 (uma volta do tempo): 0 e 1 são o mesmo quadro,
// então o vídeo emenda. Vale pro shader das formas e pro das tintas.
export const REVEALS = { center: 1, sweep: 2, tone: 3, split: 4 };

// quantas vezes a casa dobra até a forma gigante do começo
export function revealLevels(kind, cell, w, h) {
  const max = kind === 'split' ? 5 : kind === 'tone' ? 0 : 3;
  let n = 0;
  while (n < max && cell * 2 ** (n + 1) <= Math.min(w, h) / 2.6) n++;
  return n;
}

// Sem leitura de textura aqui: só conta. Pede hash(vec2) e uRes já declarados.
export const REVEAL_GLSL = `
uniform int uRev;        // 0 nada, 1 do centro, 2 varredura, 3 pelo tom, 4 dividindo
uniform float uRevPh;    // a fase, de 0 a 1
uniform int uRevLv;      // casas gigantes: quantas vezes dobram
// quanto da casa já nasceu; o: a vez dela (0 primeiro, 1 por último)
float revEnv(float o, float w) {
  float a = clamp((uRevPh / 0.4 * (1.0 + w) - o) / w, 0.0, 1.0);
  float b = clamp(((uRevPh - 0.7) / 0.3 * (1.0 + w) - o) / w, 0.0, 1.0);
  return min(a, 1.0 - b);
}
float revOrder(vec2 uv, vec2 key, float lane) {
  if (uRev == 1) {
    vec2 asp = vec2(uRes.x / uRes.y, 1.0);
    return clamp(length((uv - 0.5) * asp) / (0.5 * length(asp)) * 0.88 + 0.12 * hash(key + 5.0), 0.0, 1.0);
  }
  if (uRev == 2) return clamp(uv.x * 0.62 + 0.38 * hash(vec2(lane, 31.0)), 0.0, 1.0);
  return hash(key + 5.0);
}
float revW() { return uRev == 4 ? 0.7 : uRev == 3 ? 0.35 : 0.45; }
// a forma cresce um pouco além do tamanho e assenta
float revPop(float g) {
  float x = clamp(g, 0.0, 1.0) - 1.0;
  return max(0.0, 1.0 + 2.2 * x * x * x + 1.2 * x * x);
}
`;
