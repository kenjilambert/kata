// A última foto que a pessoa abriu nesta visita. Quem troca de aba encontra a
// foto dela lá, no lugar do exemplo. Só o número fica aqui; a foto mora em
// core/photos.js.
import { loadPhoto, savePhoto, shrinkPhoto, PHOTO_ID } from './photos.js';

const KEY = 'kata-ultima-foto';
export function noteLastPhoto(id) {
  try {
    if (PHOTO_ID.test(id)) sessionStorage.setItem(KEY, id);
  } catch {}
}
export function lastPhotoId() {
  try {
    const id = sessionStorage.getItem(KEY);
    return PHOTO_ID.test(id || '') ? id : '';
  } catch {
    return '';
  }
}
export async function lastPhoto() {
  const id = lastPhotoId();
  return id ? loadPhoto(id).catch(() => null) : null;
}
/** Pra aba que não guarda a foto por conta própria. */
export const rememberPhoto = (blob) => shrinkPhoto(blob).then(savePhoto).then(noteLastPhoto).catch(() => {});
