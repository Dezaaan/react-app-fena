# Fena

A React app with login, per-route permissions and a typed API client, ready
for features to be added. Its backend is `nodejs-app-fena`.

React 19, TypeScript, Vite, React Router 7 (data router), TanStack Query,
SCSS modules, react-window for large lists, Vitest + Testing Library, MSW to mock the API in tests.

## Getting started

Requires Node 22.

```sh
npm ci
npm run dev
```

The app runs at http://localhost:5173 (the port is fixed: the backend only
accepts that origin). It needs the backend running; see
[Running against the backend](#running-against-the-backend).

There is no sign-up page yet, so create an account first:
`POST /api/v1/auth/register` with `{ "email", "password" }`.

## Scripts

| Command              | What it does                                  |
| -------------------- | --------------------------------------------- |
| `npm run dev`        | Start the dev server                          |
| `npm run build`      | Type-check and build for production (`dist/`) |
| `npm run preview`    | Serve the production build locally            |
| `npm run lint`       | Run ESLint                                    |
| `npm test`           | Run the tests once                            |
| `npm run test:watch` | Run the tests on every change                 |

CI (GitHub Actions) runs lint, tests and build on every pull request.

## Configuration

Copy `.env.example` to `.env.local` to change these:

| Variable                | Default                 | Meaning                                                              |
| ----------------------- | ----------------------- | -------------------------------------------------------------------- |
| `VITE_API_URL`          | `/api/v1`               | Base URL of the API. Use a full URL for a backend on another origin. |
| `VITE_API_PROXY_TARGET` | `http://localhost:3000` | Development only. Where the dev server forwards `/api` requests.     |

## Running against the backend

1. Start the backend (`nodejs-app-fena`) with `npm run dev`. Its `.env` must
   have `CLIENT_ORIGIN=http://localhost:5173`.
2. If the backend isn't on port 3000, set `VITE_API_PROXY_TARGET` in
   `.env.local`.
3. `npm run dev` and open **http://localhost:5173**. Use `localhost`, not
   `127.0.0.1`: they are different sites, and the login cookie isn't shared.

The dev server forwards `/api` to the backend, so the browser sees a single
origin. In production, serve the frontend and API from the same parent
domain (see the backend README).

## Production image

The `Dockerfile` builds the app and serves it with nginx, which also
passes `/api` on to the API (`API_UPSTREAM`, default `api:3000`), so the
app and the API share one origin. It is meant to be started from the
backend, which runs the whole shop with one command:

```bash
# In nodejs-app-fena, with this repository next to it
npm run production:up
```

The shop is then on **http://localhost:8000**. See the backend README's
"Production-like environment" section.

## Mock API (tests)

The tests answer API requests with [MSW](https://mswjs.io) in Node
(`src/mocks/handlers.ts`), so they need no backend. `scenarios` in the same
file holds the other cases (logged out, expired token, offline, viewer,
server error, forbidden, an order out of stock); a test turns one on with
`server.use(...scenarios["offline"])`. Add a feature's endpoints there as
the backend gets them.

## Project structure

```
src/
  app/         App shell: router, route config, error screens
  features/    Feature code (auth for now): API calls, loaders, components
  layouts/     Main layout (header, footer) and the page layout
  navigation/  Header links and user menu, built from the route config
  pages/       One folder per route; pages compose feature components
  shared/      Code with no feature knowledge: API client, errors,
               Table, Pagination, Modal, List, Toast, hooks, utils
  mocks/       MSW handlers and mock data for the tests
  test/        Test setup and helpers
```

Conventions:

- Import with `@/…` (maps to `src/`) for anything outside the current
  folder. ESLint rejects `../` imports.
- `shared/` must not import from `features/`, `pages/` or `app/`.
- Tests go in a `__tests__/` folder next to the code they test, e.g.
  `shared/components/Button/__tests__/Button.test.tsx`, and import it
  with `@/…`.
- Routes are declared in `src/app/router/route-config.ts`: path, page,
  loader, required permission and navigation entry. Pages load with the
  route's `lazy`, in parallel with its loader. The Profile route shows the
  pattern: `profileLoader` puts `authQueries.me()` in the cache, and the
  page reads it with `useSuspenseQuery`.
- Login: the access token lives in memory only (`shared/api/accessToken.ts`);
  on page load the session is restored with the refresh cookie. When a
  request gets 401, `httpClient` refreshes once and repeats it
  (`features/auth/session.ts`).
- Permissions come from the backend with login and refresh. No role has
  any yet; add a feature's permissions to `Permission` in
  `features/auth/types.ts` when the backend adds them, and require one on a
  route with `access: { type: "permission", permission: "..." }`. The
  frontend only uses them to show or hide things; the backend enforces
  them. Check permissions (`hasPermission`), never role names. A role
  change reaches a logged-in user at their next refresh (within 15 minutes).
- Server data is cached with TanStack Query (`shared/query/queryClient.ts`,
  one client for loaders and components). Each feature defines its keys and
  queries in one place, e.g. `features/auth/api/authQueries.ts`; data is
  fresh for 30 s, and the cache is emptied at login and logout. In
  development, the round button at the bottom left opens the cache
  inspector.
- Long lists: `Table` (sortable headers, virtualized rows with
  react-window), `Pagination` and `CursorPagination`, and
  `useTableUrlState`, which keeps page, filters and sorting in the URL.
- Toasts: `useToast().show({ title, description, tone, action })`, from
  `shared/components/Toast`. Errors are announced at once, the rest
  politely.
- Styles: SCSS modules per component. Colors, sizes, spacing and fonts come
  from the CSS variables in `src/app/styles/tokens.css` (with dark-mode
  values), never hardcoded. `base.css` styles plain elements, including
  inputs and selects. Use the shared `Button` (`primary`, `secondary`,
  `danger`) instead of styling buttons per component.
- API errors become an `AppError` (`src/shared/errors`) with a code and a
  message that is safe to show to users.
