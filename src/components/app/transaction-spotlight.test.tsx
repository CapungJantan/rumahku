import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ButtonHTMLAttributes } from "react";
import { TransactionSpotlight } from "./transaction-spotlight";

vi.mock("@/components/app/ui", () => ({
  Btn: ({ variant: _variant, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: string }) => <button {...props} />,
}));
afterEach(cleanup);

describe("Transaction spotlight actions", () => {
  it("opens editing only after selecting the transaction and edit action", () => {
    const edit = vi.fn();
    render(<TransactionSpotlight label="Pilih transaksi Belanja" className="" onEdit={edit}>Belanja</TransactionSpotlight>);
    fireEvent.click(screen.getByRole("button", { name: "Pilih transaksi Belanja" }));
    expect(edit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Edit transaksi" }));
    expect(edit).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("delegates deletion to the existing confirmation instead of deleting on selection", () => {
    const remove = vi.fn();
    render(<TransactionSpotlight label="Pilih transaksi Belanja" className="" onDelete={remove}>Belanja</TransactionSpotlight>);
    fireEvent.click(screen.getByRole("button", { name: "Pilih transaksi Belanja" }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Hapus transaksi" }));
    expect(remove).toHaveBeenCalledOnce();
  });
  it("dismisses without executing either action when the surrounding area is pressed", () => {
    const edit = vi.fn();
    const remove = vi.fn();
    render(<TransactionSpotlight label="Pilih transaksi Belanja" className="" onEdit={edit} onDelete={remove}>Belanja</TransactionSpotlight>);
    fireEvent.click(screen.getByRole("button", { name: "Pilih transaksi Belanja" }));
    fireEvent.click(screen.getByRole("button", { name: "Tutup pilihan transaksi" }));
    expect(edit).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});