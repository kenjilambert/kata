// Monta o GIF fora da tela: escolher as cores e comprimir leva segundos.
import { encodeGif, scanFramesPalette } from './gifEncoder.js';

self.onmessage = ({ data }) => {
  const { width, height, frames, delayCs, background } = data;
  const list = frames.map((b) => new Uint8ClampedArray(b));
  self.postMessage(encodeGif({ width, height, frames: list, delayCs, palette: scanFramesPalette(list, background) }));
};

