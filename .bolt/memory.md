# Project memory

## Product intent & audience

- Vite + React app (Lovable export) with a lock-screen style experience: active countdown state and a "screen locked" state; unlock reverts theme.
- Family finance / household app for Indonesian users: financial summary (Keuangan), wishlist ("items wanted to buy") that tracks and totals item prices, savings goals & arisan (rotating savings), calendar, family members.
- Backend: Supabase via environment variables (see `.env`); never store actual keys/values in memory.

## Brand personality & voice

- Dark, immersive UI (deep black backgrounds); polished, app-like feel.
- Assistant responses to user are in Indonesian.

## Visual design & UX direction

- Status bar theming (OS-level bar; effect is color blending over content blur, not blur on the bar itself):
  - Active countdown: transparent black (~60%), blending with the countdown pop-up's strengthened backdrop blur.
  - Locked: solid black (user preference).
  - After unlock: app's normal terracotta.
- Status bar colors centralized as CSS style settings (single source of truth), separate from app logic.
- Main page also sets terracotta theme-color (also in manifest), so theme-color must be actively enforced, not set once.
- Bottom navigation bar with 5 items, now ordered: Beranda → Keuangan → Kalender → Keluarga → Pengaturan; swipe left/right follows this order.
- Tabs pattern used inside Keuangan: "Ringkasan" (financial summary) and "Goals & Arisan" (savings targets, deposits, arisan).
- Pengaturan page (gear icon) contains: account summary (name, role Orang Tua/Anggota, family), Data & Sinkronisasi (reload, backup, restore), Kunci & Keamanan (6-digit PIN set/change, biometric enroll/remove), Akun (logout with confirmation). Replaces previously hidden settings in the avatar popover; layout is spacious and touch-friendly.
- Home page links (goal progress card, upcoming-goal list) deep-link into the new Goals & Arisan tab location.

## Decisions, constraints & rationale

- Exported from Lovable; uses `@lovable.dev/vite-tanstack-config` in `vite.config.ts` — expected, not an error.
- `npm install` fails on this lockfile; dependencies installed with `bun` (`npx bun`). Past deployment failure was missing `node_modules`, not a code error; install with bun then build (build succeeds; 53 tests pass).
- "Page won't open" in preview = stale preview session (server started before deps/env restored). Remedy: restart/reload preview, hard refresh if needed. Diagnostics: old dependency cache in error trace, verify `.env` readable, confirm build/tests healthy.
- Status bar color bug fixed: page re-renders re-applied terracotta theme-color; the inactivity guard now *enforces* the color continuously (countdown → transparent black 60%, locked → solid black) and auto-corrects mid-session. Verified on a real phone; desktop browsers show no status bar effect.
- True status-bar blur would require a PWA install — offered to user as an option.
- Stale commented-out code cleaned up during lock-screen/status-bar refactor.
- Auth: 6-digit PIN and biometric unlock are supported; never store actual PINs, codes, or tokens in memory.
- Recent restructure: Goals moved into Keuangan as a tab; nav item 5 replaced with Pengaturan; swipe order and old Goals links updated accordingly.

## Open questions & assumptions

- Assumption: restarting preview resolves the stale-session error; awaiting user confirmation.
- Unconfirmed whether missing-deps/stale-session issue recurs on fresh environments.
- User has not yet responded to the PWA-install option for genuine status bar blur.