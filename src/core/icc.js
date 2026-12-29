// O perfil de cor sRGB, montado aqui (ICC v2): sem ele o Photoshop pergunta
// que cor é aquela, e em tela de cor larga o arquivo abre mais gritado.
let made = null;
export function srgbProfile() {
  if (made) return made;
  const text = (s) => [...s].map((c) => c.charCodeAt(0));
  const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const u16 = (n) => [(n >> 8) & 255, n & 255];
  const s15 = (v) => u32(Math.round(v * 65536) >>> 0);
  const xyz = (...v) => [...text('XYZ '), 0, 0, 0, 0, ...v.flatMap(s15)];
  const name = 'sRGB';
  const curve = [...text('curv'), 0, 0, 0, 0, ...u32(1024)];
  for (let i = 0; i < 1024; i++) {
    const v = i / 1023;
    curve.push(...u16(Math.round((v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * 65535)));
  }
  const tags = [
    ['desc', [...text('desc'), 0, 0, 0, 0, ...u32(name.length + 1), ...text(name), 0, ...new Array(78).fill(0)]],
    ['cprt', [...text('text'), 0, 0, 0, 0, ...text('Public domain'), 0]],
    ['wtpt', xyz(0.9642, 1, 0.82491)],
    ['rXYZ', xyz(0.43607, 0.22249, 0.01392)],
    ['gXYZ', xyz(0.38515, 0.71687, 0.09708)],
    ['bXYZ', xyz(0.14307, 0.06061, 0.7141)],
    ['rTRC', curve],
    ['gTRC', curve],
    ['bTRC', curve],
  ];
  const table = u32(tags.length);
  const body = [];
  const seen = new Map();
  const start = 128 + 4 + tags.length * 12;
  for (const [key, data] of tags) {
    if (!seen.has(data)) {
      seen.set(data, start + body.length);
      for (const b of data) body.push(b);
      while (body.length % 4) body.push(0);
    }
    table.push(...text(key), ...u32(seen.get(data)), ...u32(data.length));
  }
  const head = [
    ...u32(start + body.length), 0, 0, 0, 0, 2, 0x10, 0, 0, ...text('mntrRGB XYZ '),
    ...[2026, 1, 1, 0, 0, 0].flatMap(u16), ...text('acsp'), ...new Array(28).fill(0), ...s15(0.9642), ...s15(1), ...s15(0.82491),
  ];
  while (head.length < 128) head.push(0);
  made = new Uint8Array([...head, ...table, ...body]);
  return made;
}
