# Project memory

## Product intent & audience

- Vite + React app with a lock-screen style experience: an active countdown state and a "screen locked" state.
- Includes a wishlist feature ("items wanted to buy") that tracks and totals item prices.
- Uses Supabase as backend via environment variables (see `.env`); never store actual keys/values in memory.

## Brand personality & voice

- Dark, immersive UI (deep black backgrounds); polished, app-like feel.

## Visual design & UX direction

- Status bar theming (OS-level bar, so effect is color blending over content blur, not blur on the bar itself):
  - During active countdown: transparent black (~60%) so it blends with the countdown pop-up's backdrop blur.
  - When locked: solid black, per user preference.
  - After unlock: reverts to the app's normal terracotta.
- Countdown pop-up uses a strengthened backdrop blur.
- Status bar colors are centralized as CSS style settings (single source of truth), separate from app logic — edit styling without touching logic.
- The main page also sets a terracotta status bar color (also in the app manifest), so theme-color must be actively enforced, not set once.

## Decisions, constraints & rationale

- Project is exported from Lovable and uses `@lovable.dev/vite-tanstack-config` in `vite.config.ts`; that import is expected, not an error.
- `npm install` fails on this lockfile setup; dependencies are installed with `bun` (`npx bun`).
- Past deployment failure was missing `node_modules`, not a code error; install with bun then build (build succeeds; 53 tests pass).
- Past "page won't open" in preview = stale preview session (server started before deps/env restored). Remedy: restart/reload preview, hard refresh if needed. Diagnostics: old dependency cache in error trace, verify `.env` readable, confirm build/tests healthy.
- Stale commented-out code was cleaned up during lock-screen/status-bar refactor.
- Wishlist test initially failed because new feature didn't total wanted-item prices; fixed — all tests green.
- Status bar blur limitation explained to user; true status bar blur would require a PWA install — offered as option.
- Status bar color bug: page re-renders re-applied the terracotta theme-color, overriding the lock/countdown colors. Fix: the inactivity guard now *enforces* the color continuously — countdown → transparent black 60%, locked → solid black, and auto-corrects if the page re-applies terracotta mid-session. Verified on a real phone; desktop browsers show no status bar effect.

## Open questions & assumptions

- Assumption: restarting preview resolves the stale-session error; awaiting user confirmation.
- Unconfirmed whether the missing-deps/stale-session issue recurs on fresh environments.
- User has not yet responded to the PWA-install option for genuine status bar blur.