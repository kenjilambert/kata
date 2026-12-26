// Busca sem se importar com acento, maiúscula nem ordem das palavras.
export const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const matches = (query, ...where) => {
  const hay = plain(where.join(' '));
  return plain(query).split(/\s+/).every((w) => hay.includes(w));
};
