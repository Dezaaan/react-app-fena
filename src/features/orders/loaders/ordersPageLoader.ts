import type { LoaderFunctionArgs } from "react-router-dom";

import { ordersQueries } from "@/features/orders/api/ordersQueries";
import { ordersQueryFromUrl } from "@/features/orders/helpers/ordersQuery";
import { queryClient } from "@/shared/query/queryClient";

/**
 * Makes sure the page of orders the URL asks for (page, filters) is in the
 * cache before the page shows.
 */
export const ordersPageLoader = async ({ request }: LoaderFunctionArgs) => {
  const query = ordersQueryFromUrl(new URL(request.url).searchParams);

  await queryClient.ensureQueryData(ordersQueries.list(query));

  // The page reads the orders from the cache with this same query.
  return { query };
};
