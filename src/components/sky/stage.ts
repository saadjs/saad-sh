import modelData from "./doodles.bin?url&inline";
import { Flock } from "./flock";
import { framing } from "./framing";
import { Lake } from "./lake";
import { displayFont, type Formation } from "./formation";
import { readInlineNetwork, study, type Study } from "./recognition";
import type { Drawing, Point } from "./strokes";

interface Events {
  drawing: (active: boolean) => void;
  flip: () => void;
  submit: (drawing: Drawing, result: Study | null) => void;
  note: (pitch: number) => void;
}

export function mountStage(canvas: HTMLCanvasElement, events: Events) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const ctx = context;
  const flock = new Flock();
  const lake = new Lake();
  const controller = new AbortController();
  const { signal } = controller;
  let width = 1,
    height = 1;
  let frame = 0,
    last = 0;
  let night = false,
    paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let form: Formation = { kind: "name" };
  // Cache the model atomically with the stage, even on a first offline reload.
  const network = readInlineNetwork(modelData);
  let pointer: Point | null = null;
  let pen: number | null = null;
  let origin: Point | null = null;
  let dragging = false;
  let leader: Point | null = null;
  let hold: ReturnType<typeof setTimeout> | undefined;
  let drawing: Drawing = [];
  let settle: ReturnType<typeof setTimeout> | undefined;
  let lastNote = 0;

  function render(now: number) {
    const dt = !last || paused ? 0 : Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, width, height);
    lake.paint(ctx, width, height, dt, night, form.kind === "shape" ? form.shape : null);
    ctx.fillStyle = night ? "#fff4ce" : "#101f2b";
    flock.draw(ctx, width, height, dt, pointer, !!drawing.length, leader);
    if (!drawing.length) return;
    ctx.beginPath();
    for (const stroke of drawing) {
      ctx.moveTo(stroke[0].x, stroke[0].y);
      for (const p of stroke) ctx.lineTo(p.x, p.y);
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = night ? "#fff5ca" : "#162736";
    ctx.shadowColor = night ? "#ffe693" : "#fff1b8";
    ctx.shadowBlur = 7;
    ctx.lineWidth = Math.max(3, Math.min(width, height) * 0.005);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  function tick(now: number) {
    frame = 0;
    if (signal.aborted || document.hidden) return;
    render(now);
    if (!paused) frame = requestAnimationFrame(tick);
  }

  function invalidate() {
    if (!frame && !signal.aborted && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function resetInk() {
    clearTimeout(settle);
    clearTimeout(hold);
    if (leader) events.drawing(false);
    leader = null;
    pen = null;
    origin = null;
    dragging = false;
    if (drawing.length) events.drawing(false);
    drawing = [];
    invalidate();
  }

  function show(next: Formation) {
    resetInk();
    const success = flock.arrange(next, width, height, paused, !last && next.kind === "name");
    if (success) form = next;
    return success;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      2,
      Math.sqrt(4000000 / (rect.width * rect.height)),
    );
    if (!rect.width || !rect.height) return;
    if (
      width === rect.width &&
      height === rect.height &&
      canvas.width === Math.round(rect.width * dpr)
    )
      return;
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    show(form);
  }

  const point = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  function finish() {
    if (!drawing.length) return;
    const complete = drawing;
    resetInk();
    const example = network ? study(network, complete) : null;
    events.submit(complete, example);
  }

  function append(p: Point) {
    const stroke = drawing[drawing.length - 1];
    const tail = stroke[stroke.length - 1];
    if (Math.hypot(tail.x - p.x, tail.y - p.y) > 1.4 && stroke.length < 2048) stroke.push(p);
    const now = performance.now();
    if (now - lastNote > 140) {
      lastNote = now;
      events.note(1 - p.y / height);
    }
  }

  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (pen !== null || !e.isPrimary || e.button !== 0) return;
      clearTimeout(settle);
      pen = e.pointerId;
      canvas.setPointerCapture(pen);
      origin = point(e);
      if (!drawing.length && !paused) {
        hold = setTimeout(() => {
          if (!origin || dragging) return;
          leader = origin;
          events.drawing(true);
          events.note(1 - origin.y / height);
          lastNote = performance.now();
        }, 410);
      }
      pointer = null;
      dragging = false;
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!e.isPrimary) return;
      const p = point(e);
      if (!origin || pen !== e.pointerId) {
        if (e.pointerType === "mouse") pointer = p;
        return;
      }
      if (leader) {
        leader = p;
        if (performance.now() - lastNote > 220) {
          events.note(1 - p.y / height);
          lastNote = performance.now();
        }
        return;
      }
      if (!dragging && Math.hypot(p.x - origin.x, p.y - origin.y) > 6) {
        clearTimeout(hold);
        dragging = true;
        if (!drawing.length) events.drawing(true);
        drawing.push([origin]);
      }
      if (dragging) {
        const samples = e.getCoalescedEvents?.() ?? [];
        for (const sample of samples) append(point(sample));
        append(p);
        invalidate();
      }
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      if (pen !== e.pointerId || !origin) return;
      clearTimeout(hold);
      if (leader) {
        resetInk();
        return;
      }
      const p = point(e);
      if (dragging) append(p);
      else if (drawing.length) drawing.push([p]);
      else {
        const frame = framing(width, height);
        const near = (x: number, y: number) =>
          Math.hypot(x - p.x, y - p.y) < Math.max(24, Math.min(width, height) * 0.047);
        if (near(frame.sunX, frame.sunY) || near(frame.towerX, frame.towerY)) events.flip();
        else if (p.y > frame.water) lake.drop(p);
        else flock.scatter(p);
        events.note(1 - p.y / height);
      }
      pen = null;
      pointer = null;
      origin = null;
      dragging = false;
      if (drawing.length >= 40) finish();
      else if (drawing.length) settle = setTimeout(finish, 950);
      invalidate();
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerleave",
    () => {
      pointer = null;
    },
    { signal },
  );
  canvas.addEventListener(
    "lostpointercapture",
    (e) => {
      if (e.pointerId === pen) resetInk();
    },
    { signal },
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        pointer = null;
        last = 0;
      } else invalidate();
    },
    { signal },
  );
  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
  window.addEventListener(
    "blur",
    () => {
      pointer = null;
      if (pen !== null) resetInk();
    },
    { signal },
  );
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  if (!document.fonts.check(displayFont))
    void document.fonts
      .load(displayFont)
      .then(() => {
        if (!signal.aborted && (form.kind === "name" || form.kind === "text")) {
          flock.arrange(form, width, height, paused, true);
          invalidate();
        }
      })
      .catch(() => {});

  return {
    show,
    finishDrawing: finish,
    setNight(value: boolean) {
      night = value;
      invalidate();
    },
    setPaused(value: boolean) {
      if (value === paused) return;
      paused = value;
      last = 0;
      if (paused) flock.arrange(form, width, height, true);
      invalidate();
    },
    destroy() {
      clearTimeout(settle);
      clearTimeout(hold);
      observer.disconnect();
      controller.abort();
      cancelAnimationFrame(frame);
    },
  };
}
export type Stage = ReturnType<typeof mountStage>;
