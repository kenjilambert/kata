// Como cada controle de efeito aparece: o que tem liga e desliga, o que é
// ângulo, o que é matiz, o que mora embaixo de quem. Só regra, sem tela.
// Desligar guarda o valor em fx.z e põe o neutro no lugar: o desenho, o vídeo,
// os Nós e o link leem fx.v e não precisam saber de nada.
import { FX, visible } from './effects.js';

const num = (p) => p.t === 'r' || p.t === 'n';
const HUE = /\bhue\b|matiz/i;
// medida, lugar e contagem: zero não quer dizer "sem"
const PLACE = /threshold|posição|^x\b|^y\b|^lado|^altura|tamanho|comprimento|^largura|espessura|^quant|distância|midlevel|começa|a partir|até onde|\bmin\b|\bmax\b|^valor|^tom mais|factor|offset|onde |de onde|^centro|^miolo|^tom claro|^claro ou|^mais claro|passos$|^nível|falloff|^corte$|abertura|^nota|suaviza|^suavidade|feather|força da faixa$/i;
// exceções, efeito por efeito
const YES = 'surface.warp surface.grit press.wob press.soft press.hole press.dirt press.twice rails.hollow rails.soft rails.core rails.mix rails.trail flip.stuck flip.lit flap.lit flap.gap flap.round tilt.gap tilt.deep tilt.wave tilt.loose blades.blade blades.slip lenti.go lenti.deep lenti.gloss disc.slip disc.fat laser.beam laser.smoke laser.scan laser.shake drones.blink drones.deep drones.water drones.sky matter.warp toy.big vhs.track vhs.drop vhs.stainw- tv.lines tv.curve tv.jit blocks.high- slices.amt- crt.roll crt.glow ghosts.fade cloud.scatter cloud.edge cloud.trail cloud.marks cloud.lens brick.gap brick.aber net.links net.node threads.vol tissue.core tissue.gap land.sun land.sky land.sea coral.vol twigs.leaf twigs.wind led.off led.glow edges.soft detail.safe papers.soft- papers.dist- shatter.line insets.line insets.base fire.keep rain.amt- snow.amt- glint.amt- swapmosh.edge swapmosh.turn swapmosh.drip lic.curl xerox.drag deadlcd.leak deadlcd.lines deadlcd.bars deadlcd.shift map.run join.run noise.run rand.gap rand.less rand.steps range.steps range.blur rand.run dist.rep dist.line dist.blur shade.amb shade.spec shade.dark half.line half.run lookup.blur lookup.split auto.fine- morph.amt- normal.amt- displace.step slit.step slit.wave slit.mess split.far split.wob split.soft camo.fine camo.photo camo.move formtime.zoom formtime.slide formtime.line stretch.fade melt.fade melt.drop melt.wob shuffle.zoom shuffle.gap shards.gap shards.zoom rings.gap rings.push weave.gap facets.line quads.gap petals.sh plates.shade penrose.line penrose.gap penrose.lost track.link track.vary track.plate guilloche.petals guilloche.bump guilloche.spin foil.rel foil.spark speed.soft speed.thin speed.keep speed.fade eachway.trail eachway.soft memory.lift memory.lost magic.run magic.steps glasses.steps glasses.dots hyper.line hyper.alt moire.fat rays.comb rays.fade pool.light pool.tile pool.blur prism.ghost prism.edge prism.soft limit.edge limit.grit limit.line negative.soft- levels.soft wash.step mosh.bad mosh.res- sort.gap implant.calm data.run data.photo rawsound.hold chroma.keep chroma.move lens.ring cells.amt- mural.k- flow.lite clock.late- dust.flat hair.flat cuts.flat pull.flat pore.flat dither.flat cuts.old dust.force- stipple.jit xerox.hollow xerox.dirt grade.duo spray.over spray.drip spray.speck chladni.pull chladni.notes chrome.keep hole.ring hole.halo hole.side hole.dark edgeshade.blur edgeshade.gray edgeshade.box fan.turn shards.turn tear.edge tear.rough wave.two wave.mess paper.wear paper.fiber paper.fold bokeh.light insets.jumps insets.row deadlcd.blink sumi.dry sumi.line sumi.spl sumi.wet sumi.rim coal.line coal.hatch coal.smudge coal.chalk coal.grit coal.redraw ripple.shine ripple.two persp.wave persp.dark shimmer.amt- litglass.glow litglass.wire litglass.dim litglass.blur implant.sign lic.tones dotpush.blur dotpush.mixn- finger.follow- grad.amt- julia.fade glow.hard glow.breath tiles.detail- mirror.again polar.hole- mask.blur film.bands- rays.dust snow.pile snow.dark snow.sway crystal.fine crystal.edge crystal.refr crystal.bands ferro.beat ferro.gloss ferro.glowe ferro.high- plasma.glow plasma.rough plasma.twig plasma.keep plasma.jump turing.warp turing.move glasses.fix glasses.gray glasses.sway shatter.fine shatter.blow shatter.lost net.rings net.bow net.keep net.move photos.mix- vitral.lead vitral.lit ridge.amt- squig.amt- emboss.color wave.amt- moire.photo place.spin ramp.run coords.run shade.run'
  .split(' ');
const say = new Map(YES.map((w) => (w.endsWith('-') ? [w.slice(0, -1), false] : [w, true])));
// zero aqui não é "sem": é foto cinza, sem luz ou fora de lugar
const NO = new Set('litglass.ex litglass.ey cloud.focus cloud.tail cloud.lite rawsound.late rawsound.wah- hole.flat land.line paths.min paths.max mask.to julia.open turing.con dotpush.con half.con film.sat chroma.sat glint.bright fall.op coal.dark sumi.dark vhs.bandv vhs.sat fire.heat noise.con noise.rough tissue.round tissue.mess facets.jit vitral.jit chrome.sharp chrome.soft litglass.hard finger.con map.con photos.con foil.sat memory.lite rand.up swapmosh.ink speed.sens snow.edge plasma.smooth guilloche.amp shade.amb blend.amt math.mul brush.str xerox.con edges.low edges.soft canais.r canais.g canais.b pool.thin lic.hair crystal.pic ferro.pic film.pic insets.tall threads.mix chladni.mix camo.photo film.flow rand.levels rand.less- rand.gap-'.split(' ').filter((x) => !x.endsWith('-')));
// efeito que é uma mesa de cor inteira: centro no zero, sem chave em cada linha
const DESK = new Set(['curve', 'mixer', 'hsl', 'bands']);

/** Valor que apaga só essa parte do efeito, ou null se ela não tem "sem". */
export function offOf(id, p) {
  if (!num(p) || p.k === 'order' || DESK.has(id) || NO.has(`${id}.${p.k}`)) return null;
  const said = say.get(`${id}.${p.k}`);
  if (said === false) return null;
  const zero = p.min <= 0 && p.max > 0 ? 0 : null;
  if (p.fin) return p.unit === '°' ? null : zero;
  if (said) return zero;
  if (p.unit === '°' || p.k === 'amt' || PLACE.test(p.n[0]) || (/^contraste/i.test(p.n[0]) && p.min >= 0 && p.def >= 50)) return null;
  return zero;
}
/** Vai pros dois lados e nasce no meio: continua aberta mesmo no zero. */
export const isTwoWay = (p) => num(p) && p.min < 0 && p.max > 0;
export const muted = (fx, p) => !!fx.z && Object.hasOwn(fx.z, p.k);
const driven = (fx, p) => !!(fx.q?.[p.k] || fx.a?.[p.k]?.length || (fx.mm && Object.hasOwn(fx.mm, p.k)));
export function isOff(fx, p) {
  if (p.t === 't') return !fx.v[FX[fx.id].p.indexOf(p)];
  if (muted(fx, p)) return true;
  const off = offOf(fx.id, p);
  return off !== null && fx.v[FX[fx.id].p.indexOf(p)] === off && !driven(fx, p);
}
/** O valor de quem liga pela primeira vez: dá pra ver que ligou, sem exagero. */
export function onOf(id, p) {
  const off = offOf(id, p) ?? 0;
  if (p.def !== off) return p.def;
  const fit = (x) => Math.min(p.max, Math.max(p.min, Math.round(x / p.step) * p.step));
  if (Number.isFinite(p.hi) && p.hi > off && p.hi < p.max) return fit(off + (p.hi - off) * 0.7);
  if (p.t === 'n') return fit(Math.max(1, Math.min(6, p.max * 0.25)));
  return fit(p.max >= 400 ? 90 : p.max * 0.45);
}
export function turn(fx, p, on) {
  const i = FX[fx.id].p.indexOf(p);
  if (p.t === 't') return void (fx.v[i] = +on);
  const off = offOf(fx.id, p);
  if (off === null) return;
  if (on) {
    const was = fx.z?.[p.k];
    if (fx.z) delete fx.z[p.k];
    fx.v[i] = was ?? onOf(fx.id, p);
    if (fx.v[i] === off && !driven(fx, p)) fx.v[i] = onOf(fx.id, p);
  } else {
    (fx.z ||= {})[p.k] = fx.v[i];
    fx.v[i] = off;
  }
  if (fx.z && !Object.keys(fx.z).length) delete fx.z;
}
/** O que veio de fora: só chave que existe, com número no limite. */
export function cleanOff(id, z) {
  if (!z || typeof z !== 'object') return null;
  const out = {};
  for (const p of FX[id].p) if (Object.hasOwn(z, p.k) && Number.isFinite(z[p.k]) && offOf(id, p) !== null) out[p.k] = Math.min(p.max, Math.max(p.min, z[p.k]));
  return Object.keys(out).length ? out : null;
}

// ---- quem mora embaixo de quem ----
const homes = new Map();
/** { filho: pai }: o controle que só existe com outro ligado. */
export function parents(id) {
  if (homes.has(id)) return homes.get(id);
  const def = FX[id];
  const out = {};
  const base = { id, v: def.p.map((p) => p.def) };
  for (const p of def.p) {
    if (!def.show?.[p.k]) continue;
    const seen = (q, v) => {
      const f = { id, v: [...base.v] };
      f.v[def.p.indexOf(q)] = v;
      return visible(f, p);
    };
    const boss = def.p.find((q) => q !== p && (offOf(id, q) !== null ? seen(q, onOf(id, q)) && !seen(q, offOf(id, q)) : q.t === 't' && seen(q, 1) && !seen(q, 0)));
    if (boss) out[p.k] = boss.k;
  }
  homes.set(id, out);
  return out;
}
/** A mesma lista, com cada filho logo depois do pai. */
export function inOrder(id, keys) {
  const home = parents(id);
  const own = keys.filter((k) => !(home[k] && keys.includes(home[k])));
  const kids = (k) => keys.filter((x) => home[x] === k && x !== k).flatMap((x) => [x, ...kids(x)]);
  return own.flatMap((k) => [k, ...kids(k)]);
}

// ---- que jeito de mexer ----
const WIDE = new Set(['swapc.tol', 'twigs.open', 'eachway.fan', 'julia.form']);
/** dial, hue, order, icon, tones ou '' (o de sempre) */
export function lookOf(id, p) {
  if (p.k === 'order') return 'order';
  if (HUE.test(p.n[0]) && p.unit === '°') return 'hue';
  if (p.unit === '°' && !WIDE.has(`${id}.${p.k}`)) return 'dial';
  if (p.t === 'n' && p.min === 1 && p.max === 16 && /forma|ícone/i.test(p.n[0])) return 'icon';
  if (p.t === 's' && p.opts.length === 8 && p.opts[0][0] === 'Cor 1') return 'tones';
  return '';
}
// dois que são um lugar só: um quadradinho pra arrastar
const PADS = [['x', 'y'], ['bx', 'by'], ['ex', 'ey'], ['px', 'py'], ['ox', 'oy'], ['mx', 'my'], ['sunx', 'suny'], ['dx', 'dy']];
const PLACE_NAME = { sunx: ['Posição do sol', 'Sun position'], bx: ['Segunda: posição', 'Second: position'], ox: ['Segunda: posição', 'Second: position'], px: ['Foto: posição', 'Photo: position'], x: ['Posição', 'Position'] };
// pra onde o desenho anda quando o número sobe: o ponto segue a imagem, não a conta
const UP = new Set(['join.bx', 'blend.bx', 'land.sunx']);
const FLIP = new Set(['moire', 'hyper', 'julia']);
// dois que são começo e fim: uma barra com dois pegadores
const SPANS = {
  sort: [['lo', 'hi', ['Threshold', 'Threshold']]], mask: [['from', 'to', ['Do tom ao tom', 'From tone to tone']]], rand: [['lo', 'up', ['Do escuro ao claro', 'Dark to light']]],
  clock: [['lo', 'up', ['Do mínimo ao máximo', 'Min to max']]], auto: [['lo', 'up', ['To min e max', 'To min and max']]], range: [['a', 'b', ['From min e max', 'From min and max']], ['c', 'd', ['To min e max', 'To min and max']]],
  paths: [['min', 'max', ['Do mais fino ao mais grosso', 'Thinnest to thickest']]],
};
/** { chave: ['pad'|'span', par, nome, sentido] } pro primeiro de cada par; o segundo vem null. */
export function pairs(id) {
  const at = (k) => FX[id].p.find((p) => p.k === k && num(p) && p.unit !== '°');
  const out = {};
  for (const [a, b] of PADS)
    if (at(a) && at(b)) {
      const n = at(a).n;
      out[a] = ['pad', b, PLACE_NAME[a] || n.map((w) => w.replace(/,? *\b[XY]$/, '').trim() || 'Offset'), { down: !UP.has(`${id}.${a}`), flip: FLIP.has(id) }];
      out[b] = null;
    }
  for (const [a, b, n] of SPANS[id] || []) if (at(a) && at(b)) (out[a] = ['span', b, n]), (out[b] = null);
  return out;
}

// ---- em que ordem ----
const COLOR = /^(col|color|ink|order|tint|back|out|sheet|hold|photo|sat|order|colors|cols|warm|hue)$/;
const MOVE = /^(laps|move|run|jumps|beat|redraw|sway|blink|notes|turns|orbit|full|air|build|clean|speed)$/;
const MOVES = /por volta|por loop|moviment|velocidade|^vivo$|vai e vem|^anda /i;
/** first, shape, color, move ou seed: escolher o tipo, moldar, pintar, mexer, sortear. */
export function sideOf(p) {
  if (p.t === 'd') return 'seed';
  if (p.t === 's' && /^(kind|form|plate)$/.test(p.k)) return 'first';
  if (MOVE.test(p.k) || MOVES.test(p.n[0])) return 'move';
  if (COLOR.test(p.k)) return 'color';
  return 'shape';
}
const SIDES = ['first', 'shape', 'color', 'move', 'seed'];
/** As chaves na ordem de quem trabalha, cada filho com o pai. */
export function workOrder(id, keys) {
  const p = (k) => FX[id].p.find((x) => x.k === k);
  const rank = (k) => SIDES.indexOf(sideOf(p(k)));
  const last = (k) => /^Factor|^Volta a foto|^Mistura com a foto/.test(p(k).n[0]);
  return inOrder(id, [...keys].sort((a, b) => last(a) - last(b) || rank(a) - rank(b)));
}
/** Uma parte inteira do efeito: tem o que desligar? está ligada? */
export function partOf(fx, keys) {
  const home = parents(fx.id);
  const all = keys.map((k) => FX[fx.id].p.find((p) => p.k === k)).filter((p) => p && offOf(fx.id, p) !== null && !home[p.k]);
  return { all, on: all.some((p) => !isOff(fx, p)) };
}
export function turnPart(fx, keys, on) {
  const { all } = partOf(fx, keys);
  if (!on) return all.forEach((p) => !isOff(fx, p) && turn(fx, p, false));
  const kept = all.filter((p) => muted(fx, p));
  const back = kept.length ? kept : all.filter((p) => p.def !== offOf(fx.id, p));
  (back.length ? back : all.slice(0, 1)).forEach((p) => turn(fx, p, true));
}
