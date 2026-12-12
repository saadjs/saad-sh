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
  render(
    <>
      <ServiceWorker />
      <Sky />
      <a href="#ordinary" onClick={navigate}>
        Page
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
