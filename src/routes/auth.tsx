import { createFileRoute, redirect } from "@tanstack/react-router";

// Sign-in now lives on the home page; keep /auth working for old links.
export const Route = createFileRoute("/auth")({
  beforeLoad: () => { throw redirect({ to: "/", replace: true }); },
});
