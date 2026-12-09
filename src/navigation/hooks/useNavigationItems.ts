import { routeConfig } from "@/app/router/route-config";
import type { RoutePlacement } from "@/app/router/types";
import { navigationItems } from "./navigationItems";

/** Visible routes for `placement`, by order. */
export const useNavigationItems = (placement: RoutePlacement) =>
  navigationItems(routeConfig, placement);
