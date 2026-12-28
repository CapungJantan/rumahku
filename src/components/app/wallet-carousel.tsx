import { Link } from "@tanstack/react-router";
import { Plus, Wallet as WalletIcon } from "lucide-react";
import { BULAN, parseDate, rp } from "@/lib/format";
import { cardStatus, isCard, nextDueDate, type WalletWithBalance } from "@/lib/wallet";
import { Balance } from "@/components/app/balance-visibility";

const WALLET_BG: Record<string, string> = {
  ink: "bg-[#222222]",
  terra: "bg-[#C65A33]",
  yellow: "bg-[#E5A93C]",
  orange: "bg-[#E67E22]",
  pink: "bg-[#D85A8A]",
  navy: "bg-[#244B7A]",
  sky: "bg-[#2980B9]",
  teal: "bg-[#16A085]",
  green: "bg-[#2D8A4E]",
  sage: "bg-[#6F8F72]",
  purple: "bg-[#7D3C98]",
  rose: "bg-[#C0392B]",
  brown: "bg-[#5D4037]",
  steel: "bg-[#4A5568]",
  clay: "bg-clay",
  forest: "bg-[#2D5A46]",
  plum: "bg-[#6B2D46]",
  amber: "bg-[#9E6229]",
  espresso: "bg-[#4A3525]",
  olive: "bg-[#5B6338]",
  mauve: "bg-[#6D4968]",
};

export function WalletCarousel({ wallets, onSelect, onAdd, addLabel = "Tambah dompet", label = "Daftar kartu dompet" }: {
  wallets: WalletWithBalance[];
  /** Tanpa onSelect, kartu membuka halaman Keuangan. */
  onSelect?: (wallet: WalletWithBalance) => void;
  label?: string;
  /** Menampilkan kotak + di urutan terakhir. */
  onAdd?: () => void;
  addLabel?: string;
}) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="flex gap-2.5 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar py-1">
      {wallets.map((wallet, index) => {
        const className = `w-[85%] shrink-0 snap-start rounded-[22px] p-4 min-w-0 text-left ${wallet.color === "clay" ? "text-ink" : "text-surface"} ${
          WALLET_BG[wallet.color] || (index % 2 === 0 ? "bg-terra" : "bg-ink")
        }`;
        return onSelect ? (
          <button key={wallet.id} type="button" onClick={() => onSelect(wallet)} className={className}>
            <CardFace wallet={wallet} />
          </button>
        ) : (
          <Link key={wallet.id} to="/keuangan" className={className}>
            <CardFace wallet={wallet} />
          </Link>
        );
      })}
      {onAdd && (
        <button type="button" onClick={onAdd} aria-label={addLabel} className="w-[85%] min-h-[176px] shrink-0 snap-start rounded-[22px] border-2 border-dashed border-ink/25 text-muted grid place-items-center active:scale-95 transition-transform">
          <Plus size={32} strokeWidth={1.5} />
        </button>
      )}
      {!wallets.length && !onAdd && <p className="text-muted text-[13px] py-3">Belum ada dompet.</p>}
    </div>
  );
}

function CardFace({ wallet }: { wallet: WalletWithBalance }) {
  const card = isCard(wallet) ? cardStatus(wallet) : null;
  const due = card && card.debt > 0 && wallet.due_day ? nextDueDate(wallet.due_day) : null;
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <WalletIcon size={20} strokeWidth={1.5} />
        <span className="text-[11px] uppercase opacity-80 truncate">{wallet.kind}</span>
      </div>
      <p className="text-[16px] font-semibold mt-3 truncate" title={wallet.name}>{wallet.name}</p>
      <p className="text-[10px] opacity-75 mt-3">{card ? "TAGIHAN" : "SALDO"}</p>
      <p className="font-display text-[length:clamp(17px,5.5vw,22px)] font-semibold"><Balance value={card ? card.debt : wallet.balance} /></p>
      {card && (
        <p className="text-[12px] font-medium truncate">
          {card.remaining === null ? "Limit belum diisi" : <>Sisa limit <Balance value={card.remaining} /></>}
        </p>
      )}
      <p className="text-[11px] opacity-75 mt-3 truncate">
        {due
          ? `Jatuh tempo ${parseDate(due.date).getDate()} ${BULAN[parseDate(due.date).getMonth()]?.slice(0, 3)} · ${due.days === 0 ? "hari ini" : `${due.days} hari lagi`}`
          : wallet.last4 ? `•••• ${wallet.last4}` : wallet.label || "Dompet Aktif"}
      </p>
    </>
  );
}
