// Abre scan e modelo 3D feito fora: GLB, GLTF, PLY (malha, pontos ou splat),
// SPLAT, OBJ, STL e listas de pontos (XYZ, PTS). Tudo aqui no aparelho.
// Sai { parts } (malha: pos, index, uv, col, nor, image) ou { points }.
// Cor sempre em sRGB, 0 a 255. Sem three.js, pra dar pra testar sozinho.

const err = (code) => Object.assign(new Error(code), { code });
const toS = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(Math.min(1, v), 1 / 2.4) - 0.055));
import { unzipFiles } from './unzip.js';
export const SCAN_FILES = /\.(glb|gltf|ply|splat|spz|obj|stl|xyz|pts|zip)$/i;

// ---- glTF ----
const KIND = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function splitGlb(buf) {
  const v = new DataView(buf);
  if (buf.byteLength < 20 || v.getUint32(0, true) !== 0x46546c67) throw err('scan_bad');
  let json = null;
  let bin = null;
  for (let at = 12; at + 8 <= buf.byteLength; ) {
    const n = v.getUint32(at, true);
    const type = v.getUint32(at + 4, true);
    const bytes = new Uint8Array(buf, at + 8, Math.min(n, buf.byteLength - at - 8));
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(bytes));
    else if (type === 0x004e4942 && !bin) bin = bytes;
    at += 8 + n;
  }
  if (!json) throw err('scan_bad');
  return { json, bin };
}

function accessor(json, bufs, i) {
  const a = json.accessors[i];
  const w = WIDTH[a.type];
  const [T, top] = KIND[a.componentType];
  const out = new (a.normalized || T === Float32Array ? Float32Array : T)(a.count * w);
  if (a.bufferView == null) return out;
  const bv = json.bufferViews[a.bufferView];
  const src = bufs[bv.buffer];
  if (!src) throw err('scan_missing');
  const size = T.BYTES_PER_ELEMENT;
  const step = bv.byteStride || size * w;
  const at0 = src.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0);
  if (at0 + step * (a.count - 1) + size * w > src.buffer.byteLength) throw err('scan_bad');
  const div = a.normalized ? top : 1;
  if (step === size * w && at0 % size === 0 && div === 1) {
    out.set(new T(src.buffer, at0, a.count * w));
    return out;
  }
  const dv = new DataView(src.buffer);
  const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
  for (let k = 0; k < a.count; k++) for (let c = 0; c < w; c++) out[k * w + c] = dv[get](at0 + k * step + c * size, true) / div;
  return out;
}

const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
function local(n) {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1];
  const [a, b, c] = n.scale || [1, 1, 1];
  const [tx, ty, tz] = n.translation || [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0,
    2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0,
    2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0,
    tx, ty, tz, 1,
  ];
}

/** glTF já lido + os pedaços binários → malhas no lugar certo da cena. */
export function readGltf(json, bufs) {
  const need = json.extensionsRequired || [];
  if (need.some((k) => /draco|meshopt/i.test(k))) throw err('scan_packed');
  const parts = [];
  const cloud = { pos: [], col: [] };
  const walk = (i, up, deep) => {
    if (deep > 64) return;
    const node = json.nodes[i];
    const M = mul(up, local(node));
    for (const pr of node.mesh != null ? json.meshes[node.mesh].primitives : []) {
      const mode = pr.mode ?? 4;
      if ((mode !== 4 && mode !== 0) || pr.attributes?.POSITION == null) continue;
      const raw = accessor(json, bufs, pr.attributes.POSITION);
      const pos = new Float32Array(raw.length);
      for (let k = 0; k < raw.length; k += 3) for (let r = 0; r < 3; r++) pos[k + r] = M[r] * raw[k] + M[4 + r] * raw[k + 1] + M[8 + r] * raw[k + 2] + M[12 + r];
      const mat = json.materials?.[pr.material] || {};
      const pbr = mat.pbrMetallicRoughness || {};
      const f = pbr.baseColorFactor || [1, 1, 1, 1];
      let col = null;
      if (pr.attributes.COLOR_0 != null) {
        const a = json.accessors[pr.attributes.COLOR_0];
        const c = accessor(json, bufs, pr.attributes.COLOR_0);
        const w = WIDTH[a.type];
        // byte cru sem "normalized" também aparece por aí
        const k0 = !a.normalized && a.componentType === 5121 ? 1 / 255 : 1;
        col = new Uint8Array((pos.length / 3) * 3);
        for (let k = 0; k < pos.length / 3; k++) for (let r = 0; r < 3; r++) col[k * 3 + r] = toS(c[k * w + r] * k0);
      }
      if (mode === 0) {
        cloud.pos.push(pos);
        cloud.col.push(col);
        continue;
      }
      const tex = pbr.baseColorTexture;
      const image = tex ? json.textures?.[tex.index]?.source ?? json.textures?.[tex.index]?.extensions?.EXT_texture_webp?.source ?? null : null;
      let uv = tex && pr.attributes[`TEXCOORD_${tex.texCoord || 0}`] != null ? accessor(json, bufs, pr.attributes[`TEXCOORD_${tex.texCoord || 0}`]) : null;
      const tt = tex?.extensions?.KHR_texture_transform;
      if (uv && tt) {
        const [ox, oy] = tt.offset || [0, 0];
        const [sx, sy] = tt.scale || [1, 1];
        const co = Math.cos(tt.rotation || 0);
        const si = Math.sin(tt.rotation || 0);
        uv = Float32Array.from(uv, (_, k) => (k % 2 ? oy - si * uv[k - 1] * sx + co * uv[k] * sy : ox + co * uv[k] * sx + si * uv[k + 1] * sy));
      }
      const index = pr.indices != null ? Uint32Array.from(accessor(json, bufs, pr.indices)) : null;
      parts.push({ pos, index, uv, col, tint: [toS(f[0]), toS(f[1]), toS(f[2])], image: uv && image != null ? image : null });
    }
    for (const c of node.children || []) walk(c, M, deep + 1);
  };
  const scene = json.scenes?.[json.scene || 0];
  const kids = new Set((json.nodes || []).flatMap((n) => n.children || []));
  for (const i of scene?.nodes || (json.nodes || []).map((_, k) => k).filter((k) => !kids.has(k))) walk(i, I4, 0);
  if (!parts.length && cloud.pos.length) {
    const pos = joined(cloud.pos, Float32Array);
    return { points: { pos, col: cloud.col.every(Boolean) ? joined(cloud.col, Uint8Array) : null } };
  }
  if (!parts.length) throw err('scan_empty');
  return { parts };
}
function joined(list, T) {
  const out = new T(list.reduce((n, x) => n + x.length, 0));
  let at = 0;
  for (const x of list) {
    out.set(x, at);
    at += x.length;
  }
  return out;
}

const dataUri = (uri) => {
  const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(uri);
  if (!m) return null;
  const s = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
  return { type: m[1], bytes: Uint8Array.from(s, (c) => c.charCodeAt(0)) };
};

// ---- PLY ----
const PLY_T = { char: ['getInt8', 1], int8: ['getInt8', 1], uchar: ['getUint8', 1], uint8: ['getUint8', 1], short: ['getInt16', 2], int16: ['getInt16', 2], ushort: ['getUint16', 2], uint16: ['getUint16', 2], int: ['getInt32', 4], int32: ['getInt32', 4], uint: ['getUint32', 4], uint32: ['getUint32', 4], float: ['getFloat32', 4], float32: ['getFloat32', 4], double: ['getFloat64', 8], float64: ['getFloat64', 8] };
export function readPly(buf) {
  const head = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, Math.min(buf.byteLength, 65536)));
  const end = /end_header\r?\n/.exec(head);
  if (!/^ply/.test(head) || !end) throw err('scan_bad');
  let form = 'ascii';
  const els = [];
  for (const line of head.slice(0, end.index).split(/\r?\n/)) {
    const w = line.trim().split(/\s+/);
    if (w[0] === 'format') form = w[1];
    else if (w[0] === 'element') els.push({ name: w[1], n: +w[2], props: [] });
    else if (w[0] === 'property' && els.length) els.at(-1).props.push(w[1] === 'list' ? { list: [w[2], w[3]], name: w[4] } : { type: w[1], name: w[2] });
  }
  const bodyAt = end.index + end[0].length;
  const V = els.find((e) => e.name === 'vertex');
  if (!V || !(V.n > 0)) throw err('scan_empty');
  const at = (...names) => V.props.findIndex((p) => names.includes(p.name));
  const P = [at('x'), at('y'), at('z')];
  if (P.some((i) => i < 0)) throw err('scan_bad');
  const C = [at('red', 'r', 'diffuse_red'), at('green', 'g', 'diffuse_green'), at('blue', 'b', 'diffuse_blue')];
  const N = [at('nx'), at('ny'), at('nz')];
  const G = [at('f_dc_0'), at('f_dc_1'), at('f_dc_2')]; // gaussian splat
  const O = at('opacity');
  const splat = G.every((i) => i >= 0);
  const hasCol = splat || C.every((i) => i >= 0);
  const pos = new Float32Array(V.n * 3);
  const col = hasCol ? new Uint8Array(V.n * 3) : null;
  const nor = !splat && N.every((i) => i >= 0) ? new Float32Array(V.n * 3) : null;
  const byte = hasCol && !splat && /float|double/.test(V.props[C[0]].type) ? 255 : 1;
  const tris = [];
  let kept = 0;
  const vertex = (r) => {
    if (splat && O >= 0 && 1 / (1 + Math.exp(-r[O])) < 0.25) return; // névoa quase transparente
    if (!P.every((i) => Number.isFinite(r[i]))) return;
    for (let k = 0; k < 3; k++) {
      pos[kept * 3 + k] = r[P[k]];
      if (splat) col[kept * 3 + k] = Math.max(0, Math.min(255, (0.5 + 0.28209479 * r[G[k]]) * 255));
      else if (col) col[kept * 3 + k] = Math.max(0, Math.min(255, r[C[k]] * byte));
      if (nor) nor[kept * 3 + k] = r[N[k]];
    }
    kept++;
  };
  const face = (list) => {
    for (let k = 2; k < list.length; k++) tris.push(list[0], list[k - 1], list[k]);
  };
  if (form === 'ascii') {
    const lines = new TextDecoder().decode(new Uint8Array(buf, bodyAt)).split(/\r?\n/);
    let i = 0;
    for (const e of els)
      for (let k = 0; k < e.n && i < lines.length; k++) {
        const w = lines[i++].trim().split(/\s+/).map(Number);
        if (e === V) vertex(w);
        else if (e.name === 'face') face(w.slice(1, 1 + w[0]));
      }
  } else {
    const dv = new DataView(buf, bodyAt);
    const le = form !== 'binary_big_endian';
    let p = 0;
    try {
      for (const e of els) {
        const r = new Float64Array(e.props.length);
        const get = e.props.map((q) => (q.list ? null : PLY_T[q.type]));
        for (let k = 0; k < e.n; k++) {
          for (let q = 0; q < e.props.length; q++) {
            if (get[q]) {
              r[q] = dv[get[q][0]](p, le);
              p += get[q][1];
              continue;
            }
            const [ct, it] = e.props[q].list.map((t) => PLY_T[t]);
            const n = dv[ct[0]](p, le);
            p += ct[1];
            const list = [];
            for (let j = 0; j < n; j++, p += it[1]) list.push(dv[it[0]](p, le));
            if (e.name === 'face' && /vertex_ind/.test(e.props[q].name)) face(list);
          }
          if (e === V) vertex(r);
        }
      }
    } catch (x) {
      if (!kept) throw err('scan_bad'); // cortado no meio: fica o que deu pra ler
    }
  }
  if (!kept) throw err('scan_empty');
  const cut = (a) => (a && kept < V.n ? a.slice(0, kept * 3) : a);
  if (tris.length && kept === V.n) return { parts: [{ pos, index: Uint32Array.from(tris.filter((v) => v >= 0)), uv: null, col, nor, tint: [255, 255, 255], image: null }] };
  return { points: { pos: cut(pos), col: cut(col), nor: cut(nor), splat } };
}

// ---- .splat: 32 bytes por mancha ----
export function readSplat(buf) {
  const n = Math.floor(buf.byteLength / 32);
  if (!n) throw err('scan_empty');
  const dv = new DataView(buf);
  const pos = new Float32Array(n * 3);
  const col = new Uint8Array(n * 3);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const at = i * 32;
    if (dv.getUint8(at + 27) < 64) continue;
    for (let c = 0; c < 3; c++) {
      pos[k * 3 + c] = dv.getFloat32(at + c * 4, true);
      col[k * 3 + c] = dv.getUint8(at + 24 + c);
    }
    if (Number.isFinite(pos[k * 3] + pos[k * 3 + 1] + pos[k * 3 + 2])) k++;
  }
  if (!k) throw err('scan_empty');
  return { points: { pos: pos.slice(0, k * 3), col: col.slice(0, k * 3), splat: true } };
}

// ---- lista de pontos em texto: x y z [luz] [r g b] ----
// ---- .spz: as manchas do Scaniverse, compactadas (versões 2 e 3) ----
export async function readSpz(buf) {
  const raw = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().catch(() => null);
  if (!raw || raw.byteLength < 16) throw err('scan_other');
  const v = new DataView(raw);
  const version = v.getUint32(4, true);
  if (v.getUint32(0, true) !== 0x5053474e || version < 2 || version > 3) throw err('scan_other');
  const n = v.getUint32(8, true);
  const unit = 1 / (1 << v.getUint8(13));
  if (16 + n * 13 > raw.byteLength) throw err('scan_bad');
  const b = new Uint8Array(raw, 16);
  const pos = new Float32Array(n * 3);
  const col = new Uint8Array(n * 3);
  let k = 0;
  for (let i = 0; i < n; i++) {
    if (b[n * 9 + i] < 64) continue; // névoa quase transparente
    for (let c = 0; c < 3; c++) {
      const at = i * 9 + c * 3;
      pos[k * 3 + c] = (((b[at] | (b[at + 1] << 8) | (b[at + 2] << 16)) << 8) >> 8) * unit;
      const dc = (b[n * 10 + i * 3 + c] / 255 - 0.5) / 0.15;
      col[k * 3 + c] = Math.max(0, Math.min(255, (0.5 + 0.28209479 * dc) * 255));
    }
    k++;
  }
  if (!k) throw err('scan_empty');
  return { points: { pos: pos.slice(0, k * 3), col: col.slice(0, k * 3) } };
}

export function readXyz(text) {
  const pos = [];
  const col = [];
  let color = true;
  for (const line of text.split(/\r?\n/)) {
    const w = line.trim().split(/[\s,;]+/).map(Number);
    if (w.length < 3 || w.slice(0, 3).some((v) => !Number.isFinite(v))) continue;
    pos.push(w[0], w[1], w[2]);
    const c = w.length >= 7 ? w.slice(4, 7) : w.length === 6 ? w.slice(3, 6) : null;
    if (c && c.every((v) => v >= 0 && v <= 255)) col.push(...c);
    else color = false;
  }
  if (!pos.length) throw err('scan_empty');
  return { points: { pos: Float32Array.from(pos), col: color && col.length ? Uint8Array.from(col) : null } };
}

// ---- OBJ: só o que um scan tem (v com cor, vt, f). As texturas vêm do .mtl ----
export function readObj(text, mtl = '') {
  const v = [];
  const c = [];
  const t = [];
  const groups = new Map();
  let cur = '';
  const maps = {};
  let mk = '';
  for (const line of mtl.split(/\r?\n/)) {
    const w = line.trim().split(/\s+/);
    if (w[0] === 'newmtl') mk = w.slice(1).join(' ');
    else if (/^map_kd$/i.test(w[0])) maps[mk] = w.at(-1).split(/[\\/]/).at(-1);
  }
  for (const line of text.split(/\r?\n/)) {
    const w = line.trim().split(/\s+/);
    if (w[0] === 'v') {
      v.push(+w[1], +w[2], +w[3]);
      if (w.length >= 7) c.push(+w[4], +w[5], +w[6]);
    } else if (w[0] === 'vt') t.push(+w[1], 1 - +w[2]);
    else if (w[0] === 'usemtl') cur = w.slice(1).join(' ');
    else if (w[0] === 'f') {
      if (!groups.has(cur)) groups.set(cur, []);
      const g = groups.get(cur);
      const id = w.slice(1).map((s) => s.split('/').map(Number));
      for (let k = 2; k < id.length; k++) g.push(id[0], id[k - 1], id[k]);
    }
  }
  if (!v.length) throw err('scan_empty');
  const nv = v.length / 3;
  const top = c.length === v.length ? (c.reduce((m, x) => Math.max(m, x), 0) > 1.001 ? 1 : 255) : 0;
  if (![...groups.values()].some((g) => g.length)) return { points: { pos: Float32Array.from(v), col: top ? Uint8Array.from(c, (x) => x * top) : null } };
  const parts = [];
  for (const [name, g] of groups) {
    const pos = new Float32Array(g.length * 3);
    const uv = t.length ? new Float32Array(g.length * 2) : null;
    const col = top ? new Uint8Array(g.length * 3) : null;
    g.forEach(([a, b], i) => {
      const p = a < 0 ? nv + a : a - 1;
      const q = b < 0 ? t.length / 2 + b : (b || 1) - 1;
      for (let k = 0; k < 3; k++) {
        pos[i * 3 + k] = v[p * 3 + k];
        if (col) col[i * 3 + k] = c[p * 3 + k] * top;
      }
      if (uv) {
        uv[i * 2] = t[q * 2] || 0;
        uv[i * 2 + 1] = t[q * 2 + 1] || 0;
      }
    });
    parts.push({ pos, index: null, uv, col, tint: [255, 255, 255], image: uv && maps[name] ? maps[name] : null });
  }
  return { parts };
}

async function pixels(blob) {
  // o maior lado fica em 2048: sobra pra cor de cada ponto
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none' }).catch(() => null);
  if (!bmp) return null;
  const k = Math.min(1, 2048 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(bmp.width * k));
  cv.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
  bmp.close();
  return { canvas: cv, w: cv.width, h: cv.height, data: ctx.getImageData(0, 0, cv.width, cv.height).data };
}

/** Os arquivos escolhidos (o principal e o que ele usa) → o scan lido. */
export async function readScan(files) {
  let list = [...files];
  // Polycam e outros mandam o modelo e as imagens dentro de um .zip
  const pack = list.find((f) => /\.zip$/i.test(f.name));
  if (pack) {
    if (pack.size > 400e6) throw err('scan_big');
    list = [...list.filter((f) => f !== pack), ...(await unzipFiles(pack, /\.(glb|gltf|bin|ply|splat|spz|obj|mtl|xyz|pts|png|jpe?g|webp|usdz|usdc|fbx|las|laz|e57)$/i))];
  }
  const main = list.find((f) => /\.(glb|gltf|ply|splat|spz|obj|xyz|pts)$/i.test(f.name));
  if (!main) throw err(list.some((f) => /\.(usdz|usdc|fbx|las|laz|e57)$/i.test(f.name)) ? 'scan_other' : 'scan_bad');
  if (main.size > 400e6) throw err('scan_big');
  const by = (name) => list.find((f) => f.name.toLowerCase() === decodeURIComponent(name).split('/').at(-1).toLowerCase());
  const ext = main.name.split('.').at(-1).toLowerCase();
  let out;
  let images = {};
  if (ext === 'glb' || ext === 'gltf') {
    let json;
    let bin = null;
    if (ext === 'glb') ({ json, bin } = splitGlb(await main.arrayBuffer()));
    else json = JSON.parse(await main.text());
    const bufs = [];
    for (const b of json.buffers || []) {
      if (!b.uri) bufs.push(bin);
      else if (/^data:/.test(b.uri)) bufs.push(dataUri(b.uri)?.bytes);
      else {
        const f = by(b.uri);
        if (!f) throw err('scan_missing');
        bufs.push(new Uint8Array(await f.arrayBuffer()));
      }
    }
    out = readGltf(json, bufs);
    for (const id of new Set((out.parts || []).map((p) => p.image).filter((i) => i != null))) {
      const im = json.images?.[id];
      if (!im) continue;
      let blob = null;
      if (im.bufferView != null) {
        const bv = json.bufferViews[im.bufferView];
        blob = new Blob([bufs[bv.buffer].subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength)], { type: im.mimeType || 'image/png' });
      } else if (/^data:/.test(im.uri || '')) {
        const d = dataUri(im.uri);
        blob = new Blob([d.bytes], { type: d.type });
      } else if (im.uri) blob = by(im.uri) || null;
      images[id] = blob && (await pixels(blob));
    }
  } else if (ext === 'ply') out = readPly(await main.arrayBuffer());
  else if (ext === 'spz') out = await readSpz(await main.arrayBuffer());
  else if (ext === 'splat') out = readSplat(await main.arrayBuffer());
  else if (ext === 'obj') {
    const mtl = list.find((f) => /\.mtl$/i.test(f.name));
    out = readObj(await main.text(), mtl ? await mtl.text() : '');
    // um .obj com uma foto só junto: é ela, mesmo sem .mtl
    const pics = list.filter((f) => /\.(png|jpe?g|webp)$/i.test(f.name));
    for (const p of out.parts || []) {
      const f = (p.image && by(p.image)) || (p.uv && pics.length === 1 ? pics[0] : null);
      p.image = f ? f.name : null;
      if (f && !images[f.name]) images[f.name] = await pixels(f);
    }
  } else out = readXyz(await main.text());
  for (const p of out.parts || []) p.image = (p.image != null && images[p.image]) || null;
  return { ...out, name: main.name.replace(/\.\w+$/, '') };
}
