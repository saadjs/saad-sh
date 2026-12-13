import { Link, useNavigate } from "@tanstack/react-router";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
} from "react";
import { GitHubIcon } from "#/components/icons/GitHubIcon";
import { Icon } from "#/components/sky/Icon";
import { builds, chapters, reel, type Build, type Film } from "#/lib/astra";
import { siteConfig } from "#/site.config";
import { Mark } from "./Mark";

const copy = siteConfig.astra;
export type Panel = "index" | "build" | "reel";

export function Source({ build }: { build: Build }) {
  if (build.kind === "film") return null;
  return (
    <a
      className="astra-source"
      href={build.repo}
      target="_blank"
      rel="noreferrer"
      aria-label={copy.githubLabel(build.name)}
    >
      <GitHubIcon width={23} height={23} />
      <span>{copy.github}</span>
    </a>
  );
}

export function Deployment({ url, compact }: { url: string; compact?: boolean }) {
  const host = new URL(url).hostname;
  return (
    <a
      className="astra-deployment"
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={copy.visit(host)}
      title={copy.visit(host)}
    >
      {!compact && <span>{host}</span>}
      <Icon name="arrow" />
    </a>
  );
}

type PickBuild = (event: MouseEvent<HTMLAnchorElement>, build: Build) => void;

function Index({ active, close, pick }: { active: Build; close: () => void; pick: PickBuild }) {
  return (
    <>
      <header className="astra-windowbar">
        <h2 id="astra-window-title">{copy.index}</h2>
        <button type="button" aria-label={copy.close} onClick={close}>
          <Icon name="close" />
        </button>
      </header>
      <ol className="astra-list">
        {builds.map((item) => (
          <li key={item.id}>
            <Link
              to="/astra"
              search={(prev) => ({ ...prev, build: item.id })}
              onClick={(event) => pick(event, item)}
              aria-current={item === active ? "page" : undefined}
              className="astra-pick"
            >
              <img width="160" height="90" src={item.thumbnail} alt="" loading="lazy" />
              <span>
                <strong>{item.name}</strong>
                {item.stack.join(" · ")}
              </span>
            </Link>
            <div className="astra-host">
              {item.live && <Deployment url={item.live} />}
              {item.kind === "film" ? (
                <span>
                  {copy.labels.film} · {item.film.duration}
                </span>
              ) : (
                <span>{item.deployment}</span>
              )}
            </div>
            <Source build={item} />
          </li>
        ))}
      </ol>
      <Link to={siteConfig.routes.projects} className="astra-projects">
        {copy.projects} <Mark name="right" />
      </Link>
    </>
  );
}

type Playback = { muted: boolean; captions?: TextTrackMode };

function Movie({
  film,
  title,
  preferences,
  pick,
}: {
  film: Film;
  title: string;
  preferences: RefObject<Playback | null>;
  pick: PickBuild;
}) {
  const [error, setError] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const list = useRef<HTMLElement>(null);
  const [active, setActive] = useState(-1);

  // Read native controls before the player and its text tracks are detached.
  // Keep the viewer's choices for this gallery visit without storing them on disk.
  useLayoutEffect(() => {
    const player = video.current;
    if (!player) return;
    const saved = preferences.current;
    if (saved) {
      player.muted = saved.muted;
      if (saved.captions && player.textTracks[0]) player.textTracks[0].mode = saved.captions;
    }
    return () => {
      preferences.current = { muted: player.muted, captions: player.textTracks[0]?.mode };
    };
  }, [preferences]);

  useEffect(() => {
    // Following playback must not scroll a keyboard user's focused chapter away.
    const focus = document.activeElement;
    if (focus?.matches(":focus-visible") && list.current?.contains(focus)) return;
    list.current?.children[active]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
  return error ? (
    <p role="alert" className="astra-playback-error">
      {copy.videoError}{" "}
      <a href={film.src} target="_blank" rel="noreferrer">
        {copy.openFile}
      </a>
    </p>
  ) : (
    <>
      <video
        ref={video}
        src={film.src}
        poster={film.poster}
        aria-label={title}
        onError={() => setError(true)}
        onTimeUpdate={
          film === reel
            ? (event) => {
                const time = event.currentTarget.currentTime;
                setActive(
                  chapters.findIndex(
                    ({ start }, i) => start <= time && time < (chapters[i + 1]?.start ?? Infinity),
                  ),
                );
              }
            : undefined
        }
        controls
        autoPlay
        playsInline
      >
        <track kind="captions" src={film.captions} srcLang="en" label={copy.english} />
      </video>
      {film === reel && (
        <nav className="astra-chapters" aria-label={copy.chapters} ref={list}>
          {chapters.map(({ build, start }, i) => (
            <div key={build.id}>
              <button
                type="button"
                title={copy.seek(build.name)}
                aria-current={active === i ? "step" : undefined}
                onClick={() => {
                  const player = video.current!;
                  player.currentTime = start;
                  void player.play().catch(() => {});
                }}
              >
                <img src={build.thumbnail} alt="" width={96} height={54} />
                <span>
                  {build.name}
                  <time dateTime={`PT${start}S`}>
                    {Math.floor(start / 60)}:{String(start % 60).padStart(2, "0")}
                  </time>
                </span>
              </button>
              <Link
                to="/astra"
                search={(prev) => ({ ...prev, build: build.id })}
                onClick={(event) => pick(event, build)}
                aria-label={copy.viewBuild(build.name)}
                title={copy.viewBuild(build.name)}
              >
                <span>{copy.view}</span>
                <Mark name="right" />
              </Link>
            </div>
          ))}
        </nav>
      )}
    </>
  );
}

function Live({ build }: { build: Build & { live: string } }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="astra-embed">
      {!loaded && <output>{copy.loading(build.name)}</output>}
      <iframe
        data-astra-preview=""
        title={build.name}
        src={build.live === siteConfig.url ? siteConfig.routes.home : build.live}
        onLoad={(event) => {
          setLoaded(true);
          // Focus can stay on the frame element after its initial document is replaced.
          const frame = event.currentTarget;
          if (document.activeElement === frame) frame.contentWindow?.focus();
        }}
        allow="gamepad"
        allowFullScreen
      />
    </div>
  );
}

interface ViewerProps {
  panel: Panel | null;
  build: Build;
  onClose: () => void;
}

export function Viewer({ panel, build, onClose }: ViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const preferences = useRef<Playback | null>(null);
  const pendingBuild = useRef<string | null>(null);
  const navigate = useNavigate({ from: "/astra" });
  const index = panel === "index" || !panel;
  const title = panel === "reel" ? copy.reelTitle : build.name;
  const close = () => dialog.current?.close();
  const pick: PickBuild = (event, item) => {
    if (event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
    event.preventDefault();
    pendingBuild.current = item.id;
    close();
  };
  const movieProps = { title, preferences, pick };

  useEffect(() => {
    const el = dialog.current!;
    if (!panel) {
      if (el.open) el.close();
      // Replace the gallery entry after Back has removed the dialog entry.
      // Picking from the index or reel should leave the same history as the strip.
      const id = pendingBuild.current;
      if (id) {
        pendingBuild.current = null;
        void navigate({
          search: (prev) => ({ ...prev, build: id }),
          replace: true,
          resetScroll: false,
        });
      }
      return;
    }
    el.showModal();
    el.scrollTop = 0;
    // The dialog defaults to Back, which would consume a game's first Space or Enter.
    el.querySelector<HTMLElement>("iframe, video")?.focus({ preventScroll: true });
  }, [panel, navigate]);

  return (
    <dialog
      ref={dialog}
      className={index ? "astra-index" : "astra-player"}
      aria-labelledby="astra-window-title"
      closedby="any"
      onClose={panel ? onClose : undefined}
    >
      {index ? (
        <Index active={build} close={close} pick={pick} />
      ) : (
        <>
          <header className="astra-windowbar">
            <button type="button" onClick={close} aria-label={copy.back}>
              <Mark name="left" />
              <span>{copy.back}</span>
            </button>
            <h2 id="astra-window-title">{title}</h2>
            {panel === "build" && build.live && <Deployment url={build.live} />}
          </header>
          {panel === "reel" ? (
            <Movie film={reel} {...movieProps} />
          ) : build.kind === "film" ? (
            <Movie film={build.film} {...movieProps} />
          ) : (
            <Live build={build} />
          )}
        </>
      )}
    </dialog>
  );
}
