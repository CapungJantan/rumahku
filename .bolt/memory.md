# Project memory

## Product intent & audience

- Vite + React project exported from Lovable; uses Lovable's shared Vite/TanStack build config (`@lovable.dev/vite-tanstack-config` in `vite.config.ts`).
- App connects to Supabase as its backend; connection is read from environment variables (see `.env`). Actual keys/values must never be stored in memory.

## Brand personality & voice

- (No inferred brand context yet.)

## Visual design & UX direction

- (No design/UX context inferred yet.)

## Decisions, constraints & rationale

- Build environment: `npm install` fails on this project's lockfile setup; `bun` (via `npx bun`) is used to install dependencies instead.
- A past deployment failure was caused by missing `node_modules`, not a code error — after installing deps with bun, the production build succeeded (46 tests also pass).
- `vite.config.ts` relies on the Lovable config package; that import is expected and must not be treated as an error.
- A past "page won't open" issue in preview was diagnosed as a stale preview session: the dev server was launched before dependencies and Supabase env vars were restored, so the app crashed at load. Remedy: restart/reload the preview (and hard refresh browser if needed). Diagnostics to reuse: check browser error trace pointing to old/removed dependency cache, verify `.env` values are readable, and confirm production build/tests are healthy.

## Open questions & assumptions

- Assumption: restart preview resolves the stale-session error; awaiting user confirmation.
- Unconfirmed whether the missing-deps/stale-session issue recurs on fresh environments (may need provisioning guidance).