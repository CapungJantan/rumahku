# Project memory

## Product intent & audience

- Vite + React project exported from Lovable; uses Lovable's shared Vite/TanStack build config (`@lovable.dev/vite-tanstack-config` in `vite.config.ts`).

## Brand personality & voice

- (No inferred brand context yet.)

## Visual design & UX direction

- (No design/UX context inferred yet.)

## Decisions, constraints & rationale

- Build environment: `npm install` fails on this project's lockfile setup; `bun` (via `npx bun`) is used to install dependencies instead.
- A past deployment failure was caused by missing `node_modules` (deps never installed in the environment), not a code error — after installing deps with bun, the production build completed successfully.
- `vite.config.ts` relies on the Lovable config package; that import is expected and must not be treated as an error.

## Open questions & assumptions

- Assumption: dependencies are now installed and the deployment will succeed on retry; awaiting user confirmation or new logs.
- Unconfirmed whether the missing-deps issue recurs on fresh environments (may need provisioning guidance).