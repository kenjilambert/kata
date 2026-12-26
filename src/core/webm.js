// WebM mínimo: uma faixa de vídeo VP8 ou VP9, sem som. Serve pro "vai e volta",
// que vira um arquivo de verdade e toca como qualquer vídeo enviado.
const bytes = (v) => {
  const out = [];
  do {
    out.unshift(v & 255);
    v = Math.floor(v / 256);
  } while (v > 0);
  return out;
};
const size = (n) => {
  let len = 1;
  while (n >= 2 ** (7 * len) - 1) len++;
  const out = new Array(len);
  for (let i = len - 1; i >= 0; i--) {
    out[i] = n & 255;
    n = Math.floor(n / 256);
  }
  out[0] |= 1 << (8 - len);
  return out;
};
const text = (s) => [...s].map((c) => c.charCodeAt(0));
const f64 = (v) => [...new Uint8Array(new Float64Array([v]).buffer)].reverse();
// { id, data }: data é lista de bytes, Uint8Array ou lista de elementos
function el(id, data) {
  const parts = Array.isArray(data) && data.some((x) => typeof x === 'object') ? data.flat(1) : [data instanceof Uint8Array ? data : Uint8Array.from(data)];
  const n = parts.reduce((a, p) => a + p.length, 0);
  return [Uint8Array.from([...bytes(id), ...size(n)]), ...parts];
}

/** frames: [{ data: Uint8Array, key: bool, at: ms }], em ordem; começa num quadro-chave. */
export function webm(frames, { width, height, codec = 'V_VP9', duration, color }) {
  const clusters = [];
  for (const f of frames) {
    const at = Math.round(f.at);
    if (f.key || at - clusters.at(-1).at > 30000) clusters.push({ at, blocks: [] });
    const c = clusters.at(-1);
    const rel = at - c.at;
    const block = new Uint8Array(4 + f.data.length);
    block.set([0x81, (rel >> 8) & 255, rel & 255, f.key ? 0x80 : 0]);
    block.set(f.data, 4);
    c.blocks.push(block);
  }
  const head = el(0x1a45dfa3, [el(0x4286, [1]), el(0x42f7, [1]), el(0x42f2, [4]), el(0x42f3, [8]), el(0x4282, text('webm')), el(0x4287, [2]), el(0x4285, [2])]);
  const info = el(0x1549a966, [el(0x2ad7b1, bytes(1e6)), el(0x4489, f64(duration)), el(0x4d80, text('Kata')), el(0x5741, text('Kata'))]);
  // sem dizer qual matriz de cor foi usada, o verde e o vermelho voltam mais claros
  const code = { bt709: 1, bt470bg: 5, smpte170m: 6, 'iec61966-2-1': 13 };
  const paint = color?.matrix ? [el(0x55b0, [el(0x55b1, [code[color.matrix] || 2]), el(0x55b9, [color.fullRange ? 2 : 1]), el(0x55ba, [code[color.transfer] || 2]), el(0x55bb, [code[color.primaries] || 2])])] : [];
  const track = el(0xae, [el(0xd7, [1]), el(0x73c5, [1]), el(0x83, [1]), el(0x86, text(codec)), el(0xe0, [el(0xb0, bytes(width)), el(0xba, bytes(height)), ...paint])]);
  const tracks = el(0x1654ae6b, [track]);
  const groups = clusters.map((c) => ({ at: c.at, el: el(0x1f43b675, [el(0xe7, bytes(c.at)), ...c.blocks.map((b) => el(0xa3, b))]) }));
  const len = (parts) => parts.reduce((a, p) => a + p.length, 0);
  // o índice: sem ele o navegador não consegue voltar ao começo. As posições têm
  // sempre 4 bytes, então o tamanho dele não muda depois de preenchido.
  const cues = (from) => {
    let pos = from;
    return el(0x1c53bb6b, groups.map((g) => {
      const at = [24, 16, 8, 0].map((k) => (pos >>> k) & 255);
      pos += len(g.el);
      return el(0xbb, [el(0xb3, bytes(g.at)), el(0xb7, [el(0xf7, [1]), el(0xf1, at)])]);
    }));
  };
  const before = len(info) + len(tracks);
  const index = cues(before + len(cues(0)));
  return new Blob([...head, ...el(0x18538067, [info, tracks, index, ...groups.map((g) => g.el)])], { type: 'video/webm' });
}
