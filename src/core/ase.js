// Paleta .ase, a do Illustrator, do Photoshop e do InDesign.
export function aseFile(colors, name = 'Kata') {
  const b = [];
  const num = (v, n) => { for (let i = n - 1; i >= 0; i--) b.push((v >>> (i * 8)) & 255); };
  const text = (s) => { num(s.length + 1, 2); for (const c of s.split('')) num(c.charCodeAt(0), 2); num(0, 2); };
  const float = (v) => {
    const f = new DataView(new ArrayBuffer(4));
    f.setFloat32(0, v);
    b.push(...new Uint8Array(f.buffer));
  };
  b.push(...[...'ASEF'].map((c) => c.charCodeAt(0)));
  num(1, 2); num(0, 2); num(colors.length + 2, 4);
  num(0xc001, 2); num(2 + (name.length + 1) * 2, 4); text(name);
  for (const hex of colors) {
    num(1, 2);
    num(2 + (hex.length + 1) * 2 + 4 + 12 + 2, 4);
    text(hex);
    b.push(...[...'RGB '].map((c) => c.charCodeAt(0)));
    for (const i of [1, 3, 5]) float(parseInt(hex.slice(i, i + 2), 16) / 255);
    num(0, 2);
  }
  num(0xc002, 2); num(0, 4);
  return Uint8Array.from(b);
}
