import { targets, type Formation } from "./formation";
import type { Point } from "./strokes";

const { sin, cos, min, max, random, PI } = Math;
const TAU = 2 * PI;

class Swift {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  home = { x: 0, y: 0 };
  size = 0.68 + random() * 0.64;
  phase = random() * TAU;
  speed = 6 + random() * 7;
  bank = (random() - 0.5) * 1.2;
  spring = 5 + random() * 3;
  trail = random() * 39;
  breadth = random() + random() + random() - 1.5;
}

// Reuse one small atlas of wingbeats and banks. Filling a single path
// containing thousands of overlapping silhouettes is expensive in Chromium.
function atlas(ink: string) {
  const sheet = document.createElement("canvas");
  sheet.width = 17 * 32;
  sheet.height = 9 * 32;
  const ctx = sheet.getContext("2d")!;
  ctx.fillStyle = ink;
  for (let a = 0; a < 17; a++)
    for (let f = 0; f < 9; f++) {
      const tip = -0.48 + f * 0.083;
      const joint = -0.29 + f * 0.025;
      ctx.save();
      ctx.translate(16 + a * 32, 16 + f * 32);
      ctx.rotate((a - 8) * 0.17);
      ctx.scale(21, 21);
      ctx.beginPath();
      ctx.moveTo(-0.55, tip);
      ctx.quadraticCurveTo(-0.26, joint - 0.13, 0, -0.085);
      ctx.quadraticCurveTo(0.26, joint - 0.13, 0.55, tip);
      ctx.lineTo(0.265, joint + 0.11);
      ctx.lineTo(0, 0.2);
      ctx.lineTo(-0.265, joint + 0.11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  return sheet;
}

// A closer flight, with swept primaries and forked tails.
function glider(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  span: number,
  bank: number,
  flap: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank);
  ctx.scale(span, span);
  const tip = -0.18 - 0.32 * flap;
  ctx.beginPath();
  ctx.moveTo(-0.56, tip);
  ctx.quadraticCurveTo(-0.31, tip * 0.5 - 0.06, -0.22, -0.16);
  ctx.quadraticCurveTo(-0.11, -0.14, -0.028, -0.044);
  ctx.quadraticCurveTo(0, -0.125, 0.028, -0.044);
  ctx.quadraticCurveTo(0.16, -0.23, 0.28, -0.18);
  ctx.lineTo(0.55, tip + 0.03);
  ctx.lineTo(0.29, -0.09);
  ctx.quadraticCurveTo(0.12, -0.12, 0.038, 0.045);
  ctx.lineTo(0.072, 0.18);
  ctx.lineTo(0, 0.12);
  ctx.lineTo(-0.075, 0.18);
  ctx.lineTo(-0.038, 0.045);
  ctx.quadraticCurveTo(-0.13, -0.1, -0.26, -0.082);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export class Flock {
  private ink = "";
  private sheet?: HTMLCanvasElement;
  private birds: Swift[] = [];
  private wanderers = Array.from({ length: 85 }, () => new Swift());
  private form: Formation = { kind: "name" };
  private center = 0;
  private gap = 0;
  private time = 0;
  private release = 0;
  private wake: Point[] = [];
  private pulse: (Point & { time: number }) | null = null;

  arrange(form: Formation, w: number, h: number, immediate: boolean, entrance = false) {
    const count = min(7800, max(3050, Math.round(min(w, h * 1.8) * 5.25)));
    const field = targets(form, w, h, count);
    if (!field) return false;
    this.form = form;
    this.center = field.centerY;
    this.gap = field.span;
    const fresh = this.birds.length !== count;
    if (fresh) this.birds = Array.from({ length: count }, () => new Swift());
    // Match roughly west to east. Flights cross locally without sending the
    // entire population through one point in the middle.
    this.birds.sort((a, b) => a.x - b.x);
    field.points.sort((a, b) => a.x - b.x);
    const extent = min(w, h);
    this.birds.forEach((s, i) => {
      const home = field.points[i];
      s.home = home;
      if (entrance && !immediate && s.phase < 1.8) {
        const side = home.x < w / 2 ? -1 : 1;
        const part = s.phase / 1.8;
        s.x = home.x + side * w * 0.46 * part;
        s.y = home.y + extent * (sin(part * 4.5 + side) * 0.17 * part + s.breadth * 0.066);
        s.vx = s.vy = 0;
      } else if (immediate || fresh) {
        const drift = immediate ? 0 : random() ** 5 * extent * 0.07;
        s.x = home.x + cos(s.phase) * drift;
        s.y = home.y + sin(s.phase) * drift;
        s.vx = s.vy = 0;
      } else {
        s.vx += (random() - 0.5) * extent * 1.4;
        s.vy += (random() - 0.5) * extent * 1.75;
      }
    });
    return true;
  }

  scatter(at: Point) {
    this.pulse = { ...at, time: this.time };
  }

  // A chain of lagging points retains the path of a long press. Transverse
  // waves travel down that spine even when the visitor holds still.
  private lead(at: Point, dt: number, scale: number) {
    if (!this.wake.length) this.wake = Array.from({ length: 40 }, () => ({ ...at }));
    const blend = 1 - Math.exp(-dt * 34);
    const t = this.time;
    for (let i = this.wake.length - 1; i >= 0; i--) {
      const p = this.wake[i];
      const front = this.wake[i - 1] ?? at;
      p.x += (front.x - p.x) * blend;
      p.y += (front.y - p.y) * blend;
    }
    return this.wake.map(({ x, y }, i) => {
      const a = t * 2.1 - i * 0.14;
      const b = t * 1.2 + i * 0.1;
      return {
        x: x + scale * (0.16 * cos(a) + 0.09 * sin(b)),
        y: y + scale * (0.105 * sin(a) + 0.047 * cos(b * 2)),
        r: scale * (0.021 + 0.048 * (0.5 + 0.5 * sin(3 * b))),
      };
    });
  }

  draw(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    dt: number,
    pointer: Point | null,
    drawing: boolean,
    leader: Point | null,
  ) {
    this.time += dt;
    const t = this.time;
    const short = min(w, h);
    const radius = short * 0.13;
    const wake = leader ? this.lead(leader, dt, short) : null;
    if (!leader && this.wake.length) this.wake = [];
    if (dt === 0) this.release = drawing ? 1 : 0;
    this.release += ((drawing ? 1 : 0) - this.release) * (1 - Math.exp(-5 * dt));
    const shape = this.form.kind === "shape" ? this.form.shape : null;
    const beat = shape === "heart" ? 1 + max(0, sin(t * 3.9)) ** 8 * 0.095 : 1;
    const flap = shape === "butterfly" ? 0.87 + 0.13 * cos(t * 3.4) : 1;
    const swell = shape === "fish" || shape === "whale";
    const age = this.pulse ? t - this.pulse.time : Infinity;
    const wave = age * short * 1.5;
    const spacing = this.gap;
    const span = max(1.8, spacing * 3.05);
    ctx.globalAlpha = 1 - 0.77 * this.release;
    if (!this.sheet || this.ink !== ctx.fillStyle) {
      this.ink = String(ctx.fillStyle);
      this.sheet = atlas(this.ink);
    }
    for (const s of this.birds) {
      const { x, y } = s.home;
      const along = x / w;
      const wing = sin(s.speed * t * 2 + s.phase);
      const current = sin(along * 13 + t * 2.1 + (y / short) * 5);
      let tx =
        w / 2 +
        (x - w / 2) * beat * flap +
        spacing * (0.8 * cos(t * 1.4 + s.phase) + 0.65 * current);
      let ty =
        this.center +
        (y - this.center) * beat +
        spacing * (0.7 * sin(t * 1.8 + s.phase) + 0.68 * current);
      if (swell) ty += sin(along * 21 + t * 3) * short * 0.018;
      if (shape === "butterfly" || shape === "bird") ty += sin(t * 2.2) * short * 0.016;
      if (this.release > 0.001) {
        tx += this.release * w * (0.07 * sin(t + s.phase) + (along - 0.5) * 0.58);
        ty += this.release * h * (0.07 * cos(t * 2 + s.phase) - 0.11);
      }
      if (wake) {
        const i = Math.floor(s.trail);
        const p = wake[i],
          q = wake[i + 1];
        const a = s.phase + t * 0.23 * s.speed;
        tx = p.x + (q.x - p.x) * (s.trail - i) + cos(a) * s.breadth * p.r;
        ty = p.y + (q.y - p.y) * (s.trail - i) + sin(a) * s.breadth * p.r;
      }
      if (!wake && pointer && !drawing) {
        const dx = tx - pointer.x,
          dy = ty - pointer.y;
        const r2 = dx * dx + dy * dy;
        if (r2 < radius * radius) {
          const r = Math.sqrt(r2) + 0.001;
          const f = ((radius - r) ** 2 / radius / r) * 0.88;
          tx += (dx - dy * 0.37) * f;
          ty += (dy + dx * 0.37) * f;
        }
      }
      if (!wake && this.pulse && age < 1.25) {
        const dx = s.x - this.pulse.x,
          dy = s.y - this.pulse.y;
        const r = Math.max(radius * 0.5, Math.sqrt(dx * dx + dy * dy));
        const force = max(0, 1 - Math.abs(r - wave) / radius);
        tx += ((dx + sin(s.phase) * radius) * force * radius) / r;
        ty += ((dy + cos(s.phase) * radius) * force * radius) / r;
      }
      // Damped flight with a tangential component on long journeys. Each
      // bird has a different response time, producing a trailing edge.
      const dx = tx - s.x,
        dy = ty - s.y;
      const curl = min(0.6, ((dx * dx + dy * dy) / (short * short)) * 16);
      const speed = s.spring * (wake ? 1.54 : 1);
      const k = speed * speed * dt;
      const damping = 1 / (1 + 1.58 * speed * dt);
      s.vx = (s.vx + (dx - dy * curl) * k) * damping;
      s.vy = (s.vy + (dy + dx * curl) * k) * damping;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const tilt = s.bank + current * 0.35 + min(0.95, max(-0.95, s.vx / short));
      const edge = s.size * span * 1.52;
      const col = min(16, max(0, Math.round(tilt / 0.17) + 8));
      const row = Math.round(4 + 4 * wing);
      ctx.drawImage(
        this.sheet,
        col * 32,
        row * 32,
        32,
        32,
        s.x - edge * 0.5,
        s.y - edge * 0.5,
        edge,
        edge,
      );
    }
    ctx.globalAlpha = 1;
    this.passers(ctx, w, h);
  }

  private passers(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const t = this.time,
      short = min(w, h);
    const ratio = w / h < 0.93;
    const total = ratio ? 44 : 85;
    for (let i = 0; i < total; i++) {
      const s = this.wanderers[i];
      const near = i < 14;
      const right = i % 2 === 0;
      const a = (i / total + t * (near ? 0.019 : 0.009) + 0.045 * sin(s.phase)) % 1;
      const u = right ? a : 1 - a;
      const x = w * (1.2 * u - 0.1);
      const v = sin(a * 4.7 + t * 0.23 + (right ? 0 : 1.8));
      const side = Math.abs((x - w * 0.5) / w) * 2;
      const arc = min(1, Math.pow(side, 2.8) * 1.7);
      const band = near ? 0.24 : 0.205;
      const y = h * (0.17 + 0.035 * v + 0.028 * sin(s.phase + t * 0.55) + arc * (band + 0.1 * v));
      const size = short * (near ? 0.041 : 0.014) * s.size;
      const flap = sin(t * s.speed + s.phase);
      const bank = s.bank * 0.82 + 0.25 * sin(t + s.phase);
      const clearHeader = min(1, max(0, (y - min(h * 0.17, 90)) / 32));
      ctx.globalAlpha = min(1, 0.58 + side * 0.87) * (near ? 1 : 0.82) * clearHeader;
      glider(ctx, x, y, size, bank, flap);
    }
    ctx.globalAlpha = 1;
  }
}
