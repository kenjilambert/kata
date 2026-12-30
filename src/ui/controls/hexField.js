import { pick } from '../../core/i18n.js';

// O código da cor do lado da bolinha: dá pra ler, copiar e digitar. Aceita
// #abc, abc e #aabbcc; o que não é cor volta pro que estava.
export function readHex(text) {
  const t = String(text).trim().replace(/^#/, '');
  if (/^[0-9a-f]{6}$/i.test(t)) return `#${t.toLowerCase()}`;
  if (/^[0-9a-f]{3}$/i.test(t)) return `#${[...t].map((c) => c + c).join('').toLowerCase()}`;
  return '';
}

/** @param {HTMLInputElement} input o seletor de cor nativo que manda no valor */
export function createHexField(input) {
  const field = document.createElement('input');
  field.type = 'text';
  field.className = 'hex-field';
  field.maxLength = 9;
  field.autocomplete = 'off';
  field.spellcheck = false;
  field.setAttribute('aria-label', pick(['Código da cor', 'Color code']));
  const paint = () => (field.value = input.value.toUpperCase());
  const take = () => {
    const hex = readHex(field.value);
    if (hex && hex !== input.value) {
      input.value = hex;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    paint();
  };
  field.addEventListener('focus', () => field.select());
  field.addEventListener('change', take);
  field.addEventListener('keydown', (e) => {
    e.stopPropagation();
    // solta o campo: o Ctrl+Z seguinte desfaz a arte, não o texto
    if (e.key === 'Enter') take(), field.blur();
    if (e.key === 'Escape') paint(), field.blur();
  });
  // colar a paleta inteira aqui é papel do Colar paleta: aqui entra uma cor só
  field.addEventListener('paste', (e) => e.stopPropagation());
  input.addEventListener('input', paint);
  paint();
  return field;
}
