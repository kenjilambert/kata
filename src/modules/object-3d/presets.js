// Presets da aba Objeto.
//
// Um preset é { v, state, pattern }:
// - state: os controles da aba (objectState), sem os derivados (palette);
// - pattern: o que vem do estado compartilhado com as outras abas (tema,
//   fundo, cores, formas ligadas). Sem shapesAllowed, mantém as formas atuais.
//
// BUILTIN_PRESETS vêm com a plataforma. Os do usuário ficam no localStorage
// (STORAGE_KEY), e qualquer um vira link: #object=<base64url do JSON>.

export const STORAGE_KEY = 'kata-object-presets';
export const HASH_KEY = 'object';

const KATA_PATTERN = {
  themeKey: 'kata',
  background: '#0a0a0a',
  colors: [
    { color: '#ea4530', weight: 3 },
    { color: '#f1eec0', weight: 3 },
    { color: '#3aa1d8', weight: 2 },
  ],
};

const TRI = { color: 'auto', finish: 'solid', icon: 'triangle', iconOrient: 'tl', iconScale: 1.2, iconDensity: 0.92 };

export const BUILTIN_PRESETS = [
  {
    id: 'totem',
    name: { pt: 'Totem', en: 'Totem' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: {
        shape: 'rubik',
        cubeN: 5,
        explode: 0.0579,
        bodyGap: 0,
        rubikAlgo: 'spiral',
        scramble: 16,
        turnPartial: 0.1625,
        turnAnim: true,
        turnSpeed: 1.5,
        finishCells: 4,
        liftAlgo: 'random',
        stickerMode: 'ramp',
        modelUp: 'y',
        height: 1,
        faces: [8, 8, 8, 12, 12, 9].map((div) => ({ div, ...TRI })),
        faceSel: 'all',
        gap: 0,
        depth: 0.42,
        core: true,
        showLines: false,
        lineWeight: 0.05,
        meshDensity: 4,
        twist: 0,
        algorithm: 'band',
        swapCount: 2,
        swapLift: 3,
        swapSpin: 40,
        jitter: 0,
        holes: false,
        inkOverride: null,
        gradPos: 0.4901,
        gradWidth: 0.1583,
        dither: 0.1225,
        blocks: true,
        mix: 0,
        invert: false,
        light: 0.45,
        iconStrength: 1,
        bgMode: 'field',
        bgCells: 44,
        bgScale: 2,
        bgColors: 'mono',
        bgFull: true,
        bgTurb: 0.5,
        bgFade: 0.7102,
        bgMove: true,
        bgSpeed: 0.41,
        mirror: 'h',
        grain: 1,
        caption: false,
        az: 66.61,
        el: 2.97,
        fov: 33,
        zoom: 1.1408,
        roll: 0,
        offX: 0,
        offY: 0,
        yaw: -109,
        speed: 0,
        breathe: true,
        format: 'square',
        seed: 91,
      },
    },
  },
];

// campos que não entram num preset: derivados ou que dependem de arquivo
const SKIP = new Set(['palette']);

export function snapshot(objectState, patternState) {
  const state = {};
  for (const [k, v] of Object.entries(objectState)) {
    if (SKIP.has(k)) continue;
    state[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
  }
  return {
    v: 1,
    state,
    pattern: {
      themeKey: patternState.themeKey,
      background: patternState.background,
      colors: JSON.parse(JSON.stringify(patternState.colors || [])),
      shapesAllowed: [...(patternState.shapesAllowed || [])],
    },
  };
}

// aplica só chaves que o estado conhece (preset antigo ou link mexido não
// cria campo novo nem quebra nada); modelo .obj não vem junto: vira cubo
export function applyPreset(preset, objectState, patternState, { hasObj = false } = {}) {
  if (!preset || typeof preset !== 'object' || !preset.state) return false;
  for (const [k, v] of Object.entries(preset.state)) {
    if (!(k in objectState) || SKIP.has(k)) continue;
    if (typeof v !== typeof objectState[k] && objectState[k] !== null && v !== null) continue;
    objectState[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
  }
  if (objectState.shape === 'obj' && !hasObj) objectState.shape = 'rubik';
  const p = preset.pattern;
  if (p) {
    if (typeof p.background === 'string') patternState.background = p.background;
    if (Array.isArray(p.colors) && p.colors.length) patternState.colors = JSON.parse(JSON.stringify(p.colors));
    if (Array.isArray(p.shapesAllowed) && p.shapesAllowed.length) patternState.shapesAllowed = [...p.shapesAllowed];
    patternState.themeKey = p.themeKey || 'custom';
  }
  return true;
}

export function loadSaved() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(list) ? list.filter((p) => p && typeof p.name === 'string' && p.preset) : [];
  } catch {
    return [];
  }
}

export function storeSaved(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

// base64url de UTF-8 (o JSON pode ter acento em nome de preset)
export function encodePreset(preset) {
  const bytes = new TextEncoder().encode(JSON.stringify(preset));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodePreset(text) {
  try {
    const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export function presetFromHash(hash = location.hash) {
  const m = new RegExp(`^#${HASH_KEY}=(.+)$`).exec(hash || '');
  return m ? decodePreset(m[1]) : null;
}
