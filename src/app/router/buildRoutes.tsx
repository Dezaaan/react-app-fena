import type { RouteObject } from "react-router-dom";

import { RouteError } from "@/app/errors/RouteError";
import { PageContentContext } from "@/shared/content/pageContentContext";
import type { ContentModule } from "@/shared/content/types";
import type { ConfigRoute, PageModule, RouteConfig } from "./types";
import type { RouteHandle } from "./useRouteMeta";

// Route `lazy` (unlike React.lazy) lets the router fetch the page's code
// while its loader runs, instead of only after the data has arrived.
// The page's content file downloads at the same time, and only for pages
// that are opened.
const lazyPage =
  (page: () => Promise<PageModule>, content?: () => Promise<ContentModule>) =>
  async () => {
    const [{ default: Page }, contentModule] = await Promise.all([
      page(),
      content?.(),
    ]);

    if (!contentModule) {
      return { Component: Page };
    }

    const pageContent = contentModule.default;
    return {
      Component: () => (
        <PageContentContext.Provider value={pageContent}>
          <Page />
        </PageContentContext.Provider>
      ),
    };
  };

type BuildOptions = {
  /** Show errors inside the layout (application routes). */
  inLayout: boolean;
};

const toRouteObject = (
  route: ConfigRoute,
  options: BuildOptions,
): RouteObject => {
  const { page, content, loader, action, meta, children } = route;

  const common = {
    loader,
    action,
    lazy: page && lazyPage(page, content),
    // Lets the page read its title and description (useRouteMeta).
    handle: { meta } satisfies RouteHandle,
    ...(options.inLayout && { errorElement: <RouteError /> }),
  };

  if ("index" in route && route.index) {
    return { ...common, index: true };
  }

  return {
    ...common,
    path: route.path,
    children: children?.map((child) => toRouteObject(child, options)),
  };
};

/**
 * Turns config routes into React Router routes, children included.
 * `inLayout` is for application routes: errors show inside the layout.
 */
export const buildRoutes = (
  routes: RouteConfig[],
  options: BuildOptions,
): RouteObject[] => routes.map((route) => toRouteObject(route, options));
