// Os arquivos que o Dataviz entrega, montados byte a byte. Só conta, nada de tela.
const enc = new TextEncoder();

// ---- tabela
const cell = (v) => {
  if (v == null) return '';
  // começo de fórmula vira texto: planilha nenhuma executa o que veio de fora
  const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) && !/^-?[\d.,]+%?$/.test(v) ? "'" + v : String(v);
  return /[",\n;\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const csvOf = (t) => '\ufeff' + [t.cols.map((c) => c.name), ...t.rows].map((r) => r.map(cell).join(',')).join('\r\n');
export const jsonOf = (t) => {
  const names = [];
  for (const c of t.cols) {
    let name = String(c.name || 'col');
    for (let i = 2; names.includes(name); i++) name = `${c.name || 'col'} ${i}`;
    names.push(name);
  }
  return JSON.stringify(t.rows.map((r) => Object.fromEntries(names.map((n, i) => [n, r[i] ?? null]))), null, 1);
};

// ---- papel
export const PAPERS = { a5: [148, 210], a4: [210, 297], a3: [297, 420], a2: [420, 594], a1: [594, 841] };
/** jpg: a arte em JPEG; rgb: a cor do fundo, de 0 a 1. */
export function pdfOf({ jpg, w, h, paper, rgb }) {
  const MM = 72 / 25.4;
  const [a, b] = PAPERS[paper] || PAPERS.a3;
  const [pw, ph] = (w > h ? [b, a] : [a, b]).map((v) => v * MM);
  const k = Math.min(pw / w, ph / h);
  const [iw, ih] = [w * k, h * k];
  const f = (v) => v.toFixed(3);
  const body = enc.encode(`${rgb.map(f).join(' ')} rg 0 0 ${f(pw)} ${f(ph)} re f\nq ${f(iw)} 0 0 ${f(ih)} ${f((pw - iw) / 2)} ${f((ph - ih) / 2)} cm /I Do Q`);
  const parts = [];
  const at = [];
  let size = 0;
  const push = (d) => ((d = typeof d === 'string' ? enc.encode(d) : d), parts.push(d), (size += d.length));
  const obj = (id, head, data) => ((at[id] = size), push(`${id} 0 obj\n${head}`), data && (push('\nstream\n'), push(data), push('\nendstream')), push('\nendobj\n'));
  push('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Count 1 /Kids [3 0 R] >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(pw)} ${f(ph)}] /Contents 4 0 R /Resources << /XObject << /I 5 0 R >> >> >>`);
  obj(4, `<< /Length ${body.length} >>`, body);
  obj(5, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
  const start = size;
  push(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((i) => `${String(at[i]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

// ---- 3D
const area = (p) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0) / 2;
/** Tampa de um contorno qualquer em triângulos (corta uma orelha por vez). */
export function capOf(p) {
  const n = p.length;
  if (n < 3) return [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let round = true;
  for (let i = 0; i < n && round; i++) round = cross(p[i], p[(i + 1) % n], p[(i + 2) % n]) >= -1e-9;
  if (round) return Array.from({ length: n - 2 }, (_, i) => [0, i + 1, i + 2]);
  const left = [...p.keys()];
  const out = [];
  let stuck = 0;
  for (let i = 0; left.length > 3 && stuck <= left.length; ) {
    const m = left.length;
    const [a, b, c] = [left[(i + m - 1) % m], left[i % m], left[(i + 1) % m]];
    const ear = cross(p[a], p[b], p[c]) > 1e-9 && !left.some((k) => k !== a && k !== b && k !== c && cross(p[a], p[b], p[k]) >= 0 && cross(p[b], p[c], p[k]) >= 0 && cross(p[c], p[a], p[k]) >= 0);
    if (ear) (out.push([a, b, c]), left.splice(i % m, 1), (stuck = 0));
    else (i++, stuck++);
    i %= left.length;
  }
  if (left.length === 3) out.push([...left]);
  return out;
}
/** blocks: [{ p: contorno, h: altura, rgb: 0..1 }] → pontos, normais e cores, três a três. */
export function solidOf(blocks) {
  const pos = [];
  const nor = [];
  const col = [];
  const tri = (a, b, c, n, rgb) => {
    for (const v of [a, b, c]) (pos.push(...v), nor.push(...n), col.push(...rgb));
  };
  for (const { p: raw, h, rgb } of blocks) {
    let p = raw.filter((v, i) => Math.hypot(v[0] - raw[(i + 1) % raw.length][0], v[1] - raw[(i + 1) % raw.length][1]) > 1e-6);
    if (p.length < 3 || !(h > 0)) continue;
    if (area(p) < 0) p = [...p].reverse();
    for (const [a, b, c] of capOf(p)) {
      tri([...p[a], h], [...p[b], h], [...p[c], h], [0, 0, 1], rgb);
      tri([...p[c], 0], [...p[b], 0], [...p[a], 0], [0, 0, -1], rgb);
    }
    for (let i = 0; i < p.length; i++) {
      const [a, b] = [p[i], p[(i + 1) % p.length]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0];
      tri([...a, 0], [...b, 0], [...b, h], n, rgb);
      tri([...a, 0], [...b, h], [...a, h], n, rgb);
    }
  }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), col: Float32Array.from(col) };
}
export function glbOf({ pos, nor, col }) {
  // no glTF o de cima é o Y
  const up = (a) => {
    const o = new Float32Array(a.length);
    for (let i = 0; i < a.length; i += 3) ((o[i] = a[i]), (o[i + 1] = a[i + 2]), (o[i + 2] = -a[i + 1]));
    return o;
  };
  // cor de tela vira cor de luz
  const lin = col.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const parts = [up(pos), up(nor), lin].map((a) => new Uint8Array(a.buffer));
  const count = pos.length / 3;
  const min = [1e9, 1e9, 1e9];
  const max = [-1e9, -1e9, -1e9];
  const P = new Float32Array(parts[0].buffer);
  for (let i = 0; i < P.length; i++) ((min[i % 3] = Math.min(min[i % 3], P[i])), (max[i % 3] = Math.max(max[i % 3], P[i])));
  const size = parts[0].length;
  const json = {
    asset: { version: '2.0', generator: 'Kata' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'Kata Dataviz' }],
    meshes: [{ name: 'Kata Dataviz', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, material: 0 }] }],
    materials: [{ name: 'Kata', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.55 } }],
    accessors: [0, 1, 2].map((i) => ({ bufferView: i, componentType: 5126, count, type: 'VEC3', ...(i ? {} : { min, max }) })),
    bufferViews: [0, 1, 2].map((i) => ({ buffer: 0, byteOffset: i * size, byteLength: size, target: 34962 })),
    buffers: [{ byteLength: size * 3 }],
  };
  let text = enc.encode(JSON.stringify(json));
  text = new Uint8Array([...text, ...new Array((4 - (text.length % 4)) % 4).fill(32)]);
  const out = new Uint8Array(28 + text.length + size * 3);
  const v = new DataView(out.buffer);
  [0x46546c67, 2, out.length, text.length, 0x4e4f534a].forEach((n, i) => v.setUint32(i * 4, n, true));
  out.set(text, 20);
  v.setUint32(20 + text.length, size * 3, true);
  v.setUint32(24 + text.length, 0x004e4942, true);
  parts.forEach((p, i) => out.set(p, 28 + text.length + i * size));
  return new Blob([out], { type: 'model/gltf-binary' });
}
export function stlOf({ pos, nor }) {
  const n = pos.length / 9;
  const v = new DataView(new ArrayBuffer(84 + n * 50));
  v.setUint32(80, n, true);
  for (let i = 0, at = 84; i < n; i++, at += 50) {
    for (let k = 0; k < 3; k++) v.setFloat32(at + k * 4, nor[i * 9 + k], true);
    for (let k = 0; k < 9; k++) v.setFloat32(at + 12 + k * 4, pos[i * 9 + k], true);
  }
  return new Blob([v.buffer], { type: 'model/stl' });
}
export const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** wide: a largura da peça pronta. base: a chapa embaixo de tudo. */
const holds = (p, [x, y]) => {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside;
  return inside;
};
/** Peça desenhada em cima de outra da mesma altura sobe um degrau: duas tampas no mesmo plano piscam. */
function stackUp(list, step) {
  const seen = [];
  for (const b of list) {
    const xs = b.p.map((q) => q[0]);
    const ys = b.p.map((q) => q[1]);
    const me = { b, z: b.h, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    me.mid = [(me.x0 + me.x1) / 2, (me.y0 + me.y1) / 2];
    for (const a of seen) {
      if (b.h > a.b.h + step * 0.5 || a.z > me.z + step * 0.5 || a.x0 >= me.x1 || a.x1 <= me.x0 || a.y0 >= me.y1 || a.y1 <= me.y0) continue;
      if (holds(a.b.p, me.mid) || holds(b.p, a.mid)) b.h = a.b.h + step;
    }
    seen.push(me);
    if (seen.length > 160) seen.shift();
  }
}
export function blocksOf({ list, W, H, bg }, { wide, base = 0 }) {
  const k = wide / W;
  const top = wide * 0.22;
  const out = list.map(({ p, z, color }) => ({ p: p.map(([x, y]) => [(x - W / 2) * k, (H / 2 - y) * k]), h: base + Math.max(wide * 0.004, z * top), rgb: rgbOf(color) }));
  stackUp(out, wide * 0.004);
  if (base) out.unshift({ p: [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]].map(([x, y]) => [x * k, y * k]), h: base, rgb: rgbOf(bg) });
  return out;
}

// ---- página
const safe = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function pageOf({ title, sub, source, img, ratio, bg, fg, map, table, lang, words }) {
  const rows = table.rows.slice(0, 500);
  const data = JSON.stringify(map).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="${lang === 'en' ? 'en' : 'pt-BR'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safe(title || 'Kata')}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:${bg};color:${fg};font:500 15px/1.45 "Space Grotesk",system-ui,sans-serif}
main{min-height:100vh;display:grid;place-items:center;padding:0}
figure{margin:0;position:relative;width:min(100%,calc(100vh * ${ratio.toFixed(5)}));aspect-ratio:${ratio.toFixed(5)}}
img,canvas{position:absolute;inset:0;width:100%;height:100%;display:block}canvas{pointer-events:none;image-rendering:pixelated}
#t{position:fixed;left:0;top:0;padding:9px 12px;border-radius:10px;background:${fg};color:${bg};pointer-events:none;max-width:260px;opacity:0;transition:opacity .12s}
#t b{display:block;font-size:20px;line-height:1.15}#t span{display:block;font-size:13px}
details{padding:18px 20px 40px;max-width:1100px;margin:auto}summary{cursor:pointer;padding:10px 0}table{border-collapse:collapse;width:100%;font-size:14px}td,th{text-align:left;padding:7px 12px 7px 0;border-bottom:1px solid color-mix(in srgb,${fg} 22%,transparent)}.w{overflow-x:auto}
</style></head><body><main><figure id="f"><img src="${img}" alt="${safe([title, sub, source].filter(Boolean).join('. '))}"><canvas id="c"></canvas></figure></main><div id="t" role="status"></div>
<details><summary>${safe(words.table)}</summary>${rows.length < table.rows.length ? `<p>${safe(words.more.replace('{n}', rows.length).replace('{all}', table.rows.length))}</p>` : ''}<div class="w"><table><thead><tr>${table.cols.map((c) => `<th>${safe(c.name)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${safe(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
<script>
const M=${data};const g=new Int32Array(M.cols*M.rows).fill(-1);let a=0;for(let i=0;i<M.runs.length;i+=2){g.fill(M.runs[i],a,a+M.runs[i+1]);a+=M.runs[i+1]}
const f=document.getElementById('f'),c=document.getElementById('c'),t=document.getElementById('t'),x=c.getContext('2d');c.width=M.cols;c.height=M.rows;let on=-1;
function show(i){if(i===on)return;on=i;x.clearRect(0,0,c.width,c.height);t.style.opacity=i<0?0:1;if(i<0)return;let q=0;for(let k=0;k<g.length;k++)q+=g[k]===i;x.fillStyle=q>30?${JSON.stringify(bg + '99')}:${JSON.stringify(fg)};for(let k=0;k<g.length;k++)if(q>30?g[k]!==i:g[k]===i)x.fillRect(k%M.cols,k/M.cols|0,1,1);const[n,q,v]=M.tips[i];t.replaceChildren();const b=document.createElement('b');b.textContent=v||n;t.append(b);for(const s of[v?n:'',q])if(s){const e=document.createElement('span');e.textContent=s;t.append(e)}}
function move(e){const r=f.getBoundingClientRect(),X=Math.floor((e.clientX-r.left)/r.width*M.cols),Y=Math.floor((e.clientY-r.top)/r.height*M.rows);let i=-1;for(let d=0;d<3&&i<0;d++)for(const[p,q]of[[0,0],[d,0],[-d,0],[0,d],[0,-d]]){const u=X+p,w=Y+q;if(u>=0&&w>=0&&u<M.cols&&w<M.rows&&g[w*M.cols+u]>=0){i=g[w*M.cols+u];break}}show(i);if(i>=0){const w=t.offsetWidth,h=t.offsetHeight;t.style.transform='translate('+Math.max(8,Math.min(innerWidth-w-8,e.clientX+16))+'px,'+(e.clientY-h-16<8?e.clientY+20:e.clientY-h-16)+'px)'}}
f.addEventListener('pointermove',move);f.addEventListener('pointerdown',move);f.addEventListener('pointerleave',()=>show(-1));
</script></body></html>`;
}
