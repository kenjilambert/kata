// Tintas pra gráfica: cada cor vira uma página em preto, do tamanho do papel,
// com marca de corte, alvo de registro e o nome da tinta. É o que a risografia
// e a serigrafia pedem: uma chapa por tinta, todas no mesmo lugar.
export const PAPERS = { a5: [148, 210], a4: [210, 297], a3: [297, 420] };
const MM = 72 / 25.4;
const EDGE = 14; // mm em volta da arte, onde moram as marcas

const enc = new TextEncoder();
async function deflate(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
const plain = (s) => s.normalize('NFD').replace(/[^\x20-\x7e]/g, '').replace(/[\\()]/g, '');
const n = (v) => v.toFixed(3);

/** Onde a arte cabe no papel, em mm: { page, art: [x, y, largura, altura] }. */
export function placeArt(paper, ratio) {
  const [a, b] = PAPERS[paper] || PAPERS.a4;
  const page = ratio > 1 ? [b, a] : [a, b];
  const [w, h] = page.map((v) => v - EDGE * 2);
  const k = Math.min(w, h * ratio);
  return { page, art: [(page[0] - k) / 2, (page[1] - k / ratio) / 2, k, k / ratio] };
}

function marks([x, y, w, h]) {
  const out = ['0.25 w 0 G'];
  const line = (x0, y0, x1, y1) => out.push(`${n(x0 * MM)} ${n(y0 * MM)} m ${n(x1 * MM)} ${n(y1 * MM)} l S`);
  // corte nos quatro cantos, sem encostar na arte
  for (const [cx, sx] of [[x, -1], [x + w, 1]]) for (const [cy, sy] of [[y, -1], [y + h, 1]]) (line(cx + sx * 2, cy, cx + sx * 7, cy), line(cx, cy + sy * 2, cx, cy + sy * 7));
  // alvo no meio de cada lado: é por ele que as tintas se encaixam
  for (const [cx, cy] of [[x + w / 2, y - 6], [x + w / 2, y + h + 6], [x - 6, y + h / 2], [x + w + 6, y + h / 2]]) {
    line(cx - 3.5, cy, cx + 3.5, cy);
    line(cx, cy - 3.5, cx, cy + 3.5);
    const r = 2 * MM;
    const c = r * 0.5523;
    const [X, Y] = [cx * MM, cy * MM];
    out.push(`${n(X + r)} ${n(Y)} m ${n(X + r)} ${n(Y + c)} ${n(X + c)} ${n(Y + r)} ${n(X)} ${n(Y + r)} c ${n(X - c)} ${n(Y + r)} ${n(X - r)} ${n(Y + c)} ${n(X - r)} ${n(Y)} c ${n(X - r)} ${n(Y - c)} ${n(X - c)} ${n(Y - r)} ${n(X)} ${n(Y - r)} c ${n(X + c)} ${n(Y - r)} ${n(X + r)} ${n(Y - c)} ${n(X + r)} ${n(Y)} c S`);
  }
  return out.join('\n');
}

/** plates: [{ gray, w, h, label }], gray com 0 = tinta cheia. */
export async function platesPdf(plates, paper, ratio) {
  const { page, art } = placeArt(paper, ratio);
  const chunks = [];
  const at = [];
  let size = 0;
  const push = (d) => {
    const b = typeof d === 'string' ? enc.encode(d) : d;
    chunks.push(b);
    size += b.length;
  };
  const obj = (id, head, data) => {
    at[id] = size;
    push(`${id} 0 obj\n${head}`);
    if (data) (push('\nstream\n'), push(data), push('\nendstream'));
    push('\nendobj\n');
  };
  push('%PDF-1.4\n%\xe2\xe3\n');
  const kids = plates.map((_, i) => `${4 + i * 3} 0 R`).join(' ');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${plates.length} /Kids [${kids}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  for (const [i, p] of plates.entries()) {
    const id = 4 + i * 3;
    const img = await deflate(p.gray);
    const [x, y, w, h] = art.map((v) => v * MM);
    const text = enc.encode(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(y)} cm /I Do Q\n${marks(art)}\nBT /F 7 Tf ${n(x + 9 * MM)} ${n((art[1] - 8) * MM)} Td (${plain(p.label)}) Tj ET`);
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(page[0] * MM)} ${n(page[1] * MM)}] /TrimBox [${n(x)} ${n(y)} ${n(x + w)} ${n(y + h)}] /Contents ${id + 1} 0 R /Resources << /Font << /F 3 0 R >> /XObject << /I ${id + 2} 0 R >> >> >>`);
    obj(id + 1, `<< /Length ${text.length} >>`, text);
    obj(id + 2, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${img.length} >>`, img);
  }
  const start = size;
  const total = 4 + plates.length * 3;
  push(`xref\n0 ${total}\n0000000000 65535 f \n${Array.from({ length: total - 1 }, (_, i) => `${String(at[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
}

/** A chapa de uma cor em cinza. grow: quantos pixels ela passa por baixo das vizinhas. */
export async function plateOf(blob, grow = 0) {
  const img = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0);
  if (grow > 0) for (let i = 0; i < 8; i++) x.drawImage(img, Math.round(Math.cos((i * Math.PI) / 4) * grow), Math.round(Math.sin((i * Math.PI) / 4) * grow));
  img.close();
  const { data } = x.getImageData(0, 0, c.width, c.height);
  const gray = new Uint8Array(c.width * c.height);
  for (let i = 0; i < gray.length; i++) gray[i] = data[i * 4];
  return { gray, w: c.width, h: c.height };
}
