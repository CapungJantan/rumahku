import { Link } from "@tanstack/react-router";
import { Wallet as WalletIcon } from "lucide-react";
import type { Wallet } from "@/lib/data";
import { rp } from "@/lib/format";

export function WalletCarousel({ wallets }: { wallets: (Wallet & { balance: number })[] }) {
  return (
    <div role="region" aria-label="Daftar kartu dompet" tabIndex={0} className="flex gap-2.5 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar py-1">
      {wallets.map((wallet, index) => (
        <Link key={wallet.id} to="/keuangan" className={`w-[85%] shrink-0 snap-start rounded-[22px] p-4 min-w-0 text-surface ${
          wallet.color === "sage" ? "bg-sage" :
          wallet.color === "clay" ? "bg-clay" :
          wallet.color === "navy" ? "bg-[#2B4C6F]" :
          wallet.color === "forest" ? "bg-[#2D5A46]" :
          wallet.color === "plum" ? "bg-[#6B2D46]" :
          wallet.color === "amber" ? "bg-[#9E6229]" :
          wallet.color === "teal" ? "bg-[#206371]" :
          wallet.color === "rose" ? "bg-[#A64B54]" :
          wallet.color === "espresso" ? "bg-[#4A3525]" :
          wallet.color === "steel" ? "bg-[#3D5266]" :
          wallet.color === "olive" ? "bg-[#5B6338]" :
          wallet.color === "mauve" ? "bg-[#6D4968]" :
          wallet.color === "ink" ? "bg-ink" :
          wallet.color === "terra" ? "bg-terra" :
          (index % 2 === 0 ? "bg-terra" : "bg-ink")
        }`}>
          <div className="flex items-center justify-between gap-2"><WalletIcon size={20} strokeWidth={1.5} /><span className="text-[11px] uppercase opacity-80 truncate">{wallet.kind}</span></div>
          <p className="text-[16px] font-semibold mt-3 truncate" title={wallet.name}>{wallet.name}</p>
          <p className="text-[10px] opacity-75 mt-3">SALDO</p>
          <p className="font-display text-[22px] font-semibold break-all">{rp(wallet.balance)}</p>
          <p className="text-[11px] opacity-75 mt-3 truncate">{wallet.last4 ? `•••• ${wallet.last4}` : wallet.label || "Dompet Aktif"}</p>
        </Link>
      ))}
      {!wallets.length && <p className="text-muted text-[13px] py-3">Belum ada dompet.</p>}
    </div>
  );
}
