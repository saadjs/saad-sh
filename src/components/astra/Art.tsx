import { useEffect, useRef, useState } from "react";
import { Flock } from "#/components/sky/flock";
import type { Build } from "#/lib/astra";

// The canvas and the cover use the same crop, so the light stays on the
// engine nozzles as the viewport moves between portrait and landscape.
function engines(ctx: CanvasRenderingContext2D, time: number) {
  ctx.globalCompositeOperation = "lighter";
  for (const [x, y, dx, dy] of [
    [799, 633, -755, 260],
    [1061, 671, -436, 270],
  ]) {
    const power = 1 + 0.11 * Math.sin(time * 9) + 0.04 * Math.sin(time * 23 + x);
    const light = ctx.createRadialGradient(x, y, 4, x, y, 103 * power);
    light.addColorStop(0, "#ebffffc9");
    light.addColorStop(0.31, "#42c3ff72");
    light.addColorStop(1, "#0088ff00");
    ctx.fillStyle = light;
    ctx.fillRect(x - 130, y - 130, 260, 260);
    for (let i = 0; i < 26; i++) {
      const p = (time * (0.62 + (i % 5) * 0.1) + i * 0.382) % 1;
      const px = x + p * dx;
      const py = y + p * dy + (23 + 55 * p) * Math.sin(i * 71);
      ctx.strokeStyle = `rgba(90, 224, 255, ${0.43 * Math.sin(Math.PI * p)})`;
      ctx.lineWidth = 1 + p * 3;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + dx * p * 0.07, py + dy * p * 0.07);
      ctx.stroke();
    }
  }
}

function Motion({ birds, still }: { birds: boolean; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<{ flock: Flock | null; time: number } | null>(null);
  useEffect(() => {
    if (still && scene.current) return;
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height } = canvas;
    if (!scene.current) {
      const flock = birds ? new Flock() : null;
      flock?.arrange({ kind: "shape", shape: "bird" }, width, height, still, true);
      scene.current = { flock, time: 0 };
    }
    const animation = scene.current;
    let frame = 0;
    let last = 0;
    const render = (now: number) => {
      if (!still) frame = requestAnimationFrame(render);
      if (now - last < 1000 / 32 && last) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      ctx.clearRect(0, 0, width, height);
      if (animation.flock) {
        ctx.fillStyle = "#101f2b";
        animation.flock.draw(ctx, width, height, dt, null, false, null);
      } else {
        animation.time += dt;
        engines(ctx, animation.time);
      }
    };
    render(0);
    return () => cancelAnimationFrame(frame);
  }, [birds, still]);

  return <canvas ref={ref} width={birds ? 870 : 1672} height={birds ? 690 : 941} />;
}

export function Art({ build, still }: { build: Build; still: boolean }) {
  const [src, setSrc] = useState<string | null>(build.image);
  return (
    <div className="astra-art" aria-hidden="true">
      <div className="astra-scene">
        {src && (
          <img
            src={src}
            alt=""
            fetchPriority="high"
            onError={() => setSrc(src === build.thumbnail ? null : build.thumbnail)}
          />
        )}
        {src === build.image && build.effect && (
          <Motion birds={build.effect === "flock"} still={still} />
        )}
      </div>
    </div>
  );
}
