// abrir scan 3D (core/scanFile.js): cada formato lido de um arquivo montado aqui
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitGlb, readGltf, readPly, readSplat, readXyz, readObj, SCAN_FILES } from '../src/core/scanFile.js';
import { gather } from '../src/modules/object-3d/live.js';

function glb(json, bin) {
  const pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, c)]);
  const j = pad(Buffer.from(JSON.stringify(json)), 32);
  const b = pad(Buffer.from(bin), 0);
  const u = (...v) => Buffer.from(Uint32Array.from(v).buffer);
  const all = Buffer.concat([u(0x46546c67, 2, 28 + j.length + b.length), u(j.length, 0x4e4f534a), j, u(b.length, 0x004e4942), b]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
}
const F = (...v) => Buffer.from(Float32Array.from(v).buffer);

test('GLB: malha no lugar da cena, índice, cor por vértice e tinta', () => {
  const bin = Buffer.concat([F(0, 0, 0, 1, 0, 0, 0, 1, 0), Buffer.from(Uint16Array.from([0, 1, 2, 0]).buffer), Buffer.from([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255])]);
  const json = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ translation: [10, 0, 0], children: [1] }, { mesh: 0, scale: [2, 2, 2], rotation: [0, 0, Math.SQRT1_2, Math.SQRT1_2] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, COLOR_0: 2 }, indices: 1, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 1] } }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }, { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' }, { bufferView: 2, componentType: 5121, normalized: true, count: 3, type: 'VEC4' }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 6 }, { buffer: 0, byteOffset: 44, byteLength: 12 }],
    buffers: [{ byteLength: bin.length }],
  };
  const { json: j, bin: b } = splitGlb(glb(json, bin));
  const { parts } = readGltf(j, [b]);
  assert.equal(parts.length, 1);
  // gira 90° em Z, dobra e anda 10: (1,0,0) → (10,2,0)
  assert.deepEqual([...parts[0].pos].map((v) => Math.round(v * 1e4) / 1e4 + 0), [10, 0, 0, 10, 2, 0, 8, 0, 0]);
  assert.deepEqual([...parts[0].index], [0, 1, 2]);
  assert.deepEqual([...parts[0].col.slice(0, 3)], [255, 0, 0]);
  assert.deepEqual(parts[0].tint, [255, 0, 0]);
  assert.throws(() => readGltf({ ...json, extensionsRequired: ['KHR_draco_mesh_compression'] }, [bin]), { code: 'scan_packed' });
  assert.throws(() => splitGlb(new ArrayBuffer(40)), { code: 'scan_bad' });
});

const ab = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
test('PLY: texto com malha, binário com cor e splat', () => {
  const txt = 'ply\nformat ascii 1.0\nelement vertex 4\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n0 0 0 255 0 0\n1 0 0 0 255 0\n1 1 0 0 0 255\n0 1 0 9 9 9\n4 0 1 2 3\n';
  const a = readPly(ab(Buffer.from(txt)));
  assert.deepEqual([...a.parts[0].index], [0, 1, 2, 0, 2, 3]);
  assert.deepEqual([...a.parts[0].col.slice(3, 6)], [0, 255, 0]);
  const head = Buffer.from('ply\nformat binary_little_endian 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n');
  const b = readPly(ab(Buffer.concat([head, F(1, 2, 3), Buffer.from([10, 20, 30]), F(4, 5, 6), Buffer.from([40, 50, 60])])));
  assert.deepEqual([...b.points.pos], [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...b.points.col], [10, 20, 30, 40, 50, 60]);
  const sp = Buffer.from('ply\nformat binary_little_endian 1.0\nelement vertex 2\n' + ['x', 'y', 'z', 'f_dc_0', 'f_dc_1', 'f_dc_2', 'opacity'].map((k) => `property float ${k}\n`).join('') + 'end_header\n');
  const c = readPly(ab(Buffer.concat([sp, F(1, 1, 1, 0, 0, 0, 5), F(2, 2, 2, 0, 0, 0, -9)])));
  assert.equal(c.points.pos.length, 3); // a mancha transparente sai
  assert.equal(c.points.splat, true);
  assert.equal(c.points.col[0], 127);
});

test('SPLAT, XYZ e OBJ com cor; tipo desconhecido fica de fora', () => {
  const s = Buffer.concat([F(1, 2, 3, 0.1, 0.1, 0.1), Buffer.from([200, 100, 50, 255, 128, 128, 128, 128])]);
  const a = readSplat(ab(s));
  assert.deepEqual([[...a.points.pos], [...a.points.col]], [[1, 2, 3], [200, 100, 50]]);
  assert.deepEqual([...readXyz('0 0 1 255 0 0\n\n1 0 1 0 0 255').points.col], [255, 0, 0, 0, 0, 255]);
  assert.equal(readXyz('# nota\n1 2 3\n').points.col, null);
  const o = readObj('v 0 0 0 1 0 0\nv 1 0 0 0 1 0\nv 0 1 0 0 0 1\nvt 0 0\nvt 1 0\nvt 0 1\nusemtl a\nf 1/1 2/2 3/3\n', 'newmtl a\nmap_Kd pasta/foto.jpg');
  assert.equal(o.parts[0].image, 'foto.jpg');
  assert.deepEqual([...o.parts[0].col], [255, 0, 0, 0, 255, 0, 0, 0, 255]);
  assert.deepEqual([...o.parts[0].uv], [0, 1, 1, 1, 0, 0]);
  assert.ok(SCAN_FILES.test('sala.GLB') && !SCAN_FILES.test('sala.usdz'));
});

test('ao vivo: cada leitura vira ponto na distância certa, sem repetir lugar', () => {
  // lente de 90°, celular em (0, 1, 0) olhando pra frente, parede a 2 m
  globalThis.DOMMatrix ??= class {
    constructor(m) { this.m = m; }
    inverse() {
      const [a, , , , , b] = this.m;
      const [c, d] = [this.m[10], this.m[14]];
      return { toFloat32Array: () => Float32Array.from([1 / a, 0, 0, 0, 0, 1 / b, 0, 0, 0, 0, 0, 1 / d, 0, 0, -1, c / d]) };
    }
  };
  const [n0, f0] = [0.1, 100];
  const P = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -(f0 + n0) / (f0 - n0), -1, 0, 0, (-2 * f0 * n0) / (f0 - n0), 0];
  const box = { pos: new Float32Array(30000 * 3), tone: new Float32Array(30000), seen: new Set(), n: 0 };
  const view = { projectionMatrix: P, transform: { matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1] } };
  const n = gather({ getDepthInMeters: () => 2 }, view, box);
  assert.ok(n > 2000);
  let wide = 0;
  for (let i = 0; i < n; i++) {
    assert.ok(Math.abs(box.pos[i * 3 + 2] + 2) < 1e-3);
    wide = Math.max(wide, Math.abs(box.pos[i * 3]));
  }
  assert.ok(wide > 1.9 && wide < 2.01, String(wide));
  assert.equal(gather({ getDepthInMeters: () => 2 }, view, { ...box, n }), n);
});

test('preset de scan: vem limpo de um link, e campo estranho não passa', async () => {
  const { BUILTIN_PRESETS, applyPreset } = await import('../src/modules/object-3d/presets.js');
  const scans = BUILTIN_PRESETS.filter((p) => p.preset.state.shape === 'scan');
  assert.equal(scans.length, 7);
  const S = { shape: 'rubik', scanLook: 'points', scanN: 60, scanHigh: 1, scanShape: 'disc', faces: [], palette: {} };
  applyPreset({ v: 1, pattern: scans[0].preset.pattern, state: { shape: 'scan', scanLook: 'foguete', scanN: 9999999, scanHigh: -3, scanShape: '__proto__' } }, S, {}, { hasObj: false });
  assert.equal(S.shape, 'scan');
  assert.equal(S.scanLook, 'points');
  assert.ok(S.scanN <= 200 && S.scanHigh >= 0);
  assert.equal(S.scanShape, 'disc');
});
test('modelo de uma cor só não cai no preto', async () => {
  const { exposure } = await import('../src/modules/object-3d/scan.js');
  for (const v of [0.05, 0.2, 0.36, 0.7, 0.95]) {
    const [lo, hi, lift] = exposure(v, v, v);
    const at = ((v - lo) / (hi - lo)) ** lift;
    assert.ok(at > 0.45 && at < 0.65, `${v} → ${at}`);
  }
  // foto normal, bem aberta: chão e teto são os dela
  const [lo, hi] = exposure(0.02, 0.4, 0.96);
  assert.deepEqual([lo, +hi.toFixed(2)], [0.02, 0.96]);
});
