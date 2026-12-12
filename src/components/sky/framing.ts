// Match the <picture> crops and object-position so the beam, sun glitter
// and exported postcard stay registered with the painted landmarks.
export const tallMedia = "(max-aspect-ratio: 7/10)";
export const squareMedia = "(max-aspect-ratio: 36/25)";

const tall = {
  aspect: 864 / 1824,
  sun: 0.72,
  sunHeight: 0.678,
  tower: [0.18, 0.672],
  water: 0.775,
};
const square = { aspect: 1, sun: 0.681, sunHeight: 0.685, tower: [0.185, 0.66], water: 0.79 };
const wide = {
  aspect: 1672 / 941,
  sun: 0.676,
  sunHeight: 0.625,
  tower: [0.147, 0.587],
  water: 0.776,
};

export function framing(width: number, height: number) {
  const art = matchMedia(tallMedia).matches
    ? tall
    : matchMedia(squareMedia).matches
      ? square
      : wide;
  const w = Math.max(width, height * art.aspect);
  const h = Math.max(height, width / art.aspect);
  const x = (width - w) * 0.5;
  const y = (height - h) * 0.78;
  return {
    x,
    y,
    w,
    h,
    sunX: x + w * art.sun,
    sunY: y + h * art.sunHeight,
    towerX: x + w * art.tower[0],
    towerY: y + h * art.tower[1],
    water: y + h * art.water,
  };
}
