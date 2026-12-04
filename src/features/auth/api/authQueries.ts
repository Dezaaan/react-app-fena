import { queryOptions } from "@tanstack/react-query";

import { authApi } from "./authApi";

export const authKeys = {
  all: ["auth"] as const,
  me: () => [...authKeys.all, "me"] as const,
};

export const authQueries = {
  /** The logged-in user, read from the backend (the profile page). */
  me: () =>
    queryOptions({
      queryKey: authKeys.me(),
      queryFn: ({ signal }) => authApi.me({ signal }),
    }),
};
