import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Sky } from "#/components/sky/Sky";
import { ServiceWorker } from "#/components/ServiceWorker";

// Keep the pointer, recognition and dialog logic real. Only the renderer
// and the surrounding router require facilities missing from jsdom.
vi.mock("#/components/sky/flock", () => ({
  Flock: class {
    arrange() {
      return true;
    }
  },
}));
vi.mock("@tanstack/react-router", () => ({
  useRouterState: () => "/",
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => Object.assign(new EventTarget(), { matches: false }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    {} as CanvasRenderingContext2D,
  );
  Object.defineProperty(document, "fonts", { configurable: true, value: { check: () => true } });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  Reflect.deleteProperty(document, "fonts");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  history.replaceState(null, "", "/");
});

it("keeps text entered immediately after a stroke", () => {
  const { container } = render(<Sky />);
  const canvas = container.querySelector("canvas")!;
  canvas.setPointerCapture = vi.fn();
  const pen = { pointerId: 1, isPrimary: true, button: 0, clientY: 100 };
  fireEvent.pointerDown(canvas, { ...pen, clientX: 10 });
  fireEvent.pointerMove(canvas, { ...pen, clientX: 60 });
  fireEvent.pointerUp(canvas, { ...pen, clientX: 95 });
  fireEvent.click(screen.getByRole("button", { name: "Type" }));
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "hello" } });
  act(() => vi.advanceTimersByTime(1200));
  expect(screen.getByRole("textbox")).toBe(input);
  expect((input as HTMLInputElement).value).toBe("hello");
  expect(screen.getByText("Your sketch", { selector: "output" })).toBeTruthy();
});

it("restores the default scene when navigating back from a shared sky", () => {
  history.replaceState(null, "", "/#sky=night&shape=star");
  render(<Sky />);
  expect(screen.getByRole("status").textContent).toBe("star");
  const oldURL = location.href;
  history.replaceState(null, "", "/");
  fireEvent(window, new HashChangeEvent("hashchange", { oldURL, newURL: location.href }));
  expect(screen.getByRole("status").textContent).toBe("Saad Bash");
  expect(screen.getByRole("button", { name: "Switch to night" })).toBeTruthy();
});

it("keeps local dialogs interactive offline and leaves ordinary links to the browser", () => {
  vi.stubEnv("PROD", true);
  vi.stubGlobal("navigator", {
    onLine: false,
    serviceWorker: Object.assign(new EventTarget(), { register: vi.fn().mockResolvedValue({}) }),
  });
  const navigate = vi.fn();
  const switchBuild = vi.fn((e: React.MouseEvent) => e.preventDefault());
  render(
    <>
      <ServiceWorker />
      <Sky />
      <a href="#ordinary" onClick={navigate}>
        Page
      </a>
      <a href="/astra?build=margins" onClick={switchBuild}>
        Margins
      </a>
    </>,
  );
  fireEvent.click(screen.getByText("Page"));
  expect(navigate).not.toHaveBeenCalled();
  for (const [link, heading] of [
    ["Projects", "Selected projects"],
    ["About", "Saad Bash"],
  ]) {
    fireEvent.click(screen.getByRole("link", { name: link }));
    expect(screen.getByRole("dialog", { name: heading })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
  }
  history.replaceState(null, "", "/astra?build=tuesday");
  fireEvent.click(screen.getByText("Margins"));
  expect(switchBuild).toHaveBeenCalledOnce();
});

it("prepares the other screen sizes offline without downloading cached images again", async () => {
  vi.stubEnv("PROD", true);
  vi.stubGlobal("navigator", {
    onLine: true,
    serviceWorker: Object.assign(new EventTarget(), {
      controller: { postMessage: vi.fn() },
      register: vi.fn().mockResolvedValue({}),
    }),
  });
  vi.spyOn(HTMLImageElement.prototype, "currentSrc", "get").mockImplementation(function (
    this: HTMLImageElement,
  ) {
    return this.src;
  });
  vi.stubGlobal("caches", {
    match: async (url: string) => (url.endsWith("night-square.webp") ? {} : undefined),
  });
  const request = vi.fn(async () => new Response());
  vi.stubGlobal("fetch", request);
  await act(async () => {
    render(
      <>
        <ServiceWorker />
        <Sky />
      </>,
    );
  });
  const paths = request.mock.calls.map(
    (args) => new URL(String(args.at(0)), location.href).pathname,
  );
  expect(paths.sort()).toEqual([
    "/static/images/avatar-192.jpg",
    "/static/sky/night-tall.webp",
    "/static/sky/sunset-square.webp",
    "/static/sky/sunset-tall.webp",
  ]);
});

// jsdom has no audio device. Advance the render clock separately from
// resume() to reproduce a context that reports running but emits nothing.
class TestAudio {
  currentTime = 0;
  state: AudioContextState = "suspended";
  onstatechange: (() => void) | null = null;
  sampleRate = 1;
  resume = vi.fn(async () => {
    this.state = "running";
  });
  suspend = vi.fn(async () => {
    this.state = "suspended";
  });
  close = vi.fn(async () => {
    this.state = "closed";
  });
  createBuffer = () => ({ getChannelData: () => new Float32Array(4) });
  createGain = () => ({
    gain: {
      setTargetAtTime() {},
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
    },
    delayTime: {},
    frequency: {},
    Q: {},
    connect(destination: unknown) {
      return destination;
    },
    start() {},
    stop() {},
  });
  createDelay = this.createGain;
  createBufferSource = this.createGain;
  createBiquadFilter = this.createGain;
  createOscillator = this.createGain;
}

function setupSound(session?: { type: string }) {
  const devices: TestAudio[] = [];
  vi.stubGlobal("navigator", { audioSession: session });
  vi.stubGlobal(
    "AudioContext",
    class extends TestAudio {
      constructor() {
        super();
        devices.push(this);
      }
    },
  );
  const { unmount } = render(<Sky />);
  const button = screen.getByRole("button", { name: "Sound off" });
  return { devices, button, unmount };
}

function advanceAudio(device: TestAudio) {
  device.currentTime += 0.1;
  act(() => vi.advanceTimersByTime(100));
}

it("requests media playback only on tap, waits for the audio clock and restores the session", () => {
  const session = { type: "auto" };
  const { devices, button } = setupSound(session);
  expect(devices).toHaveLength(0);
  expect(session.type).toBe("auto");
  fireEvent.click(button);
  expect(session.type).toBe("playback");
  expect(devices[0].resume).toHaveBeenCalledOnce();
  act(() => vi.advanceTimersByTime(300));
  expect(button.getAttribute("aria-pressed")).toBe("false");
  advanceAudio(devices[0]);
  expect(button.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(button);
  expect(session.type).toBe("auto");
  act(() => vi.advanceTimersByTime(200));
  expect(devices[0].close).toHaveBeenCalledOnce();
});

it("recovers from interruptions and pauses while hidden without an Audio Session API", () => {
  const { devices, button, unmount } = setupSound();
  fireEvent.click(button);
  const device = devices[0];
  advanceAudio(device);
  device.state = "interrupted";
  act(() => device.onstatechange?.());
  expect(button.getAttribute("aria-pressed")).toBe("false");
  expect(device.resume).toHaveBeenCalledTimes(2);
  advanceAudio(device);
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(device.suspend).toHaveBeenCalledOnce();
  hidden.mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  advanceAudio(device);
  expect(button.getAttribute("aria-pressed")).toBe("true");
  expect(device.resume).toHaveBeenCalledTimes(3);
  unmount();
  fireEvent(document, new Event("visibilitychange"));
  act(() => vi.advanceTimersByTime(3000));
  expect(device.resume).toHaveBeenCalledTimes(3);
  expect(device.close).toHaveBeenCalledOnce();
});

it("offers a working retry if the render clock stalls", () => {
  const session = { type: "auto" };
  const { devices, button } = setupSound(session);
  fireEvent.click(button);
  act(() => vi.advanceTimersByTime(3000));
  expect(session.type).toBe("auto");
  expect(devices[0].close).toHaveBeenCalledOnce();
  expect(button.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
  advanceAudio(devices[1]);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(button.getAttribute("aria-pressed")).toBe("true");
});

it("handles a rejected resume and ignores a late rejection after a rapid restart", async () => {
  const session = { type: "auto" };
  const { devices, button } = setupSound(session);
  fireEvent.click(button);
  const first = devices[0];
  advanceAudio(first);
  first.state = "interrupted";
  first.resume.mockRejectedValueOnce(new Error("Playback blocked"));
  await act(async () => first.onstatechange?.());
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(session.type).toBe("auto");
  fireEvent.click(button);
  const next = devices[1];
  advanceAudio(next);
  next.state = "interrupted";
  next.resume.mockRejectedValueOnce(new Error("Closed"));
  act(() => next.onstatechange?.());
  fireEvent.click(button);
  fireEvent.click(button);
  advanceAudio(devices[2]);
  await act(async () => {});
  expect(button.getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(session.type).toBe("playback");
});

it("releases the previous audio session when context creation fails", () => {
  const session = { type: "ambient" };
  const { button } = setupSound(session);
  vi.stubGlobal("AudioContext", undefined);
  fireEvent.click(button);
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(session.type).toBe("ambient");
});
