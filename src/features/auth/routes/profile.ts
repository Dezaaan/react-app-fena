import { authQueries } from "@/features/auth/api/authQueries";
import { queryClient } from "@/shared/query/queryClient";

/**
 * Makes sure the logged-in user is in the cache before the profile page
 * shows. Seen in the last 30 s, it comes from the cache with no request.
 */
export const profileLoader = async () => {
  await queryClient.ensureQueryData(authQueries.me());

  return null;
};
