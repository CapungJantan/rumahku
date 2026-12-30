import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DailyAllowanceCard } from "./daily-allowance";

afterEach(cleanup);

describe("DailyAllowanceCard", () => {
  it("membuka dan menutup rincian lewat seluruh kartu", () => {
    render(
      <DailyAllowanceCard categories={[{ id: "a", name: "Makan", budget: 300000, spent: 0 }]} />,
    );
    const card = screen.getByRole("button");
    expect(screen.queryByRole("list")).toBeNull();
    fireEvent.click(card);
    expect(screen.getByRole("list")).toBeTruthy();
    fireEvent.click(card);
    expect(screen.queryByRole("list")).toBeNull();
  });
});
