import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraAxes, project, floorHit, floorPlan, wallAt, ceilingAt, surfaces, lookPoints, sees, buildRoom } from '../src/modules/object-3d/roomScan.js';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} não é ${b}`);
const aim = (alpha, pitch) => cameraAxes({ alpha, beta: 90 + pitch, gamma: 0 });
// um cômodo de 4 × 3 m, 2,6 m de altura, celular a 1,4 m
const ROOM = [[-2, -1.5], [2, -1.5], [2, 1.5], [-2, 1.5]];
const lookAt = ([x, z], y) => aim((Math.atan2(-x, -z) * 180) / Math.PI, (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI);

test('celular em pé olha pra frente, e deitado de lado continua olhando pro mesmo lugar', () => {
  const c = aim(0, 0);
  [[c.right, [1, 0, 0]], [c.up, [0, 1, 0]], [c.fwd, [0, 0, -1]]].forEach(([a, b]) => a.forEach((v, i) => near(v, b[i])));
  // deitado pra esquerda (tela a 90°): o de cima da tela continua em cima
  const side = cameraAxes({ alpha: 90, beta: 0, gamma: -90 }, 90);
  near(side.up[1], 1);
  near(side.fwd[1], 0);
});

test('o canto do chão sai da inclinação', () => {
  for (const p of ROOM) {
    const hit = floorHit(lookAt(p, -1.4).fwd, 1.4);
    near(hit[0], p[0], 1e-6);
    near(hit[1], p[1], 1e-6);
  }
  assert.equal(floorHit(aim(0, 10).fwd, 1.4), null);
});

test('os cantos se arrumam em volta da pessoa, em qualquer ordem', () => {
  const { plan, mid } = floorPlan([ROOM[2], ROOM[0], ROOM[3], ROOM[1]]);
  assert.deepEqual(mid, [0, 0]);
  const area = Math.abs(plan.reduce((s, a, i) => s + a[0] * plan[(i + 1) % 4][1] - plan[(i + 1) % 4][0] * a[1], 0) / 2);
  near(area, 12);
  const out = floorPlan([[1, -1], [3, -1], [3, -3], [1, -3]]);
  assert.deepEqual(out.mid, [2, -2]);
});

test('parede e teto: a distância e a altura certas', () => {
  near(wallAt(ROOM, aim(0, 0).fwd), 1.5);
  near(wallAt(ROOM, aim(90, 0).fwd), 2);
  near(ceilingAt(ROOM, lookAt([0, -1.5], 1.2).fwd, 1.4), 2.6, 1e-6);
  assert.equal(ceilingAt(ROOM, aim(0, -10).fwd, 1.4), null);
});

test('cada parede sai com a cor da foto dela', async () => {
  const inks = { floor: [200, 160, 90], n: [220, 40, 30], e: [30, 90, 200], s: [240, 230, 200], w: [30, 160, 80], top: [250, 250, 250] };
  const colorAt = (d) => {
    const ts = [[d[1] < 0 ? -1.4 / d[1] : 99, 'floor'], [d[1] > 0 ? 1.2 / d[1] : 99, 'top'], [d[2] < 0 ? -1.5 / d[2] : 99, 'n'], [d[2] > 0 ? 1.5 / d[2] : 99, 's'], [d[0] > 0 ? 2 / d[0] : 99, 'e'], [d[0] < 0 ? -2 / d[0] : 99, 'w']];
    return inks[ts.sort((a, b) => a[0] - b[0])[0][1]];
  };
  const [w, h] = [54, 96];
  const f = h / 2 / Math.tan((65 / 2) * (Math.PI / 180));
  const shots = [];
  for (const pitch of [-60, -20, 20, 60]) for (let a = 0; a < 360; a += 24) {
    const cam = aim(a, pitch);
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [sx, sy] = [(x + 0.5 - w / 2) / f, (h / 2 - y - 0.5) / f];
      data.set([...colorAt([0, 1, 2].map((k) => cam.fwd[k] + cam.right[k] * sx + cam.up[k] * sy)), 255], (y * w + x) * 4);
    }
    shots.push({ cam, w, h, data });
  }
  const got = await buildRoom({ corners: ROOM, tall: 1.4, high: 2.6, shots, name: 'x' });
  assert.equal(got.parts.length, 6);
  const seen = got.parts.map((p) => {
    const { w: W, h: H, data } = p.image;
    const at = ((H >> 1) * W + (W >> 1)) * 4;
    return [data[at], data[at + 1], data[at + 2]].join();
  });
  assert.equal(seen[0], inks.floor.join());
  assert.equal(seen.at(-1), inks.top.join());
  assert.deepEqual(new Set(seen.slice(1, 5)), new Set([inks.n, inks.e, inks.s, inks.w].map((c) => c.join())));
  const spots = lookPoints(surfaces(floorPlan(ROOM), 1.4, 2.6));
  const share = spots.filter((p) => shots.some((q) => sees(q.cam, p, w, h))).length / spots.length;
  assert.ok(share > 0.85, `viu só ${share}`);
  for (const p of got.parts) for (const v of p.pos) assert.ok(Number.isFinite(v));
});

test('toda superfície olha pra dentro do cômodo', () => {
  for (const s of surfaces(floorPlan(ROOM), 1.4, 2.6))
    for (let i = 0; i < s.pos.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((k) => s.pos.slice(i + k, i + k + 3));
      const [u, v] = [b, c].map((p) => p.map((x, k) => x - a[k]));
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const mid = a.map((x, k) => (x + b[k] + c[k]) / 3);
      assert.ok(n[0] * mid[0] + n[1] * (mid[1] + 0.1) + n[2] * mid[2] < 0);
    }
});
