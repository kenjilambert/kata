// Encolher por costura: acha o caminho mais vazio de cima a baixo, tira, e
// repete. O que tem detalhe fica do mesmo tamanho; o vazio some.
// Devolve, por ponto, de quantos pontos ao lado a cor vem.
export function carve(px, w, h, { tall = false, cut = 0.4, mode = 0 }) {
  const [W, H] = tall ? [h, w] : [w, h];
  const at = (x, y) => (tall ? x * w + y : y * w + x);
  const lum = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = at(x, y) * 4;
    lum[y * W + x] = px[o] * 0.3 + px[o + 1] * 0.59 + px[o + 2] * 0.11;
  }
  const from = new Int16Array(W * H); // a coluna de onde cada ponto que sobrou veio
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) from[y * W + x] = x;
  const sum = new Float32Array(W * H);
  const cost = new Float32Array(W * H);
  const count = Math.min(W - 4, Math.round(W * Math.min(0.9, cut)));
  const gone = Array.from({ length: H }, () => []);
  const sign = mode === 2 ? -1 : 1;
  for (let n = 0, L = W; n < count; n++, L--) {
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      const i = y * W + x;
      const l = lum[y * W + Math.max(0, x - 1)];
      const r = lum[y * W + Math.min(L - 1, x + 1)];
      const u = lum[Math.max(0, y - 1) * W + x];
      const d = lum[Math.min(H - 1, y + 1) * W + x];
      cost[i] = sign * (Math.abs(r - l) + Math.abs(d - u));
      if (!y) sum[i] = cost[i];
      else {
        const p = i - W;
        let b = sum[p];
        if (x && sum[p - 1] < b) b = sum[p - 1];
        if (x < L - 1 && sum[p + 1] < b) b = sum[p + 1];
        sum[i] = cost[i] + b;
      }
    }
    let x = 0;
    for (let k = 1; k < L; k++) if (sum[(H - 1) * W + k] < sum[(H - 1) * W + x]) x = k;
    for (let y = H - 1; y >= 0; y--) {
      const row = y * W;
      gone[y].push(from[row + x]);
      lum.copyWithin(row + x, row + x + 1, row + L);
      from.copyWithin(row + x, row + x + 1, row + L);
      if (!y) break;
      const p = row - W;
      let b = x;
      if (x && sum[p + x - 1] < sum[p + b]) b = x - 1;
      if (x < L - 2 && sum[p + x + 1] < sum[p + b]) b = x + 1;
      x = Math.min(b, L - 2);
    }
  }
  const out = new Float32Array(w * h);
  for (let y = 0; y < H; y++) {
    let list = from.subarray(y * W, y * W + W - count);
    // engordar: o caminho vazio entra de novo em vez de sair
    if (mode === 1) list = Int16Array.from([...Array(W).keys(), ...gone[y]]).sort();
    const k = (list.length - 1) / (W - 1);
    for (let x = 0; x < W; x++) {
      const p = x * k;
      const i = Math.floor(p);
      const v = list[i] + ((list[i + 1] ?? list[i]) - list[i]) * (p - i);
      out[at(x, y)] = v - x;
    }
  }
  return out;
}
