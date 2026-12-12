import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { siteConfig } from "#/site.config";
import { Icon, SwiftMark, type SymbolName } from "./Icon";
import { Panel, type PanelName } from "./Panel";
import { mountStage, type Stage } from "./stage";
import { postcard, readSky } from "./postcard";
import { soundscape, type SoundState } from "./sound";
import { tallMedia, squareMedia } from "./framing";
import { shapes } from "./labels";
import { recall, type Study, type Lesson } from "./recognition";
import type { Drawing } from "./strokes";
import type { Formation } from "./formation";

const { sky: copy, author } = siteConfig;

function Tool({
  icon,
  label,
  click,
  showLabel = false,
}: {
  icon: SymbolName;
  label: string;
  click: () => void;
  showLabel?: boolean;
}) {
  return (
    <button className="sky-tool" type="button" aria-label={label} onClick={click} data-tip={label}>
      <Icon name={icon} />
      {showLabel && <span>{label}</span>}
    </button>
  );
}

function Backdrop({ night }: { night: boolean }) {
  const name = night ? "night" : "sunset";
  return (
    <picture>
      <source media={tallMedia} srcSet={`/static/sky/${name}-tall.webp`} />
      <source media={squareMedia} srcSet={`/static/sky/${name}-square.webp`} />
      <img
        src={`/static/sky/${name}.webp`}
        alt=""
        className="sky-scene"
        data-scene={name}
        fetchPriority={night ? "low" : "high"}
        draggable={false}
      />
    </picture>
  );
}

function Cue() {
  return (
    <div className="sky-cue" aria-hidden="true">
      {copy.hint}
      <svg
        width="66"
        height="40"
        viewBox="0 0 66 40"
        stroke="currentColor"
        fill="none"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 28C23 39 48 32 39 24C33 18 24 36 43 30Q56 26 60 6M51 13L60 5l4 11" />
      </svg>
    </div>
  );
}

type Memory = { drawing: Drawing; example: Study | null; learned?: Lesson };
function resultFor(last: Memory): Formation {
  if (last.learned) return { kind: "text", text: last.learned.word };
  if (last.example?.prediction) return { kind: "shape", shape: last.example.prediction.shape };
  return { kind: "sketch", drawing: last.drawing };
}

export function Sky() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Stage>(undefined);
  const audio = useRef<ReturnType<typeof soundscape> | null>(null);
  const [audioState, setAudioState] = useState<SoundState>("off");
  const sound = audioState === "playing";
  const [active, setActive] = useState(false);
  const [night, setNight] = useState(false);
  const [paused, setPaused] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [panel, setPanel] = useState<PanelName | null>(null);
  const [form, setForm] = useState<Formation>({ kind: "name" });
  const [last, setLast] = useState<Memory | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);

  const choose = useCallback((next: Formation, keep = false) => {
    if (!engine.current?.show(next)) return false;
    if (!keep) setLast(null);
    setForm(next);
    setPanel(null);
    audio.current?.note(0.43);
    audio.current?.note(0.67, 0.23);
    if (next.kind === "shape") {
      if (next.shape === "moon" || next.shape === "star") setNight(true);
      if (next.shape === "sun" || next.shape === "rainbow") setNight(false);
    }
    return true;
  }, []);

  const reset = useCallback(() => choose({ kind: "name" }), [choose]);

  const submit = useEffectEvent((lines: Drawing, example: Study | null) => {
    const learned = example ? recall(lessons, example) : undefined;
    const memory = { drawing: lines, example, learned };
    setLast(memory);
    if (!choose(resultFor(memory), true)) choose({ kind: "sketch", drawing: lines }, true);
  });

  useEffect(() => {
    const stage = mountStage(canvas.current!, {
      drawing: setDrawing,
      flip: () => setNight((n) => !n),
      submit,
      note: (height) => audio.current?.note(height),
    });
    if (!stage) return;
    engine.current = stage;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function motion() {
      setPaused(reduced.matches);
    }
    function fromHash(event?: HashChangeEvent) {
      const entry = readSky(location.hash);
      if (entry) {
        choose(entry.form);
        setNight(entry.night);
      } else if (!location.hash && event?.oldURL && readSky(new URL(event.oldURL).hash)) {
        reset();
        setNight(false);
      }
    }
    function start() {
      motion();
      fromHash();
      setActive(true);
    }
    start();
    window.addEventListener("hashchange", fromHash);
    reduced.addEventListener("change", motion);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]") && !e.defaultPrevented)
        reset();
    };
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("hashchange", fromHash);
      reduced.removeEventListener("change", motion);
      audio.current?.close();
      audio.current = null;
      stage.destroy();
      engine.current = undefined;
    };
  }, [choose, reset]);

  useEffect(() => {
    engine.current?.setNight(night);
    const bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!bar) return;
    const previous = bar.content;
    bar.content = getComputedStyle(document.body).backgroundColor;
    return () => {
      bar.content = previous;
    };
  }, [night]);
  useEffect(() => {
    engine.current?.setPaused(paused);
  }, [paused]);

  function openPanel(next: PanelName) {
    // Complete pending strokes before opening a dialog so recognition can't
    // dismiss it while the visitor is typing.
    engine.current?.finishDrawing();
    setPanel(next);
  }

  function teach(word: string) {
    if (!last?.example || !choose({ kind: "text", text: word }, true)) return false;
    const lesson = { signature: last.example.signature, word };
    setLessons([...lessons.filter((item) => item !== last.learned), lesson]);
    setLast({ ...last, learned: lesson });
    return true;
  }

  function forget() {
    setLessons(panel === "info" ? [] : lessons.filter((item) => item !== last?.learned));
    if (last?.learned) {
      const memory = { ...last, learned: undefined };
      setLast(memory);
      choose(resultFor(memory), true);
    }
    setPanel(null);
  }

  function toggleSound() {
    if (audio.current) {
      audio.current.close();
      audio.current = null;
      setAudioState("off");
      return;
    }
    try {
      audio.current = soundscape((state) => {
        if (state === "failed") audio.current = null;
        setAudioState(state);
      });
    } catch {
      setAudioState("failed");
    }
  }

  function shuffle() {
    const options = shapes.filter((shape) => form.kind !== "shape" || form.shape !== shape);
    choose({ kind: "shape", shape: options[Math.floor(Math.random() * options.length)] });
  }

  const capture = useCallback(async () => {
    const view = canvas.current!;
    const scene = view.parentElement!.querySelector<HTMLImageElement>(
      night ? '[data-scene="night"]' : '[data-scene="sunset"]',
    );
    if (!scene) return null;
    await scene.decode();
    return postcard(scene, view);
  }, [night]);

  const selected =
    form.kind === "shape"
      ? form.shape
      : form.kind === "text"
        ? form.text
        : form.kind === "sketch"
          ? copy.sketch
          : author.name;
  return (
    <div
      className="sky"
      data-night={night}
      data-drawing={drawing}
      data-active={active}
      data-paused={paused}
    >
      <Backdrop night={false} />
      <Backdrop night />
      <canvas ref={canvas} className="sky-birds" aria-label={copy.label}>
        {copy.unavailable}
      </canvas>
      <header className="sky-header">
        <button
          type="button"
          onClick={reset}
          className="sky-logo"
          aria-label={`${siteConfig.name} · ${copy.home}`}
        >
          <SwiftMark />
          {siteConfig.name}
        </button>
        <nav aria-label={copy.nav}>
          <a
            aria-haspopup="dialog"
            href={siteConfig.routes.projects}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                e.preventDefault();
                openPanel("projects");
              }
            }}
          >
            {copy.projects}
          </a>
          <a
            aria-haspopup="dialog"
            href={siteConfig.routes.about}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                e.preventDefault();
                openPanel("about");
              }
            }}
          >
            {copy.about}
          </a>
          <a href={author.github} className="sky-github" target="_blank" rel="noreferrer">
            {copy.github}
            <Icon name="arrow" />
          </a>
          <button
            className="sky-mode"
            aria-label={night ? copy.day : copy.night}
            title={night ? copy.day : copy.night}
            type="button"
            onClick={() => {
              setNight(!night);
              audio.current?.note(night ? 0.58 : 0.17);
            }}
          >
            <Icon name={night ? "sun" : "moon"} />
          </button>
        </nav>
      </header>
      <h1 className="sky-name">{author.name}</h1>
      {form.kind === "name" && (
        <div className="sky-intro">
          <p>{author.occupation}</p>
          <Cue />
        </div>
      )}
      <output className="sr-only">{selected}</output>
      {form.kind !== "name" && (
        <div className="sky-caption">
          {last?.example ? (
            <div className="sky-choices">
              {(last.learned || last.example.prediction) && (
                <button
                  type="button"
                  aria-pressed={form.kind !== "sketch"}
                  onClick={() => choose(resultFor(last), true)}
                >
                  <Icon name={last.learned ? "check" : "shapes"} />
                  <span>{last.learned ? copy.learned : last.example.prediction?.shape}</span>
                </button>
              )}
              <button
                type="button"
                aria-pressed={form.kind === "sketch"}
                onClick={() => choose({ kind: "sketch", drawing: last.drawing }, true)}
              >
                <Icon name="pen" />
                {copy.sketch}
              </button>
              <button type="button" className="sky-teach" onClick={() => openPanel("teach")}>
                {last.learned ? copy.edit : copy.teach}
              </button>
            </div>
          ) : (
            form.kind !== "text" && <p>{selected}</p>
          )}
        </div>
      )}
      <footer className="sky-footer">
        <button
          className="sky-sound sky-edge"
          type="button"
          aria-pressed={sound}
          aria-busy={audioState === "starting"}
          aria-label={sound ? copy.soundOn : copy.soundOff}
          onClick={toggleSound}
        >
          {!sound && <Icon name="muted" />}
          <i aria-hidden="true">
            <b />
            <b />
            <b />
            <b />
            <b />
          </i>
          <span>{sound ? copy.soundOn : copy.soundOff}</span>
        </button>
        {audioState === "failed" && (
          <div className="sky-audio-error" role="alert">
            <button type="button" onClick={toggleSound}>
              <Icon name="reset" />
              {copy.audioError}
            </button>
          </div>
        )}
        <fieldset className="sky-dock" aria-label={copy.tools}>
          <Tool icon="shapes" label={copy.shapes} click={() => openPanel("shapes")} showLabel />
          <Tool icon="type" label={copy.type} click={() => openPanel("type")} showLabel />
          <div className="sky-rule" />
          <Tool icon="shuffle" label={copy.shuffle} click={shuffle} />
          <Tool icon="reset" label={copy.reset} click={reset} />
          <Tool icon="camera" label={copy.capture} click={() => openPanel("camera")} />
        </fieldset>
        <button
          type="button"
          className="sky-edge sky-help"
          aria-label={copy.info}
          onClick={() => openPanel("info")}
        >
          <Icon name="help" />
          <span>{copy.info}</span>
        </button>
      </footer>
      {panel && (
        <Panel
          panel={panel}
          count={lessons.length}
          drawing={last?.drawing}
          learned={last?.learned}
          forget={forget}
          teach={teach}
          form={form}
          capture={capture}
          night={night}
          paused={paused}
          toggleMotion={() => setPaused((p) => !p)}
          choose={choose}
          close={() => setPanel(null)}
        />
      )}
    </div>
  );
}
