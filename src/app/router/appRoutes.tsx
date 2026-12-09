import type { RouteObject } from "react-router-dom";

import MainLayout from "@/layouts";
import { RootError } from "@/app/errors/RootError";
import { RouteError } from "@/app/errors/RouteError";
import { PageLayout } from "@/layouts/PageLayout/PageLayout";
import { buildRoutes } from "./buildRoutes";
import { routeConfig } from "./route-config";
import { isApplicationRoute, isStandaloneRoute } from "./types";

// Kept separate from AppRouter so tests can mount the real route tree
// in a memory router.
//
// The assessment has no login, so every page is open: nothing here checks
// a session. (The auth feature is still in the code, unused.)
export const appRoutes: RouteObject[] = [
  {
    errorElement: <RootError />,
    children: [
      {
        // Pages inside the main layout.
        path: "/",
        element: <MainLayout />,
        errorElement: <RouteError />,
        hydrateFallbackElement: <>Loading application...</>,
        children: [
          {
            element: <PageLayout />,
            children: buildRoutes(routeConfig.filter(isApplicationRoute), {
              inLayout: true,
            }),
          },
        ],
      },
      ...buildRoutes(routeConfig.filter(isStandaloneRoute), {
        inLayout: false,
      }),
    ],
  },
];
