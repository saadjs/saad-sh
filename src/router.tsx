import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: "intent",
    // Pages cross-fade and a post's title travels from its list row to the
    // post page. Jumping to a heading on the same page is not a page change,
    // so it does not fade (the router only asks in browsers with transition
    // types). Browsers without view transitions navigate as before.
    defaultViewTransition: { types: ({ pathChanged }) => (pathChanged ? ["page"] : false) },
    trailingSlash: "never",
  });
  // The embedded homepage shares Back with the gallery. Browse the site in
  // place so closing the player never steps through the frame's pages first.
  if (typeof window !== "undefined" && window.frameElement?.hasAttribute("data-astra-preview")) {
    router.history.push = router.history.replace;
  }
  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
