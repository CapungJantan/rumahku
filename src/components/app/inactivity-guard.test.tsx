import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InactivityGuard } from "./inactivity-guard";

const bio = vi.hoisted(() => ({ registered: true, verify: vi.fn(), chime: vi.fn() }));

vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ navigate: vi.fn() }),
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: "/beranda" }, isLoading: false }),
}));
vi.mock("@tanstack/react-query", () => ({ useIsFetching: () => 0 }));
vi.mock("@/integrations/supabase/client", () => {
  const user = { id: "u1", user_metadata: {} };
  return {
    supabase: {
      auth: {
        getSession: async () => ({ data: { session: { user } } }),
        getUser: async () => ({ data: { user } }),
      },
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
    },
  };
});
vi.mock("@/lib/chime", () => ({ playChime: bio.chime, primeChime: vi.fn() }));
vi.mock("@/lib/security-auth", () => ({
  cachePinHash: () => true,
  clearDeviceLocks: vi.fn(),
  checkBiometricAvailability: async () => true,
  hasPinRegistered: () => true,
  hasBiometricRegistered: () => bio.registered,
  verifyPin: vi.fn(),
  verifyBiometric: bio.verify,
}));

const afterSplash = () => act(() => vi.advanceTimersByTimeAsync(1600));

describe("Face ID saat aplikasi dibuka", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as never;
    bio.registered = true;
    bio.verify.mockReset();
    bio.chime.mockReset();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("memindai sekali setelah animasi, lalu terbuka tanpa PIN", async () => {
    bio.verify.mockResolvedValue(true);
    render(<InactivityGuard />);
    expect(bio.verify).not.toHaveBeenCalled();
    await afterSplash();
    expect(bio.verify).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("menampilkan PIN bila Face ID gagal", async () => {
    bio.verify.mockResolvedValue(false);
    render(<InactivityGuard />);
    await afterSplash();
    expect(screen.getByText("Masukkan PIN")).toBeTruthy();
  });

  it("bisa pindah ke PIN bila pemindai tidak muncul", async () => {
    bio.verify.mockReturnValue(new Promise(() => {}));
    render(<InactivityGuard />);
    await afterSplash();
    fireEvent.click(screen.getByText("Pakai PIN"));
    expect(screen.getByText("Masukkan PIN")).toBeTruthy();
  });

  it("menyambung animasi logo setelah login dari layar Masuk", async () => {
    bio.registered = false;
    render(<InactivityGuard />);
    await afterSplash();
    act(() => void window.dispatchEvent(new Event("ruma:login")));
    expect(document.querySelector("svg.ruma-merged")).toBeTruthy();
    expect(bio.chime).toHaveBeenCalledTimes(1);
  });

  it("langsung PIN bila Face ID belum diaktifkan", async () => {
    bio.registered = false;
    render(<InactivityGuard />);
    await afterSplash();
    expect(bio.verify).not.toHaveBeenCalled();
    expect(screen.getByText("Masukkan PIN")).toBeTruthy();
  });
});
