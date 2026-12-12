import { useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { siteConfig } from "#/site.config";

// A phone can switch picture sources after it has lost connectivity. Each
// source here describes one crop. The current ones are already being fetched.
function warmAlternateImages() {
  const scenes = document.querySelectorAll<HTMLImageElement>("picture img[data-scene]");
  if (!scenes.length || !("caches" in window)) return;
  const urls = new Set<string>([siteConfig.author.avatarSmall]);
  for (const scene of scenes) {
    urls.add(scene.src);
    for (const source of scene.parentElement!.querySelectorAll("source")) {
      urls.add(new URL(source.srcset, document.baseURI).href);
    }
    urls.delete(scene.currentSrc);
  }
  for (const url of urls) {
    void caches
      .match(url)
      .then(async (hit) => {
        if (!hit) await fetch(url, { cache: "force-cache", priority: "low" });
      })
      .catch(() => {});
  }
}

function warmAssets() {
  if (!navigator.onLine) return;
  // The first document loads before the worker takes control. Replay just
  // its public static requests through the newly installed fetch handler.
  const urls = new Set(performance.getEntriesByType("resource").map((entry) => entry.name));
  for (const link of document.querySelectorAll<HTMLLinkElement>(
    'link[rel="preload"],link[rel~="icon"]',
  ))
    urls.add(link.href);
  for (const name of urls) {
    const url = new URL(name, location.href);
    if (
      url.origin !== location.origin ||
      url.search ||
      !/^\/(?:(?:assets|fonts|static)\/|favicon(?:-\d+x\d+\.png|\.ico)$)/.test(url.pathname)
    )
      continue;
    void fetch(url, { cache: "force-cache" }).catch(() => {});
  }
}

/**
 * Offline reading. Registers the worker (public/sw.js) in production only: in
 * development it would sit between the browser and the dev server's live
 * modules.
 */
export function ServiceWorker() {
  const href = useRouterState({ select: (s) => s.location.href });

  // Changing page in place fetches data, not a document, so the worker is
  // asked to keep the document for each page the visitor lands on.
  useEffect(() => {
    const workers = navigator.serviceWorker;
    if (!import.meta.env.PROD || !workers || !href) return;
    const save = () => {
      if (!navigator.onLine || !workers.controller) return;
      workers.controller.postMessage({ type: "save-page", url: href });
      if (location.pathname === siteConfig.routes.home) warmAlternateImages();
    };
    save();
    // On a first visit the worker takes control after the page has loaded, so
    // the page being read is saved then.
    workers.addEventListener("controllerchange", save);
    return () => workers.removeEventListener("controllerchange", save);
  }, [href]);

  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const workers = navigator.serviceWorker;
    if (!workers.controller)
      workers.addEventListener("controllerchange", warmAssets, { once: true });
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Offline reading is an extra; the site works without it.
      });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    // The worker keeps whole pages, not the data the router fetches when it
    // changes page in place. Offline, links therefore load as documents, which
    // the worker can answer; stopping the event here keeps the router out.
    const loadAsDocument = (event: MouseEvent) => {
      if (navigator.onLine || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.target || link.origin !== location.origin) {
        return;
      }
      // Local dialogs use ordinary URLs as a fallback when JavaScript is off.
      if (link.getAttribute("aria-haspopup") === "dialog") return;
      // The gallery already has every build. A new document may not be saved yet.
      if (location.pathname === siteConfig.routes.astra && link.pathname === location.pathname)
        return;
      event.stopPropagation();
    };
    window.addEventListener("click", loadAsDocument, { capture: true });

    return () => {
      workers.removeEventListener("controllerchange", warmAssets);
      window.removeEventListener("load", register);
      window.removeEventListener("click", loadAsDocument, { capture: true });
    };
  }, []);
  return null;
}
