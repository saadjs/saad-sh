import { useState, type ComponentProps } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Showcase } from "#/components/astra/Showcase";
import { Viewer, type Panel } from "#/components/astra/Viewer";
import { builds, chapters, reel } from "#/lib/astra";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({
    to,
    children,
    onClick,
    className,
    onFocus,
    onBlur,
    onPointerEnter,
    onPointerLeave,
  }: ComponentProps<"a"> & { to: string }) => (
    <a
      href={to}
      className={className}
      onClick={onClick}
      onFocus={onFocus}
      onBlur={onBlur}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      {children}
    </a>
  ),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", (query: string) =>
    Object.assign(new EventTarget(), { matches: query === "(any-hover: hover)" }),
  );
  HTMLElement.prototype.scrollTo = vi.fn();
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});

afterEach(() => {
  cleanup();
  navigate.mockClear();
  for (const method of ["scrollTo", "scrollIntoView"])
    Reflect.deleteProperty(HTMLElement.prototype, method);
  for (const method of ["showModal", "close"])
    Reflect.deleteProperty(HTMLDialogElement.prototype, method);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function show(id?: string) {
  function Gallery() {
    const [panel, setPanel] = useState<Panel | null>(null);
    return <Showcase buildId={id} panel={panel} open={setPanel} close={() => setPanel(null)} />;
  }
  return render(<Gallery />).container;
}

it("mounts the live app only while playing and leaves the arrow keys to the player", () => {
  const page = show("margins");
  expect(page.querySelector("iframe, video")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Play game" }));
  const frame = page.querySelector("iframe")!;
  expect(frame.src).toBe("https://margins.saad.sh/");
  expect(document.activeElement).toBe(frame);
  const focus = vi.spyOn(frame.contentWindow!, "focus").mockImplementation(() => {});
  fireEvent.load(frame);
  expect(focus).toHaveBeenCalledOnce();
  const back = screen.getByRole("button", { name: "Back to builds" });
  back.focus();
  fireEvent.load(frame);
  expect(focus).toHaveBeenCalledOnce();
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(navigate).not.toHaveBeenCalled();
  fireEvent.click(back);
  expect(page.querySelector("iframe")).toBeNull();
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(navigate).toHaveBeenCalledTimes(1);
  const change = navigate.mock.calls[0][0];
  const current = builds.findIndex((item) => item.id === "margins");
  expect(change.search({ style: "paper" })).toEqual({
    style: "paper",
    build: builds[(current + 1) % builds.length].id,
  });
  expect(change.replace).toBe(true);
});

it("closes a player on browser Back without going back a second time", () => {
  const props = { build: builds[0], onClose: vi.fn() };
  const { container, rerender } = render(<Viewer {...props} panel="build" />);
  const dialog = container.querySelector("dialog")!;
  expect(dialog.open).toBe(true);
  expect(dialog.querySelector("iframe")).toBeTruthy();

  rerender(<Viewer {...props} panel={null} />);
  expect(dialog.open).toBe(false);
  expect(dialog.querySelector("iframe")).toBeNull();
  expect(props.onClose).not.toHaveBeenCalled();

  rerender(<Viewer {...props} panel="build" />);
  expect(dialog.open).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Back to builds" }));
  expect(props.onClose).toHaveBeenCalledOnce();
});

it("replaces the gallery selection only after dismissing an index or reel history entry", () => {
  const props = { build: builds[0], onClose: vi.fn() };
  const { container, rerender } = render(<Viewer {...props} panel={null} />);
  for (const panel of ["index", "reel"] as const) {
    rerender(<Viewer {...props} panel={panel} />);
    const selector = panel === "index" ? ".astra-pick" : ".astra-chapters a";
    const picked = panel === "index" ? builds[1] : chapters[1].build;
    const link = container.querySelectorAll(selector)[1];
    expect(fireEvent.click(link)).toBe(false);
    expect(props.onClose).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
    rerender(<Viewer {...props} panel={null} />);
    expect(navigate).toHaveBeenCalledOnce();
    const change = navigate.mock.calls[0][0];
    expect(change.replace).toBe(true);
    expect(change.search({ style: "paper" })).toEqual({ build: picked.id, style: "paper" });
    navigate.mockClear();
    props.onClose.mockClear();
  }
});

it("remembers native audio and caption choices across the reel and films for this visit", () => {
  const tracks = new WeakMap<HTMLMediaElement, TextTrackList>();
  vi.spyOn(HTMLMediaElement.prototype, "textTracks", "get").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    if (!tracks.has(this)) tracks.set(this, [{ mode: "disabled" }] as unknown as TextTrackList);
    return tracks.get(this)!;
  });
  const page = show("tuesday");
  const open = (role: "link" | "button", name: RegExp) => {
    fireEvent.click(screen.getByRole(role, { name }));
    return page.querySelector<HTMLVideoElement>("dialog video")!;
  };
  const close = () => fireEvent.click(screen.getByRole("button", { name: "Back to builds" }));
  const first = open("button", /Watch reel/);
  first.muted = true;
  first.textTracks[0].mode = "showing";
  close();

  const film = open("link", /Watch film/);
  expect(film.muted).toBe(true);
  expect(film.textTracks[0].mode).toBe("showing");
  film.muted = false;
  film.textTracks[0].mode = "disabled";
  close();
  const last = open("button", /Watch reel/);
  expect(last.muted).toBe(false);
  expect(last.textTracks[0].mode).toBe("disabled");
});

it("seeks to a reel chapter and follows the playing scene independently of the selected build", () => {
  const page = show("tinkerd");
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  fireEvent.click(screen.getByRole("button", { name: /Watch reel/ }));
  const player = page.querySelector("dialog video") as HTMLVideoElement;
  expect(player.getAttribute("src")).toBe(reel.src);
  expect(player.querySelector("track")?.getAttribute("src")).toBe(reel.captions);
  const list = within(screen.getByRole("navigation", { name: "Reel chapters" }));
  const buttons = list.getAllByRole("button");
  expect(buttons).toHaveLength(chapters.length);
  fireEvent.click(buttons[1]);
  expect(player.currentTime).toBe(chapters[1].start);
  expect(play).toHaveBeenCalled();
  player.currentTime = chapters[2].start + 0.3;
  fireEvent.timeUpdate(player);
  expect(buttons[2].getAttribute("aria-current")).toBe("step");
  expect(buttons.filter((b) => b.hasAttribute("aria-current"))).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Back to builds" }));
  expect(page.querySelector("video")).toBeNull();
});

it("follows the reel without scrolling a focused chapter out of view", () => {
  const page = show("tuesday");
  fireEvent.click(screen.getByRole("button", { name: /Watch reel/ }));
  const video = page.querySelector<HTMLVideoElement>("dialog video")!;
  const chaptersNav = screen.getByRole("navigation", { name: "Reel chapters" });
  const buttons = within(chaptersNav).getAllByRole("button");
  const scroll = vi.mocked(HTMLElement.prototype.scrollIntoView);
  video.currentTime = chapters[0].start;
  fireEvent.timeUpdate(video);
  expect(scroll).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(document.body, { key: "Tab" });
  buttons[0].focus();
  expect(document.activeElement).toBe(buttons[0]);
  expect(buttons[0].matches(":focus-visible")).toBe(true);
  video.currentTime = chapters.at(-1)!.start;
  fireEvent.timeUpdate(video);
  expect(buttons.at(-1)?.getAttribute("aria-current")).toBe("step");
  expect(scroll).toHaveBeenCalledTimes(1);
});

it.each([undefined, "velocity", "tinylm", "flightlog"])(
  "copies the gallery URL unless a build is explicitly selected (%s)",
  async (id) => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { onLine: true, clipboard: { writeText } });
    show(id);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    });
    const path = id ? `/astra?build=${id}` : "/astra";
    expect(writeText).toHaveBeenCalledWith(`${location.origin}${path}`);
  },
);

it("selects the full link even if a touch browser clears the selection after tapping", async () => {
  const writeText = vi.fn().mockRejectedValue(new Error("Clipboard unavailable"));
  vi.stubGlobal("navigator", { onLine: true, clipboard: { writeText } });
  show("ghost-race");
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
  });
  const field = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Select and copy this link",
  });
  expect(field.value).toBe(`${location.origin}/astra?build=ghost-race`);
  expect(writeText).toHaveBeenCalledWith(field.value);
  field.focus();
  expect(field.selectionEnd).toBe(field.value.length);
  fireEvent.click(field);
  field.setSelectionRange(0, 0);
  act(() => vi.advanceTimersToNextFrame());
  expect([field.selectionStart, field.selectionEnd]).toEqual([0, field.value.length]);
});

it.each([
  { role: "button", name: "Next build", left: 1200 },
  { role: "link", name: "Margins", left: 210 },
])(
  "keeps the focused tile or selection visible on resize with focus on $name",
  ({ role, name, left }) => {
    const page = show("flightlog");
    const strip = page.querySelector<HTMLElement>(".astra-strip")!;
    const selected = screen.getByRole("link", { name: "Flightlog" });
    const other = screen.getByRole("link", { name: "Margins" });
    const control = screen.getByRole(role, { name });
    control.focus();
    Object.defineProperty(strip, "clientWidth", { value: 390 });
    Object.defineProperty(selected, "offsetLeft", { value: 1320 });
    Object.defineProperty(selected, "offsetWidth", { value: 150 });
    Object.defineProperty(other, "offsetLeft", { value: 330 });
    Object.defineProperty(other, "offsetWidth", { value: 150 });
    vi.mocked(strip.scrollTo).mockClear();
    fireEvent.resize(window);
    expect(strip.scrollTo).toHaveBeenCalledWith({ left, behavior: "instant" });
    expect(document.activeElement).toBe(control);
    fireEvent.resize(window);
    expect(strip.scrollTo).toHaveBeenCalledOnce();
  },
);

it("delays silent previews and respects Pause motion", () => {
  const page = show("linefire");
  const thumb = screen.getByRole("link", { name: "Margins" });
  fireEvent.pointerEnter(thumb, { pointerType: "mouse" });
  act(() => vi.advanceTimersByTime(80));
  expect(page.querySelector("video")).toBeNull();
  act(() => vi.advanceTimersByTime(250));
  expect(page.querySelector("video")?.muted).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Pause motion" }));
  expect(page.querySelector("video")).toBeNull();
  fireEvent.pointerLeave(thumb);
  fireEvent.pointerEnter(thumb, { pointerType: "mouse" });
  act(() => vi.advanceTimersByTime(500));
  expect(page.querySelector("video")).toBeNull();
});

it("keeps the cover when browsing saved builds offline", () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const page = show("margins");
  const strip = page.querySelectorAll(".astra-strip img");
  expect(strip).toHaveLength(builds.length);
  for (const thumbnail of strip) expect(thumbnail.getAttribute("loading")).not.toBe("lazy");
  fireEvent.pointerEnter(screen.getByRole("link", { name: "Linefire" }), { pointerType: "mouse" });
  act(() => vi.advanceTimersByTime(500));
  expect(page.querySelector("video")).toBeNull();
});

it("ignores mouse enters synthesized by touch scrolling but still previews on keyboard focus", () => {
  vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: false }));
  const page = show("margins");
  const tile = screen.getByRole("link", { name: "Linefire" });
  fireEvent.pointerEnter(tile, { pointerType: "touch" });
  fireEvent.pointerLeave(tile, { pointerType: "touch" });
  fireEvent.pointerEnter(tile, { pointerType: "mouse" });
  act(() => vi.advanceTimersByTime(450));
  expect(page.querySelector("video")).toBeNull();

  const visibleFocus = vi
    .spyOn(tile, "matches")
    .mockImplementation((selector) => selector === ":focus-visible");
  act(() => tile.focus());
  expect(visibleFocus).toHaveBeenCalledWith(":focus-visible");
  act(() => vi.advanceTimersByTime(450));
  expect(tile.querySelector("video")?.muted).toBe(true);
  act(() => tile.blur());
  expect(page.querySelector("video")).toBeNull();
});

it("falls back to the gallery thumbnail and readable title when artwork is unavailable", () => {
  const page = show("margins");
  const cover = page.querySelector<HTMLImageElement>(".astra-scene img")!;
  fireEvent.error(cover);
  fireEvent.error(page.querySelector("#astra-name img")!);
  expect(cover.getAttribute("src")).toBe(builds.find((item) => item.id === "margins")!.thumbnail);
  expect(screen.getByRole("heading", { name: "Margins" }).textContent).toBe("Margins");
  fireEvent.error(cover);
  expect(page.querySelector(".astra-scene img")).toBeNull();
});

it("returns to the thumbnail if a preview drops mid-playback", () => {
  show("margins");
  const tile = screen.getByRole("link", { name: "Linefire" });
  fireEvent.pointerEnter(tile, { pointerType: "mouse" });
  act(() => vi.advanceTimersByTime(500));
  fireEvent.error(tile.querySelector("video")!);
  expect(tile.querySelector("video")).toBeNull();
  expect(tile.querySelector("img")).toBeTruthy();
});

it("offers the film itself if embedded playback fails", () => {
  const page = show("tuesday");
  fireEvent.click(screen.getByRole("link", { name: "Watch film" }));
  fireEvent.error(page.querySelector("video")!);
  expect(within(screen.getByRole("alert")).getByRole("link").getAttribute("href")).toBe(
    "/media/astra/tuesday.mp4",
  );
});
