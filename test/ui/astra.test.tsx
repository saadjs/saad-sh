import type { ComponentProps } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Showcase } from "#/components/astra/Showcase";
import { builds, chapters, reel } from "#/lib/astra";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({
    to,
    children,
    onClick,
    className,
    onPointerEnter,
    onPointerLeave,
  }: ComponentProps<"a"> & { to: string }) => (
    <a
      href={to}
      className={className}
      onClick={onClick}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      {children}
    </a>
  ),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: false }));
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

function show(id: string) {
  return render(<Showcase index={builds.findIndex((item) => item.id === id)} />).container;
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
