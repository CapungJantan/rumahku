import { useEffect, useRef } from "react";
import { Balance, BalanceToggle } from "@/components/app/balance-visibility";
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

/** Total saldo, bilah proporsi per kelompok, lalu rincian per dompet. */
export function WalletBoard({ total, wallets }: { total: number; wallets: WalletWithBalance[] }) {
  const groups = WALLET_GROUPS.map((group) => {
    const items = wallets.filter((w) => walletGroup(w.kind) === group.id);
    // Kartu kredit adalah utang, jadi tidak masuk bilah proporsi.
    const share = items.reduce((sum, w) => sum + (isCard(w) ? 0 : Math.max(0, w.balance)), 0);
    return { ...group, items, share };
  }).filter((group) => group.items.length);
  const ref = useUniformWidth(wallets);

  return (
    <div ref={ref} className="mt-3">
      <p className="text-muted text-[12px]">Total saldo</p>
      <div className="flex items-center gap-1">
        <p className="font-display text-[length:clamp(22px,7.5vw,30px)]">
          <Balance value={total} />
        </p>
        <BalanceToggle />
      </div>

      <div className="flex gap-0.5 h-2 mt-2" aria-hidden="true">
        {groups
          .filter((g) => g.share > 0)
          .map((g) => (
            <span
              key={g.id}
              className={`rounded-full min-w-1 basis-0 ${GROUP_COLOR[g.id]}`}
              style={{ flexGrow: g.share }}
            />
          ))}
      </div>

      {groups.map((g) => (
        <div key={g.id} className="border-t border-line mt-3 pt-2">
          <p className="flex items-center gap-2 text-muted text-[11px] uppercase">
            <span className={`w-2 h-2 rounded-full ${GROUP_COLOR[g.id]}`} />
            {g.title}
          </p>
          <div
            role="region"
            aria-label={`Dompet ${g.title}`}
            tabIndex={0}
            className="flex gap-2 overflow-x-auto overscroll-x-contain snap-x no-scrollbar mt-2"
          >
            {g.items.map((w) => (
              <div
                key={w.id}
                className="shrink-0 snap-start rounded-[14px] border border-line bg-surface px-3 py-2"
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

      {!wallets.length && <p className="text-muted text-[13px] py-3">Belum ada dompet.</p>}
    </div>
  );
}
