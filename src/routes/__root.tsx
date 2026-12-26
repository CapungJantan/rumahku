import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { clearSnapshots } from "@/lib/snapshot";
import { supabase } from "@/integrations/supabase/client";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { InactivityGuard } from "@/components/app/inactivity-guard";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" },
      { name: "theme-color", content: "#C65A33" },
      { title: "Rumahku — Keuangan & Keluarga" },
      { name: "description", content: "Rumahku: catat keuangan, agenda, tugas dan goals keluarga dalam satu ruang bersama." },
      { property: "og:title", content: "Rumahku — Keuangan & Keluarga" },
      { property: "og:description", content: "Catat keuangan, agenda, tugas dan goals keluarga dalam satu ruang bersama." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "screen-orientation", content: "portrait" },
      { name: "x5-orientation", content: "portrait" },

    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500;600;700&family=Sora:wght@300;400;500;600;700;800&display=swap" },
      { rel: "manifest", href: "/manifest.json" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event === "SIGNED_OUT") { queryClient.clear(); clearSnapshots(); }
      else queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  useEffect(() => {
    // Kunci orientasi di browser yang mendukung Screen Orientation API
    try {
      const orient = window.screen?.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
      orient?.lock?.("portrait").catch(() => {});
    } catch {
      // Abaikan bila browser membatasi penguncian manual
    }
  }, []);

  
  useEffect(() => {
    const prevent = (e: Event) => e.preventDefault();
    const preventMulti = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    document.addEventListener("gesturestart", prevent);
    document.addEventListener("gesturechange", prevent);
    document.addEventListener("touchstart", preventMulti, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", prevent);
      document.removeEventListener("gesturechange", prevent);
      document.removeEventListener("touchstart", preventMulti);
    };
  }, []);
  
  return (
    <QueryClientProvider client={queryClient}>
      {/* Layar blokir jika HP diputar horizontal di browser biasa */}
      <div className="fixed inset-0 z-[9999] hidden flex-col items-center justify-center bg-[#F7EFE6] px-6 text-center text-ink [@media(orientation:landscape)_and_(max-height:550px)]:flex">
        <div className="w-14 h-14 rounded-full bg-terra/10 text-terra flex items-center justify-center text-2xl mb-3 animate-bounce">
          📱
        </div>
        <p className="font-semibold text-[16px] text-ink">Mohon Putar Perangkat Anda</p>
        <p className="text-[13px] text-muted mt-1 max-w-[280px]">@capungjantan</p>
      </div>

      {/* Garis tepi atas sewarna layar terkunci, agar bar status ponsel ikut berwarna sama */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[61] h-[env(safe-area-inset-top,0px)] bg-lock" />  
      
      <Outlet />
      <Toaster position="top-center" />
      <InactivityGuard />
    </QueryClientProvider>
  );
}
