export type Point = { x: number; y: number };
export type Drawing = Point[][];

export function bounds(drawing: Drawing) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (const stroke of drawing) {
    for (const { x, y } of stroke) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  return { left, top, width: right - left, height: bottom - top };
}

// Training and inference share the same rasterizer. The pen width is relative to
// the whole drawing, so neither device pixel ratio nor pointer speed matters.
export function rasterize(drawing: Drawing) {
  const pixels = new Float32Array(32 * 32);
  const { left, top, width, height } = bounds(drawing);
  const scale = 26 / Math.max(1, width, height);
  for (const stroke of drawing) {
    let u = 0,
      v = 0;
    for (let i = 0; i < stroke.length; i++) {
      const x = (stroke[i].x - left - width * 0.5) * scale + 15.5;
      const y = (stroke[i].y - top - height * 0.5) * scale + 15.5;
      const steps = i === 0 ? 1 : Math.max(1, Math.ceil(2 * Math.hypot(x - u, y - v)));
      for (let j = 1; j <= steps; j++) {
        const px = u + ((x - u) * j) / steps;
        const py = v + ((y - v) * j) / steps;
        for (let iy = Math.floor(py) - 1; iy <= Math.floor(py) + 2; iy++) {
          for (let ix = Math.floor(px) - 1; ix <= Math.floor(px) + 2; ix++) {
            const k = iy * 32 + ix;
            const value = 1.5 - Math.sqrt((px - ix) ** 2 + (py - iy) ** 2);
            pixels[k] = Math.max(pixels[k], Math.min(1, value));
          }
        }
      }
      u = x;
      v = y;
    }
  }
  return pixels;
}
