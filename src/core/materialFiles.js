// Os arquivos do material: altura em 16 bits, o .glb pronto e o .zip.
import { crc32, zipFiles } from './zip.js';

const deflate = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

/** Cinza de 16 bits: com 8, a altura sai em degraus quando o 3D levanta a malha. */
export async function png16(z, w, h) {
  const row = w * 2 + 1;
  const raw = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) {
    raw[y * row] = 2; // guarda a diferença pra linha de cima: arquivo menor
    for (let x = 0; x < w; x++) {
      const v = Math.round(Math.min(1, Math.max(0, z[y * w + x])) * 65535);
      const u = y ? Math.round(Math.min(1, Math.max(0, z[(y - 1) * w + x])) * 65535) : 0;
      raw[y * row + 1 + x * 2] = (v >> 8) - (u >> 8);
      raw[y * row + 2 + x * 2] = (v & 255) - (u & 255);
    }
  }
  const chunk = (name, data) => {
    const b = new Uint8Array(12 + data.length);
    const v = new DataView(b.buffer);
    v.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) b[4 + i] = name.charCodeAt(i);
    b.set(data, 8);
    v.setUint32(8 + data.length, crc32(b.subarray(4, 8 + data.length)));
    return b;
  };
  const head = new Uint8Array(13);
  const hv = new DataView(head.buffer);
  hv.setUint32(0, w);
  hv.setUint32(4, h);
  head[8] = 16;
  return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', await deflate(raw)), chunk('IEND', new Uint8Array(0))], { type: 'image/png' });
}

/** Uma placa com o material aplicado: abre pronta no Blender, no Windows e nos motores de jogo. */
export async function glbOf({ color, normal, orm, w, h, name = 'Kata', repeat = 1 }) {
  const a = w / h;
  const X = Math.min(1, a);
  const Y = Math.min(1, 1 / a);
  const n = repeat;
  const pos = new Float32Array([-X, -Y, 0, X, -Y, 0, X, Y, 0, -X, Y, 0]);
  const nor = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const tan = new Float32Array([1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1]);
  const uv = new Float32Array([0, n, n, n, n, 0, 0, 0]);
  const idx = new Uint16Array([0, 1, 2, 0, 2, 3]);
  const parts = [pos, nor, tan, uv, idx, ...(await Promise.all([color, normal, orm].map((b) => b.arrayBuffer())))].map((p) => (p instanceof ArrayBuffer ? new Uint8Array(p) : new Uint8Array(p.buffer)));
  let at = 0;
  const views = parts.map((p, i) => {
    const v = { buffer: 0, byteOffset: at, byteLength: p.length, ...(i < 4 ? { target: 34962 } : i === 4 ? { target: 34963 } : {}) };
    at += (p.length + 3) & ~3;
    return v;
  });
  const json = {
    asset: { version: '2.0', generator: 'Kata' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TANGENT: 2, TEXCOORD_0: 3 }, indices: 4, material: 0 }] }],
    materials: [{ name, doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 2 } }, normalTexture: { index: 1 }, occlusionTexture: { index: 2 } }],
    textures: [0, 1, 2].map((source) => ({ source, sampler: 0 })),
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    images: ['BaseColor', 'Normal', 'ORM'].map((k, i) => ({ name: `${name}_${k}`, mimeType: 'image/png', bufferView: 5 + i })),
    accessors: [
      { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3', min: [-X, -Y, 0], max: [X, Y, 0] },
      { bufferView: 1, componentType: 5126, count: 4, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: 4, type: 'VEC4' },
      { bufferView: 3, componentType: 5126, count: 4, type: 'VEC2' },
      { bufferView: 4, componentType: 5123, count: 6, type: 'SCALAR' },
    ],
    bufferViews: views,
    buffers: [{ byteLength: at }],
  };
  let text = new TextEncoder().encode(JSON.stringify(json));
  const pad = (4 - (text.length % 4)) % 4;
  text = new Uint8Array([...text, ...new Array(pad).fill(32)]);
  const out = new Uint8Array(28 + text.length + at);
  const v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true);
  v.setUint32(4, 2, true);
  v.setUint32(8, out.length, true);
  v.setUint32(12, text.length, true);
  v.setUint32(16, 0x4e4f534a, true);
  out.set(text, 20);
  v.setUint32(20 + text.length, at, true);
  v.setUint32(24 + text.length, 0x004e4942, true);
  parts.forEach((p, i) => out.set(p, 28 + text.length + views[i].byteOffset));
  return new Blob([out], { type: 'model/gltf-binary' });
}
export { zipFiles };
