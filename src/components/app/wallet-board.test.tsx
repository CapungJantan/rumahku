import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { hideBalances } from "./balance-visibility";
import { WalletBoard } from "./wallet-board";
import type { WalletWithBalance } from "@/lib/wallet";

afterEach(() => {
  cleanup();
  hideBalances();
});

const wallet = { id: "a", name: "BCA", kind: "bank", balance: 1000 } as WalletWithBalance;

describe("WalletBoard", () => {
  it("hanya membuka rincian saat intip saldo aktif", () => {
    render(<WalletBoard total={1000} wallets={[wallet]} />);
    const group = () => screen.getByRole("button", { expanded: false });
    fireEvent.click(group());
    expect(group()).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tampilkan saldo" }));
    fireEvent.click(group());
    expect(screen.getByRole("button", { expanded: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sembunyikan saldo" }));
    expect(screen.queryByRole("button", { expanded: true })).toBeNull();
  });
});
