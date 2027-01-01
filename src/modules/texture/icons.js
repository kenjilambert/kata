// Ícones do Kata pra Textura: círculo, quarto de círculo, triângulo e quadrado,
// cheios e sem detalhe fino. Precisam ler com 12 px, repetidos aos milhares.
const n = (v) => +v.toFixed(2);
const C = (x, y, r) => `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
const R = (x, y, w, h = w) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
const P = (...p) => `M${p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;
// giro em volta do meio
const at = (a, r, c = 50) => [c + r * Math.sin(a), c - r * Math.cos(a)];
const star = (k, R1, R2, off = 0) => P(...Array.from({ length: k * 2 }, (_, i) => at(((i + off) * Math.PI) / k, i % 2 ? R2 : R1)));
const fan = (k, f) => Array.from({ length: k }, (_, i) => f((i * 2 * Math.PI) / k)).join('');
// mapa de quadradinhos: cada linha é uma fileira
const bits = (rows) => {
  const s = 100 / Math.max(rows.length, rows[0].length);
  const [ox, oy] = [(100 - rows[0].length * s) / 2, (100 - rows.length * s) / 2];
  return rows.map((r, y) => [...r.matchAll(/#+/g)].map((m) => R(ox + m.index * s, oy + y * s, m[0].length * s, s)).join('')).join('');
};

// cada ícone é uma lista: dentro de um caminho o que se cruza vira furo,
// de um caminho pro outro soma
const ART = {
  eye: ['M2 50Q50 2 98 50Q50 98 2 50Z' + C(50, 50, 20), C(50, 50, 9)],
  heart: ['M50 94L8 50A24.500 24.500 0 0 1 50 22A24.500 24.500 0 0 1 92 50Z'],
  star: [star(5, 50, 21)],
  flower: [...Array.from({ length: 5 }, (_, i) => C(...at((i * 2 * Math.PI) / 5, 28), 20)), P(...Array.from({ length: 5 }, (_, i) => at((i * 2 * Math.PI) / 5, 28))) + C(50, 50, 11)],
  daisy: [fan(8, (a) => C(...at(a, 37), 12.5)), C(50, 50, 27) + C(50, 50, 12)],
  tulip: ['M18 8L34 26L50 8L66 26L82 8V34A32 32 0 0 1 18 34Z', R(45, 64, 10, 34), 'M55 96A30 30 0 0 1 85 66V68A30 30 0 0 1 55 98Z M45 96A30 30 0 0 0 15 66V68A30 30 0 0 0 45 98Z'],
  sun: [C(50, 50, 22), fan(8, (a) => P(at(a - 0.2, 30), at(a, 50), at(a + 0.2, 30)))],
  cloud: ['M26 80A22 22 0 0 1 22 37A28 28 0 0 1 74 32A24 24 0 0 1 76 80Z'],
  bolt: [P([58, 0], [14, 58], [44, 58], [36, 100], [86, 38], [54, 38])],
  rain: ['M10 46A40 40 0 0 1 90 46Z', R(46, 46, 8, 34), 'M46 80H54A13 13 0 0 1 28 80H36A5 5 0 0 0 46 80Z'],
  arrow: [P([50, 2], [98, 50], [70, 50], [70, 98], [30, 98], [30, 50], [2, 50])],
  turn: [P([0, 0], [72, 0], [46, 26], [100, 80], [80, 100], [26, 46], [0, 72])],
  cursor: [P([16, 2], [16, 84], [37, 65], [51, 98], [67, 91], [53, 59], [82, 58])],
  house: [P([50, 2], [98, 46], [2, 46]), R(12, 44, 76, 54) + 'M40 98V72A10 10 0 0 1 60 72V98Z'],
  tree: [P([50, 0], [82, 36], [18, 36]), P([50, 22], [92, 74], [8, 74]), R(42, 70, 16, 30)],
  palm: [R(44, 46, 12, 54), 'M50 48A34 34 0 0 1 2 34A30 30 0 0 1 50 48ZM50 48A34 34 0 0 0 98 34A30 30 0 0 0 50 48Z', 'M50 48A36 36 0 0 1 24 2A34 34 0 0 1 50 48ZM50 48A36 36 0 0 0 76 2A34 34 0 0 0 50 48Z'],
  mushroom: ['M2 54A48 48 0 0 1 98 54Z' + C(34, 34, 8) + C(64, 28, 8), 'M36 54H64V84A14 14 0 0 1 36 84Z'],
  fish: ['M0 50Q36 6 72 50Q36 94 0 50Z' + C(20, 46, 5), P([66, 50], [100, 20], [100, 80])],
  bird: ['M4 30H42V68H80L98 50V58A38 38 0 0 1 60 96H42A38 38 0 0 1 4 58Z' + C(24, 44, 5), 'M42 62A36 36 0 0 1 78 26V62Z'],
  wings: ['M47 50A42 42 0 0 1 4 8H20A30 30 0 0 1 47 32ZM53 50A42 42 0 0 0 96 8H80A30 30 0 0 0 53 32Z', 'M4 8V22A28 28 0 0 0 47 50ZM96 8V22A28 28 0 0 1 53 50Z', 'M47 54V76A20 20 0 1 1 27 54ZM53 54V76A20 20 0 1 0 73 54Z'],
  cup: ['M6 22H74V58A30 30 0 0 1 44 88H36A30 30 0 0 1 6 58Z', 'M74 28A18 18 0 0 1 74 64V54A8 8 0 0 0 74 38Z', R(6, 91, 68, 7)],
  glass: [P([2, 4], [98, 4], [54, 56], [46, 56]), R(45, 52, 10, 38), R(24, 88, 52, 10)],
  cherry: [C(26, 74, 23) + C(20, 68, 5), C(74, 74, 23) + C(68, 68, 5), 'M24 54Q34 22 72 4L76 54H68L66 20Q40 34 32 56Z', 'M70 4A26 26 0 0 1 98 30A26 26 0 0 1 70 4Z'],
  melon: ['M0 26H100A50 50 0 0 1 0 26Z' + P([28, 36], [34, 48], [22, 48]) + P([50, 42], [56, 54], [44, 54]) + P([72, 36], [78, 48], [66, 48])],
  note: [C(22, 80, 18), C(78, 70, 18), P([30, 18], [96, 4], [96, 70], [84, 70], [84, 34], [40, 43], [40, 80], [30, 80])],
  smile: [C(50, 50, 49) + 'M29 30h10v20h-10ZM61 30h10v20h-10Z' + 'M20 58H80A30 30 0 0 1 20 58Z'],
  globe: ['M46 2A48 48 0 0 0 2 46H24A80 80 0 0 1 46 2ZM54 2A48 48 0 0 1 98 46H76A80 80 0 0 0 54 2Z', 'M46 98A48 48 0 0 1 2 54H24A80 80 0 0 0 46 98ZM54 98A48 48 0 0 0 98 54H76A80 80 0 0 1 54 98Z', 'M46 12V46H32A60 60 0 0 1 46 12ZM54 12V46H68A60 60 0 0 0 54 12ZM46 88V54H32A60 60 0 0 0 46 88ZM54 88V54H68A60 60 0 0 1 54 88Z'],
  target: [C(50, 50, 49) + C(50, 50, 35), C(50, 50, 22)],
  spin: [fan(4, (a) => P([50, 50], at(a, 50), at(a + Math.PI / 4, 70.7)))],
  maze: ['M0 0H100V100H20V40H60V60H40V80H80V20H0Z'],
  key: [C(26, 50, 26) + C(26, 50, 11), P([48, 43], [100, 43], [100, 74], [86, 74], [86, 57], [76, 57], [76, 68], [64, 68], [64, 57], [48, 57])],
  crown: [P([4, 20], [28, 48], [50, 8], [72, 48], [96, 20], [88, 76], [12, 76]), R(12, 82, 76, 12)],
  anchor: [C(50, 14, 14) + C(50, 14, 6), R(44, 27, 12, 62), R(26, 36, 48, 11), 'M4 52H18A32 32 0 0 0 82 52H96A46 46 0 0 1 4 52Z'],
  invader: [bits(['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'])],
  bitheart: [bits(['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'])],
  hand: [bits(['...#.....', '...#.....', '...#.#.#.', '#..######', '##.######', '#########', '.########', '..######.', '..######.'])],
  letter: [R(4, 4, 30, 92), 'M34 50A46 46 0 0 1 80 4H96V6A44 44 0 0 1 52 50Z', 'M34 50A46 46 0 0 0 80 96H96V94A44 44 0 0 0 52 50Z'],
  plus: [R(38, 8, 24, 84) + R(8, 38, 30, 24) + R(62, 38, 30, 24)],
  ex: [P([22, 8], [50, 36], [78, 8], [92, 22], [64, 50], [92, 78], [78, 92], [50, 64], [22, 92], [8, 78], [36, 50], [8, 22])],
  dot: [C(50, 50, 48)],
  square: [R(6, 6, 88)],
  tri: [P([4, 4], [96, 96], [4, 96])],
  half: ['M2 74A48 48 0 0 1 98 74Z'],
  quarter: ['M6 6A88 88 0 0 1 94 94H6Z'],
  ring: [C(50, 50, 46) + C(50, 50, 24)],
  frame: [R(6, 6, 88) + R(28, 28, 44)],
  four: [C(25, 25, 17) + C(75, 25, 17) + C(25, 75, 17) + C(75, 75, 17)],
  check: [R(0, 0, 50) + R(50, 50, 50)],
  slash: [P([66, 0], [100, 0], [34, 100], [0, 100])],
  chevron: [P([0, 38], [50, 0], [100, 38], [100, 76], [50, 38], [0, 76])],
  stair: ['M0 0H34V33H67V67H100V100H0Z'],
  wave: ['M0 50A25 25 0 0 1 50 50A25 25 0 0 0 100 50V80A25 25 0 0 1 50 80A25 25 0 0 0 0 80Z'],
  lozenge: [P([50, 2], [98, 50], [50, 98], [2, 50]) + P([50, 30], [70, 50], [50, 70], [30, 50])],
  blocks: [R(3, 3, 44), C(75, 25, 22), P([3, 97], [3, 53], [47, 97]), 'M53 53H97A44 44 0 0 1 53 97Z'],
};

export const ICON_NAMES = {
  eye: ['Olho', 'Eye'], heart: ['Coração', 'Heart'], star: ['Estrela', 'Star'], flower: ['Flor', 'Flower'], daisy: ['Margarida', 'Daisy'], tulip: ['Tulipa', 'Tulip'],
  sun: ['Sol', 'Sun'], cloud: ['Nuvem', 'Cloud'], bolt: ['Raio', 'Bolt'], rain: ['Guarda-chuva', 'Umbrella'], arrow: ['Seta', 'Arrow'], turn: ['Seta de canto', 'Corner arrow'], cursor: ['Cursor', 'Cursor'],
  house: ['Casa', 'House'], tree: ['Pinheiro', 'Pine tree'], palm: ['Palmeira', 'Palm tree'], mushroom: ['Cogumelo', 'Mushroom'], fish: ['Peixe', 'Fish'], bird: ['Pássaro', 'Bird'], wings: ['Borboleta', 'Butterfly'],
  cup: ['Xícara', 'Cup'], glass: ['Taça', 'Glass'], cherry: ['Cereja', 'Cherry'], melon: ['Melancia', 'Watermelon'], note: ['Nota musical', 'Music note'], smile: ['Carinha', 'Smiley'], globe: ['Globo', 'Globe'],
  target: ['Alvo', 'Target'], spin: ['Cata-vento', 'Pinwheel'], maze: ['Labirinto', 'Maze'], key: ['Chave', 'Key'], crown: ['Coroa', 'Crown'], anchor: ['Âncora', 'Anchor'],
  invader: ['Nave de pixel', 'Pixel invader'], bitheart: ['Coração de pixel', 'Pixel heart'], hand: ['Mão de pixel', 'Pixel hand'], letter: ['Letra K', 'Letter K'], plus: ['Mais', 'Plus'], ex: ['Xis', 'Cross'], dot: ['Ponto', 'Dot'], square: ['Quadrado', 'Square'], tri: ['Triângulo', 'Triangle'], half: ['Meio círculo', 'Half circle'], quarter: ['Quarto de círculo', 'Quarter circle'], ring: ['Anel', 'Ring'], frame: ['Moldura', 'Frame'], four: ['Quatro pontos', 'Four dots'], check: ['Xadrez', 'Checker'], slash: ['Barra', 'Slash'], chevron: ['Divisa', 'Chevron'], stair: ['Escada', 'Stairs'], wave: ['Onda', 'Wave'], lozenge: ['Losango', 'Diamond'], blocks: ['Quatro formas', 'Four shapes'],
};

// a placa lê a forma de cabeça pra baixo: o ícone vai virado pra sair em pé
const flip = (d) =>
  d.replace(/([MLHVAQahvZ])([^MLHVAQahvZ]*)/g, (_, c, t) => {
    const v = (t.match(/-?\d*\.?\d+/g) || []).map(Number);
    if (c === 'V') return `V${n(100 - v[0])}`;
    if (c === 'v') return `v${n(-v[0])}`;
    if (c === 'a' || c === 'A') {
      let out = '';
      for (let i = 0; i < v.length; i += 7) out += `${c}${v.slice(i, i + 4).join(' ')} ${1 - v[i + 4]} ${v[i + 5]} ${n(c === 'a' ? -v[i + 6] : 100 - v[i + 6])}`;
      return out;
    }
    if ('MLQ'.includes(c)) return c + v.map((x, i) => (i % 2 ? n(100 - x) : x)).join(' ');
    return c + t;
  });

// o mesmo formato do catálogo do Azulejo: { draw(tamanho, cor) }
const build = (turn) => Object.fromEntries(
  Object.entries(ART).map(([k, list]) => [
    'i_' + k,
    {
      draw: (size, color) => {
        const s = n(size / 100);
        const paths = list.map((d) => `<path d="${turn(d)}" fill="${color}" fill-rule="evenodd"/>`).join('');
        return size === 100 ? (list.length > 1 ? `<g>${paths}</g>` : paths) : `<g transform="scale(${size / 100})">${paths}</g>`;
      },
      isGroup: list.length > 1,
    },
  ])
);
export const ICONS = build((d) => d);
export const ICONS_DOWN = build(flip);
export const ICON_KEYS = Object.keys(ICONS);
export const MAX_ICONS = 16; // o que cabe de uma vez na placa
