import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { CopyLinkField } from "#/components/CopyLinkField";
import { Icon, SwiftMark } from "#/components/sky/Icon";
import { useClipboard } from "#/hooks/useClipboard";
import { astraPath, builds, reel, type Build } from "#/lib/astra";
import { siteConfig } from "#/site.config";
import { Art } from "./Art";
import { Mark } from "./Mark";
import { Deployment, Source, Viewer, type Panel } from "./Viewer";

const copy = siteConfig.astra;
const sequence = (n: number) => String(n).padStart(2, "0");
const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribeMotion(notify: () => void) {
  const query = matchMedia(motionQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

function Share({ id }: { id?: string }) {
  const { copy: write, status } = useClipboard();
  const url = () => new URL(astraPath(id), location.origin).href;
  return (
    <div className="astra-share">
      <button
        className="astra-round"
        type="button"
        aria-label={copy.copy}
        title={copy.copy}
        onClick={() => void write(url)}
      >
        <Icon name={status === "copied" ? "check" : "link"} />
      </button>
      <output>{status === "copied" && copy.copied}</output>
      {status === "error" && <CopyLinkField label={copy.manualCopy} url={url()} />}
    </div>
  );
}

function Tile({ build, selected, still }: { build: Build; selected: boolean; still: boolean }) {
  const [over, setOver] = useState(false);
  const [playing, setPlaying] = useState(false);
  const preview = over && !still && build.preview;

  useEffect(() => {
    if (!preview || !navigator.onLine) return;
    // Passing through the strip to another build shouldn't download every clip.
    const timer = setTimeout(() => setPlaying(true), 240);
    return () => {
      clearTimeout(timer);
      setPlaying(false);
    };
  }, [preview]);

  return (
    <Link
      className="astra-tile"
      to="/astra"
      search={(prev) => ({ ...prev, build: build.id })}
      replace
      resetScroll={false}
      viewTransition={!still}
      aria-current={selected ? "page" : undefined}
      onPointerEnter={(event) => {
        // WebKit can synthesize mouse enters while the strip scrolls after a tap.
        setOver(event.pointerType === "mouse" && matchMedia("(any-hover: hover)").matches);
      }}
      onPointerLeave={() => setOver(false)}
      onFocus={(event) => {
        // Arrow navigation also moves focus to the build already on stage.
        if (!selected && event.currentTarget.matches(":focus-visible")) setOver(true);
      }}
      onBlur={() => setOver(false)}
    >
      <span className="astra-caption">{build.name}</span>
      <span className="astra-thumb">
        {/* The entire strip doubles as the offline set of covers. */}
        <img
          src={build.thumbnail}
          alt=""
          width={480}
          height={270}
          fetchPriority={selected ? "auto" : "low"}
        />
        {preview && playing && (
          <video
            src={preview}
            poster={build.thumbnail}
            aria-hidden="true"
            autoPlay
            muted
            loop
            playsInline
            tabIndex={-1}
            onError={() => setPlaying(false)}
          />
        )}
        {build.kind === "film" && (
          <span>
            <Mark name="play" />
            {build.film.duration}
          </span>
        )}
      </span>
    </Link>
  );
}

function Title({ build }: { build: Build }) {
  const [failed, setFailed] = useState(false);
  return (
    <h2 id="astra-name">
      {build.wordmark && !failed ? (
        <img alt={build.name} src={build.wordmark} onError={() => setFailed(true)} />
      ) : (
        build.name
      )}
    </h2>
  );
}

function Feature({ build, launch }: { build: Build; launch: () => void }) {
  const { kind, stack, description } = build;
  return (
    <section className="astra-feature" aria-labelledby="astra-name">
      <div aria-live="polite" aria-atomic="true">
        <div className="astra-copy" key={build.id}>
          <p className="astra-kind">
            <Mark name={kind} /> {build.label ?? copy.labels[kind]}
            {build.kind === "film" && <span>{build.film.duration}</span>}
          </p>
          <Title build={build} />
          <p className="astra-summary">{description}</p>
          <ul className="astra-stack">
            {stack.map((tech) => (
              <li key={tech}>{tech}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="astra-actions">
        <a
          href={build.kind === "film" ? build.film.src : build.live}
          className="astra-launch"
          aria-haspopup="dialog"
          onClick={(event) => {
            if (event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
            event.preventDefault();
            launch();
          }}
        >
          <Mark name="play" />
          {build.action ?? copy.actions[kind]}
        </a>
        <Source build={build} />
        {build.live && <Deployment url={build.live} compact={kind !== "film"} />}
      </div>
    </section>
  );
}

type ShowcaseProps = {
  buildId?: string;
  panel: Panel | null;
  open: (panel: Panel) => void;
  close: () => void;
};

export function Showcase({ buildId, panel, open, close }: ShowcaseProps) {
  const navigate = useNavigate({ from: "/astra" });
  const index = Math.max(
    0,
    builds.findIndex((item) => item.id === buildId),
  );
  const build = builds[index];
  const strip = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const reduced = useSyncExternalStore(
    subscribeMotion,
    () => matchMedia(motionQuery).matches,
    () => true,
  );
  const [paused, setPaused] = useState<boolean>();
  const still = paused ?? reduced;
  const step = (delta: number) => {
    const next = builds[(index + delta + builds.length) % builds.length];
    void navigate({
      search: (prev) => ({ ...prev, build: next.id }),
      replace: true,
      resetScroll: false,
      viewTransition: !still,
    });
  };

  const shortcuts = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey ||
      document.querySelector("dialog[open]") ||
      (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches("input,select,textarea,video")))
    )
      return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    }
  });

  useEffect(() => {
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, []);

  useEffect(() => {
    const rail = strip.current!;
    const selected = rail.children[index] as HTMLElement;
    let width = rail.clientWidth;
    const center = (tile: HTMLElement, behavior: ScrollBehavior) => {
      const left = tile.offsetLeft - (width - tile.offsetWidth) / 2;
      rail.scrollTo({ left, behavior });
    };
    center(selected, still ? "instant" : "smooth");
    if (rail.contains(document.activeElement)) selected.focus({ preventScroll: true });

    // Tab can move focus to another tile without changing the featured build.
    const resize = () => {
      if (width === rail.clientWidth) return;
      width = rail.clientWidth;
      const focused = rail.querySelector<HTMLElement>(".astra-tile:focus-within");
      center(focused ?? selected, "instant");
    };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [index, still]);

  return (
    <div
      className="astra"
      data-build={build.id}
      data-light={build.light}
      data-still={still || !!panel}
    >
      <div
        className="astra-stage"
        onPointerDown={(event) => {
          start.current =
            event.pointerType === "touch" &&
            event.isPrimary &&
            !(event.target instanceof Element && event.target.closest("a,button,input"))
              ? { x: event.clientX, y: event.clientY }
              : null;
        }}
        onPointerCancel={() => {
          start.current = null;
        }}
        onPointerUp={(event) => {
          if (!start.current) return;
          const dx = event.clientX - start.current.x;
          const dy = event.clientY - start.current.y;
          start.current = null;
          if (Math.abs(dx) > Math.max(52, Math.abs(dy) * 1.6)) step(dx < 0 ? 1 : -1);
        }}
      >
        <Art key={build.id} build={build} still={still || !!panel} />
        <header className="astra-top">
          <Link className="astra-brand" aria-label={siteConfig.name} to={siteConfig.routes.home}>
            <SwiftMark /> <span>{siteConfig.name}</span>
          </Link>
          <h1>
            {copy.heading} <strong>{copy.model}</strong>
          </h1>
          <div className="astra-tools">
            <button
              className="astra-reel"
              type="button"
              aria-haspopup="dialog"
              onClick={() => open("reel")}
            >
              <Mark name="play" />
              <span>{copy.reel}</span>
              <span>{copy.shortReel}</span>
              <time dateTime={`PT${reel.duration.replace(":", "M")}S`}>{reel.duration}</time>
            </button>
            <button
              className="astra-round"
              type="button"
              aria-label={still ? copy.resume : copy.pause}
              title={still ? copy.resume : copy.pause}
              onClick={() => setPaused(!still)}
            >
              <Icon name={still ? "play" : "pause"} />
            </button>
            <Share key={buildId} id={buildId} />
          </div>
        </header>
        <Feature build={build} launch={() => open("build")} />
      </div>

      <nav className="astra-shelf" aria-label={copy.browse}>
        <div className="astra-controls">
          <button
            type="button"
            className="astra-index-button"
            aria-haspopup="dialog"
            onClick={() => open("index")}
          >
            <Mark name="index" /> {copy.index}
          </button>
          <span className="astra-rule" />
          <span className="astra-position">
            {sequence(index + 1)} <span>/</span> {sequence(builds.length)}
          </span>
          <button
            className="astra-round"
            type="button"
            aria-label={copy.previous}
            aria-keyshortcuts="ArrowLeft"
            onClick={() => step(-1)}
          >
            <Mark name="left" />
          </button>
          <button
            className="astra-round"
            type="button"
            aria-label={copy.next}
            aria-keyshortcuts="ArrowRight"
            onClick={() => step(1)}
          >
            <Mark name="right" />
          </button>
        </div>
        <div className="astra-strip" ref={strip}>
          {builds.map((item, i) => (
            <Tile key={item.id} build={item} selected={i === index} still={still || !!panel} />
          ))}
        </div>
      </nav>
      <Viewer panel={panel} build={build} onClose={close} />
    </div>
  );
}
