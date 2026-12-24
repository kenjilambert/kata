// Minha marca: nome, cores, fonte e logo que valem em todas as abas. Entra
// como mais um tema, o primeiro da lista enquanto está ligada. Fica só neste
// navegador; o logo mora junto das fotos (core/photos.js).
import { PRESETS } from './palette.js';

const KEY = 'kata-marca';
const HEX = /^#[0-9a-f]{6}$/i;
const clean = (b) => {
  if (!b || typeof b !== 'object') return null;
  const colors = (Array.isArray(b.colors) ? b.colors : []).filter((c) => HEX.test(c)).slice(0, 6);
  if (!colors.length || !HEX.test(b.bg)) return null;
  return {
    on: b.on !== false,
    name: String(b.name || '').slice(0, 30),
    bg: b.bg,
    colors,
    font: /^own:[\p{L}\p{N} ._+&()-]{1,60}$/u.test(b.font) ? b.font : '',
    logo: /^[0-9a-f]{20}$/.test(b.logo) ? b.logo : '',
  };
};
let brand = null;
try {
  brand = clean(JSON.parse(localStorage.getItem(KEY)));
} catch {}

export const getBrand = () => brand && { ...brand, colors: [...brand.colors] };
export const activeBrand = () => (brand?.on ? getBrand() : null);

let live = null; // o dicionário de temas que todas as abas dividem
const paint = () => {
  if (brand?.on) PRESETS.brand = { label: brand.name || 'Minha marca', background: brand.bg, colors: brand.colors.map((color, i) => ({ color, weight: Math.max(1, 3 - i) })) };
  else delete PRESETS.brand;
  if (!live) return;
  const { blank, brand: _, ...rest } = live;
  for (const k of Object.keys(live)) delete live[k];
  // ligada, é a primeira depois do Limpo: as abas abrem nela
  Object.assign(live, { blank }, brand?.on ? { brand: { ...rest.kata, label: 'Minha marca', preset: 'brand' } } : {}, rest);
};
export function withBrand(themes) {
  live = themes;
  paint();
  return themes;
}
export function setBrand(next) {
  brand = clean(next);
  try {
    if (brand) localStorage.setItem(KEY, JSON.stringify(brand));
    else localStorage.removeItem(KEY);
  } catch {}
  paint();
  return !!brand;
}
