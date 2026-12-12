import type { Shape } from "./labels";
import { framing } from "./framing";
import type { Point } from "./strokes";

const { sin, cos, PI, random, min, max } = Math;
const tau = 2 * PI;

export class Lake {
  private t = 0;
  private rain = 0;
  private rainbow = 0;
  private rings: (Point & { t: number })[] = [];
  private flecks = Array.from({ length: 240 }, () => ({
    x: random(),
    y: random(),
    phase: random() * tau,
    speed: 0.6 + random(),
  }));

  drop(at: Point) {
    this.rings = this.rings.slice(-4);
    this.rings.push({ ...at, t: this.t });
  }

  private meteor(ctx: CanvasRenderingContext2D, w: number, h: number, i: number, period: number) {
    const seed = this.flecks[i];
    const u = (this.t + seed.x * period) % period;
    if (u > 1.2) return;
    const tail = min(w, h) * 0.15;
    const x = w * (0.24 + seed.y * 0.74) - u * tail * 2.4;
    const y = h * (0.06 + seed.x * 0.31) + u * tail * 1.1;
    const gradient = ctx.createLinearGradient(x, y, x + tail, y - tail * 0.46);
    gradient.addColorStop(0, "#fffbcf");
    gradient.addColorStop(1, "#a4e0ff00");
    ctx.fillStyle = gradient;
    ctx.globalAlpha = sin((u * PI) / 1.2) ** 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 1.2);
    ctx.lineTo(x + tail, y - tail * 0.46);
    ctx.lineTo(x, y + 1.2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 1.65, 0, tau);
    ctx.fill();
  }

  private weather(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    water: number,
    night: boolean,
  ) {
    if (this.rainbow > 0.01) {
      const radius = h * 0.72;
      const horizon = water + 0.07 * h;
      const band = ctx.createRadialGradient(w / 2, horizon, radius * 0.86, w / 2, horizon, radius);
      const colors = [
        "#8252dd00",
        "#9759dd",
        "#467eff",
        "#56cee6",
        "#5fde8c",
        "#fff47a",
        "#ffae55",
        "#ff6371",
        "#ff617300",
      ];
      colors.forEach((color, i) => band.addColorStop(i / (colors.length - 1), color));
      ctx.fillStyle = band;
      // Fade into the haze before the lighthouse and the mountain ridge.
      const mist = Math.round(h * 0.43);
      const step = Math.max(1, Math.ceil(h * 0.006));
      ctx.globalAlpha = this.rainbow * 0.36;
      ctx.fillRect(0, 0, w, mist);
      for (let i = 0; i < 28; i++) {
        ctx.globalAlpha = this.rainbow * 0.18 * (1 + cos((i / 28) * PI));
        ctx.fillRect(0, mist + i * step, w, step);
      }
    }
    if (this.rain > 0.01) {
      ctx.fillStyle = night ? "#0e2249" : "#425e78";
      ctx.globalAlpha = this.rain * 0.18;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = night ? "#d4efff" : "#fff";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const s of this.flecks) {
        const depth = (s.y + this.t * (0.77 + 0.4 * s.speed)) % 1;
        const x = ((s.x + 0.1 - 0.1 * depth) % 1) * w;
        const y = depth * h;
        if (y < water) {
          ctx.moveTo(x, y);
          ctx.lineTo(x - w * 0.002, y + h * 0.018);
        } else {
          const r = (y - water) * 0.07;
          ctx.moveTo(x + r, y);
          ctx.ellipse(x, y, r, r * 0.14, 0, 0, tau);
        }
      }
      ctx.globalAlpha = 0.43 * this.rain;
      ctx.stroke();
    }
  }

  paint(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    dt: number,
    night: boolean,
    shape: Shape | null,
  ) {
    this.t += dt;
    const t = this.t;
    const { sunX, water, towerX: x, towerY: y } = framing(w, h);
    const short = min(w, h);
    const tint = night ? "#fff6cd" : "#ffffde";

    const blend = dt === 0 ? 1 : 1 - Math.exp(-2.6 * dt);
    this.rain += ((shape === "cloud" || shape === "lightning" ? 1 : 0) - this.rain) * blend;
    this.rainbow += ((shape === "rainbow" ? 1 : 0) - this.rainbow) * blend;
    if (night) {
      if (shape === "star") {
        for (let i = 1; i < 14; i++) this.meteor(ctx, w, h, i, 5.5);
      } else this.meteor(ctx, w, h, 0, 17);
      const angle = cos(t * 0.72);
      const far = x + w * 0.64 * angle;
      if (angle > 0) {
        const beam = ctx.createLinearGradient(x, y, far, y);
        beam.addColorStop(0, "#ffdf86");
        beam.addColorStop(1, "transparent");
        ctx.fillStyle = beam;
        ctx.globalAlpha = 0.12 * angle;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(far, y - 0.065 * h * angle);
        ctx.lineTo(far, y + 0.016 * h * angle);
        ctx.fill();
      }
      ctx.globalAlpha = 0.65 + 0.3 * cos(t * 1.44 + PI);
      const light = ctx.createRadialGradient(x, y, 0, x, y, short * 0.055);
      light.addColorStop(0, "#fffadb");
      light.addColorStop(0.14, "#ffb34099");
      light.addColorStop(1, "#ffab2500");
      ctx.fillStyle = light;
      ctx.fillRect(x - short * 0.06, y - short * 0.06, short * 0.12, short * 0.12);
      ctx.fillStyle = tint;
      for (let i = 0; i < 90; i++) {
        const s = this.flecks[i];
        const radius = max(0, cos(s.speed * t + s.phase)) ** 6 * 1.3;
        if (radius < 0.3) continue;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(w * s.x, h * s.y * 0.55, radius, 0, tau);
        ctx.fill();
      }
    }

    // A glint is visible for a moment as a wave normal swings through the
    // sun's reflection. Ripples nearer the viewer appear longer and faster.
    ctx.fillStyle = tint;
    for (const s of this.flecks) {
      const a = t * s.speed + s.phase;
      const light = max(0, sin(a * 1.75)) ** 4;
      if (light < 0.03) continue;
      const depth = 0.04 + s.y * 0.93;
      const x = sunX + (s.x - 0.5) * w * (0.072 + depth * 0.14) + sin(a) * depth * short * 0.017;
      const y = water + h * 0.22 * depth + cos(a) * depth * h * 0.002;
      const radius = (0.27 + depth) * short * 0.008 * (0.4 + light);
      ctx.globalAlpha = light * (1 - Math.abs(s.x - 0.5) * 1.6) * 0.89;
      ctx.beginPath();
      ctx.ellipse(x, y, radius, max(0.55, radius * 0.11), 0, 0, tau);
      ctx.fill();
      if (light > 0.8 && s.x > 0.35 && s.x < 0.65) {
        ctx.globalAlpha *= (light - 0.8) * 3.5;
        ctx.beginPath();
        ctx.ellipse(x, y, 0.72, radius * 0.72, 0, 0, tau);
        ctx.fill();
      }
    }
    ctx.strokeStyle = tint;
    ctx.lineWidth = 1.25;
    for (const drop of this.rings) {
      for (let i = 0; i < 4; i++) {
        const age = t - drop.t - i * 0.22;
        if (age < 0 || age > 2) continue;
        const radius = short * 0.105 * Math.sqrt(age);
        ctx.globalAlpha = 0.78 * (1 - age / 2) ** 2;
        ctx.beginPath();
        ctx.ellipse(drop.x, drop.y, radius, radius * 0.215, 0, 0, tau);
        ctx.stroke();
      }
    }
    this.weather(ctx, w, h, water, night);
    ctx.globalAlpha = 1;
  }
}
