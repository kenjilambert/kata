// Salva o scan feito aqui em GLB, com a foto das paredes: abre de novo no Kata,
// no Blender ou em qualquer visor 3D.
const pad4 = (n) => (n + 3) & ~3;

/** a foto de cada parte vira JPEG; devolve os bytes. */
async function jpegOf({ w, h, data }) {
  const c = document.createElement('canvas');
  [c.width, c.height] = [w, h];
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
  return new Uint8Array(await blob.arrayBuffer());
}

/** partes (pos, uv, image) ou pontos (pos, col) → GLB. `encode` troca o JPEG nos testes. */
export async function scanGlb({ parts, points, name = 'scan' }, encode = jpegOf) {
  const bins = [];
  const views = [];
  const accessors = [];
  let at = 0;
  const put = (arr, target) => {
    const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    views.push({ buffer: 0, byteOffset: at, byteLength: b.length, ...(target ? { target } : {}) });
    bins.push([at, b]);
    at = pad4(at + b.length);
    return views.length - 1;
  };
  const acc = (arr, type, extra = {}) => {
    const w = { VEC2: 2, VEC3: 3, VEC4: 4, SCALAR: 1 }[type];
    const kind = arr instanceof Float32Array ? 5126 : arr instanceof Uint8Array ? 5121 : 5125;
    accessors.push({ bufferView: put(arr, type === 'SCALAR' ? 34963 : 34962), componentType: kind, count: arr.length / w, type, ...extra });
    return accessors.length - 1;
  };
  const box = (pos) => {
    const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    pos.forEach((v, i) => ((min[i % 3] = Math.min(min[i % 3], v)), (max[i % 3] = Math.max(max[i % 3], v))));
    return { min, max };
  };
  const [primitives, materials, images] = [[], [], []];
  const flat = { KHR_materials_unlit: {} };
  for (const p of parts || []) {
    const attributes = { POSITION: acc(p.pos, 'VEC3', box(p.pos)) };
    const m = { doubleSided: true, extensions: flat, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } };
    if (p.uv && p.image) {
      attributes.TEXCOORD_0 = acc(p.uv, 'VEC2');
      images.push({ mimeType: 'image/jpeg', bufferView: put(await encode(p.image)) });
      m.pbrMetallicRoughness.baseColorTexture = { index: images.length - 1 };
    }
    primitives.push({ attributes, material: materials.push(m) - 1, ...(p.index ? { indices: acc(Uint32Array.from(p.index), 'SCALAR') } : {}) });
  }
  if (points) {
    const attributes = { POSITION: acc(points.pos, 'VEC3', box(points.pos)) };
    if (points.col) {
      const n = points.pos.length / 3;
      const four = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) four.set([points.col[i * 3], points.col[i * 3 + 1], points.col[i * 3 + 2], 255], i * 4);
      attributes.COLOR_0 = acc(four, 'VEC4', { normalized: true });
    }
    primitives.push({ attributes, mode: 0 });
  }
  const json = {
    asset: { version: '2.0', generator: 'Kata' },
    extensionsUsed: materials.length ? ['KHR_materials_unlit'] : undefined,
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name }],
    meshes: [{ name, primitives }],
    ...(materials.length ? { materials } : {}),
    ...(images.length ? { images, textures: images.map((_, source) => ({ source, sampler: 0 })), samplers: [{ magFilter: 9729, minFilter: 9729, wrapS: 33071, wrapT: 33071 }] } : {}),
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: at }],
  };
  const text = new TextEncoder().encode(JSON.stringify(json));
  const n = pad4(text.length);
  const out = new Uint8Array(28 + n + at);
  out.fill(32, 20, 20 + n);
  const v = new DataView(out.buffer);
  [0x46546c67, 2, out.length, n, 0x4e4f534a].forEach((x, i) => v.setUint32(i * 4, x, true));
  out.set(text, 20);
  v.setUint32(20 + n, at, true);
  v.setUint32(24 + n, 0x004e4942, true);
  for (const [o, b] of bins) out.set(b, 28 + n + o);
  return new Blob([out], { type: 'model/gltf-binary' });
}
