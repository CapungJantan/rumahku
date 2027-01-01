import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Balance, BalanceToggle, useBalanceVisible } from "@/components/app/balance-visibility";
import {
  cardStatus,
  isCard,
  walletGroup,
  WALLET_GROUPS,
  type WalletGroup,
  type WalletWithBalance,
} from "@/lib/wallet";

const GROUP_COLOR: Record<WalletGroup, string> = {
  bank: "bg-terra",
  ewallet: "bg-sage",
  card: "bg-muted",
  cash: "bg-ink",
};

/** Samakan lebar semua kotak dompet dengan isi terlebar, termasuk saat saldo ditampilkan. */
function useUniformWidth(wallets: WalletWithBalance[]) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || typeof ResizeObserver === "undefined") return undefined;
    const contents = Array.from(root.querySelectorAll<HTMLElement>("[data-wallet-content]"));
    const observer = new ResizeObserver(() => {
      const width = Math.max(0, ...contents.map((el) => el.offsetWidth));
      root.style.setProperty("--wallet-w", `${width}px`);
    });
    contents.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [wallets]);
  return ref;
}

/** Total saldo, lalu kategori dompet; rincian per dompet muncul saat kategori disentuh. */
export function WalletBoard({ total, wallets }: { total: number; wallets: WalletWithBalance[] }) {
  const groups = WALLET_GROUPS.map((group) => {
    const items = wallets.filter((w) => walletGroup(w.kind) === group.id);
    // Kartu kredit berupa tagihan; kelompok lain berupa saldo.
    const total = items.reduce((sum, w) => sum + (isCard(w) ? cardStatus(w).debt : w.balance), 0);
    return { ...group, items, total };
  }).filter((group) => group.items.length);
  const ref = useUniformWidth(wallets);
  const [open, setOpen] = useState<Partial<Record<WalletGroup, boolean>>>({});

  // Rincian dompet hanya bisa dibuka saat intip saldo aktif.
  const peek = useBalanceVisible();

  return (
    <div ref={ref} className="mt-2">
      <p className="text-muted text-[12px]">Total saldo</p>
      <div className="flex items-center gap-1">
        <p className="font-display text-[length:clamp(22px,7.5vw,30px)]">
          <Balance value={total} />
        </p>
        <BalanceToggle />
      </div>

      {groups.map((g) => (
        <div key={g.id} className="border-t border-line mt-2 pt-1">
          <button
            type="button"
            aria-expanded={peek && !!open[g.id]}
            onClick={() => peek && setOpen((v) => ({ ...v, [g.id]: !v[g.id] }))}
            className="flex w-full items-center gap-2 py-2 text-left text-muted text-[11px] uppercase"
          >
            <span className={`w-2 h-2 rounded-full ${GROUP_COLOR[g.id]}`} />
            <span className="flex-1">{g.title}</span>
            <span className="text-[13px] font-semibold normal-case text-ink whitespace-nowrap">
              {g.id === "card" && "Tagihan "}
              <Balance value={g.total} />
            </span>
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={`transition-transform ${peek && open[g.id] ? "rotate-180" : ""}`}
            />
          </button>
          <div
            role="region"
            aria-label={`Dompet ${g.title}`}
            tabIndex={0}
            className={`flex gap-2 overflow-x-auto overscroll-x-contain snap-x no-scrollbar ${peek && open[g.id] ? "mt-1" : "invisible h-0"}`}
          >
            {g.items.map((w) => (
              <div
                key={w.id}
                className="shrink-0 snap-start rounded-[14px] border border-line bg-surface px-2 py-2"
              >
                <div className="min-w-[var(--wallet-w)]">
                  <div data-wallet-content className="w-max">
                    <p className="max-w-[180px] truncate text-[11px] text-muted">{w.name}</p>
                    <p className="text-[13px] font-semibold whitespace-nowrap">
                      {isCard(w) ? (
                        <>
                          Tagihan <Balance value={cardStatus(w).debt} />
                        </>
                      ) : (
                        <Balance value={w.balance} />
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {!wallets.length && <p className="text-muted text-[13px] py-2">Belum ada dompet.</p>}
    </div>
  );
}
