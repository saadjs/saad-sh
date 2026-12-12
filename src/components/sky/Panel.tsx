import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { projects } from "#/lib/projects";
import { useClipboard } from "#/hooks/useClipboard";
import { siteConfig } from "#/site.config";
import type { Formation } from "./formation";
import type { Lesson } from "./recognition";
import { bounds, type Drawing } from "./strokes";
import { Icon } from "./Icon";
import { shapes } from "./labels";
import { silhouettes } from "./silhouettes";
import { skyHash, textLimit } from "./postcard";

const { sky: copy, author } = siteConfig;
const headings = {
  teach: copy.teachTitle,
  about: author.name,
  projects: copy.projectsTitle,
  type: copy.textTitle,
  info: copy.helpTitle,
  shapes: copy.shapes,
  camera: copy.capture,
};
export type PanelName = keyof typeof headings;

function Work() {
  return (
    <>
      <div className="sky-projects">
        <Link to={siteConfig.routes.astra} target="_top">
          <span>
            <strong>{siteConfig.astra.title}</strong>
            <small>{siteConfig.astra.description}</small>
          </span>
          <Icon name="arrow" />
        </Link>
        {projects.slice(0, 6).map((p) => (
          <a key={p.name} href={p.links[0].href} target="_blank" rel="noreferrer">
            <span>
              <strong>{p.name}</strong>
              <small>{p.description}</small>
            </span>
            <Icon name="arrow" />
          </a>
        ))}
      </div>
      <Link className="sky-action" to="/projects">
        {copy.allProjects} <Icon name="arrow" />
      </Link>
    </>
  );
}

function About() {
  return (
    <>
      <img className="sky-portrait" width={72} height={72} src={author.avatarSmall} alt="" />
      <p>{copy.bio}</p>
      <div className="sky-external">
        <a href={author.github} target="_blank" rel="noreferrer">
          {copy.github} <Icon name="arrow" />
        </a>
        <a href={author.linkedin} target="_blank" rel="noreferrer">
          {copy.linkedin} <Icon name="arrow" />
        </a>
      </div>
      <a className="sky-action" href={`mailto:${author.email}`}>
        {copy.hello} <Icon name="arrow" />
      </a>
    </>
  );
}

type Capture = () => Promise<File | null>;

function Picture({ capture, form, night }: { capture: Capture; form: Formation; night: boolean }) {
  const { status, copy: toClipboard } = useClipboard();
  const [photo, setPhoto] = useState<{ url: string; file: File } | null>();
  const [shareError, setShareError] = useState(false);
  const link = new URL("/" + skyHash(form, night), document.baseURI).href;

  useEffect(() => {
    let closed = false;
    let url: string | undefined;
    void capture()
      .then((file) => {
        if (closed) return;
        if (!file) return setPhoto(null);
        url = URL.createObjectURL(file);
        setPhoto({ url, file });
      })
      .catch(() => {
        if (!closed) setPhoto(null);
      });
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [capture]);

  async function share(file: File) {
    setShareError(false);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setShareError(true);
    }
  }

  return (
    <>
      {photo === undefined ? (
        <output>{copy.creating}</output>
      ) : photo ? (
        <>
          <img src={photo.url} alt={copy.capture} className="sky-card" />
          <a className="sky-action" href={photo.url} download={photo.file.name}>
            <Icon name="download" />
            {copy.download}
          </a>
        </>
      ) : (
        <p role="alert">{copy.imageError}</p>
      )}
      <div className="sky-sharing">
        {photo && navigator.canShare?.({ files: [photo.file] }) && (
          <button type="button" className="sky-link" onClick={() => void share(photo.file)}>
            <Icon name="share" />
            {copy.share}
          </button>
        )}
        {form.kind !== "sketch" && location.protocol !== "file:" && (
          <button type="button" className="sky-link" onClick={() => void toClipboard(() => link)}>
            <Icon name={status === "copied" ? "check" : "link"} />
            {status === "copied" ? copy.copied : copy.link}
          </button>
        )}
      </div>
      {shareError && <p role="alert">{copy.shareError}</p>}
      {status === "error" && (
        <input
          aria-label={copy.linkLabel}
          readOnly
          onFocus={(e) => e.currentTarget.select()}
          value={link}
        />
      )}
    </>
  );
}

function Example({ drawing }: { drawing: Drawing }) {
  const { left, top, width, height } = bounds(drawing);
  const pen = Math.max(width, height) * 0.035;
  return (
    <svg
      className="sky-example"
      width="92"
      height="72"
      viewBox={`${left - pen} ${top - pen} ${width + pen * 2} ${height + pen * 2}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={pen}
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-label={copy.sketch}
    >
      {drawing.map((line, i) => (
        <polyline key={i} points={line.map((p) => p.x + "," + p.y).join(" ")} />
      ))}
    </svg>
  );
}

interface Props {
  drawing?: Drawing;
  learned?: Lesson;
  count: number;
  forget: () => void;
  teach: (word: string) => boolean;
  panel: PanelName;
  form: Formation;
  capture: Capture;
  night: boolean;
  paused: boolean;
  toggleMotion: () => void;
  choose: (form: Formation) => boolean;
  close: () => void;
}

export function Panel({
  drawing,
  count,
  learned,
  forget,
  teach,
  panel,
  form,
  capture,
  night,
  paused,
  toggleMotion,
  choose,
  close,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(
    panel === "teach" ? (learned?.word ?? "") : form.kind === "text" ? form.text : "",
  );
  const [error, setError] = useState(false);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.setAttribute("closedby", "any");
    dialog.querySelector("input")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="sky-panel" aria-labelledby="sky-title" onCancel={close}>
      <div className="sky-inner">
        <div className="sky-heading">
          <h2 id="sky-title">{headings[panel]}</h2>
          <button type="button" className="sky-x" onClick={close} aria-label={copy.close}>
            <Icon name="close" />
          </button>
        </div>
        {panel === "projects" && <Work />}
        {panel === "about" && <About />}
        {panel === "camera" && <Picture capture={capture} form={form} night={night} />}
        {(panel === "type" || panel === "teach") && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const word = text.trim();
              if (word && !(panel === "teach" ? teach(word) : choose({ kind: "text", text: word })))
                setError(true);
            }}
          >
            {panel === "teach" && drawing && (
              <>
                <Example drawing={drawing} />
                <p>{copy.teachHint}</p>
              </>
            )}
            <input
              maxLength={textLimit}
              type="text"
              autoComplete="off"
              placeholder={copy.placeholder}
              aria-label={copy.textTitle}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setError(false);
              }}
            />
            {panel === "teach" && <small>{copy.memoryHint}</small>}
            {error && <p role="alert">{copy.textError}</p>}
            <button type="submit" className="sky-action" disabled={!text.trim()}>
              {panel === "teach" ? copy.teachAction : copy.confirm}
              <Icon name="arrow" />
            </button>
            {panel === "teach" && learned && (
              <button type="button" className="sky-link" onClick={forget}>
                {copy.forget}
              </button>
            )}
          </form>
        )}
        {panel === "info" && (
          <>
            <p>{copy.help}</p>
            <p>
              {copy.model} {copy.teachIntro}
            </p>
            <small>
              <a href={copy.dataset} target="_blank" rel="noreferrer">
                {copy.credit}
              </a>{" "}
              ·{" "}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                CC BY 4.0
              </a>
            </small>
            <button className="sky-action" type="button" onClick={toggleMotion}>
              <Icon name={paused ? "play" : "pause"} />
              {paused ? copy.play : copy.pause}
            </button>
            {count > 0 && (
              <button type="button" className="sky-link" onClick={forget}>
                {copy.forgetAll} ({count})
              </button>
            )}
          </>
        )}
        {panel === "shapes" && (
          <div className="sky-collection">
            {shapes.map((shape) => (
              <button
                type="button"
                key={shape}
                title={shape}
                aria-label={shape}
                aria-pressed={form.kind === "shape" && form.shape === shape}
                onClick={() => choose({ kind: "shape", shape })}
              >
                <svg
                  viewBox="0 0 100 100"
                  width="30"
                  height="30"
                  fill="currentColor"
                  fillRule="evenodd"
                  aria-hidden="true"
                >
                  <path d={silhouettes[shape]} />
                </svg>
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}
