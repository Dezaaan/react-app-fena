import { QueryClientProvider } from "@tanstack/react-query";
import { Suspense, lazy } from "react";
import { Provider } from "react-redux";

import { AppRouter } from "@/app/router/AppRouter";
import { store } from "@/app/store/store";
import { ToastProvider } from "@/shared/components/Toast/ToastProvider";
import { queryClient } from "@/shared/query/queryClient";

// The cache inspector, a floating button in the corner. Development only:
// in a production build this whole branch, and the package, is left out.
const QueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import("@tanstack/react-query-devtools").then((module) => ({
        default: module.ReactQueryDevtools,
      })),
    )
  : () => null;

const App = () => {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AppRouter />
        </ToastProvider>
        <Suspense>
          <QueryDevtools buttonPosition="bottom-left" />
        </Suspense>
      </QueryClientProvider>
    </Provider>
  );
};

export default App;
