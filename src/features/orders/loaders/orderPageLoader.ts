import type { LoaderFunctionArgs } from "react-router-dom";

import { ordersQueries } from "@/features/orders/api/ordersQueries";
import { queryClient } from "@/shared/query/queryClient";

/**
 * Makes sure the order is in the cache before its page shows. Right after
 * checkout it already is, so the page opens with no request.
 */
export const orderPageLoader = async ({ params }: LoaderFunctionArgs) => {
  const orderId = params.orderId ?? "";

  await queryClient.ensureQueryData(ordersQueries.detail(orderId));

  return { orderId };
};
