import { scene, type Character } from './bearScene';
import { createKeycapProjection, type KeyPlacement } from './keyboard';
import { beamColor, beamShadow } from './theme';

const maxProjections = 6;

export function showKeyProjection(layer: HTMLElement, key: KeyPlacement, character: Character, devicesFacePet: boolean): void {
  const { canvas, center, width } = createKeycapProjection(key, character, devicesFacePet);
  const origin = document.createElement('span');
  origin.className = 'key-projection-origin';
  origin.style.left = `${center.x / scene.width * 100}%`;
  origin.style.top = `${center.y / scene.height * 100}%`;
  origin.style.setProperty('--key-width', String(key.width));
  origin.style.setProperty('--keycap-width', `${width / scene.width * 100}cqw`);
  if (key.code === 'Space') origin.style.setProperty('--keycap-scale', '1.35');
  const beam = beamColor(character);
  origin.style.setProperty('--beam', beam);
  origin.style.setProperty('--beam-shadow', beamShadow(beam));
  const beamElement = document.createElement('span');
  beamElement.className = 'key-projection-beam';
  canvas.className = 'projected-keycap';
  canvas.addEventListener('animationend', () => origin.remove(), { once: true });
  origin.append(beamElement, canvas);
  if (layer.childElementCount >= maxProjections) layer.firstElementChild?.remove();
  layer.append(origin);
}
