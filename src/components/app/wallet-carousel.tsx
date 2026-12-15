import { Link } from "@tanstack/react-router";
import { Wallet as WalletIcon } from "lucide-react";
import type { Wallet } from "@/lib/data";
import { rp } from "@/lib/format";

export function WalletCarousel({ wallets }: { wallets: (Wallet & { balance: number })[] }) {
  return (
    <div role="region" aria-label="Daftar kartu dompet" tabIndex={0} className="flex gap-2.5 overflow-x-auto overscroll-x-contain snap-x snap-mandatory no-scrollbar py-1">
      {wallets.map((wallet, index) => (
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
          // Kompatibilitas untuk dompet lama:
          clay: "bg-clay",
          forest: "bg-[#2D5A46]",
          plum: "bg-[#6B2D46]",
          amber: "bg-[#9E6229]",
          espresso: "bg-[#4A3525]",
          olive: "bg-[#5B6338]",
          mauve: "bg-[#6D4968]",
        };

        <Link
          key={wallet.id}
          to="/keuangan"
          className={`w-[85%] shrink-0 snap-start rounded-[22px] p-4 min-w-0 text-surface ${
            WALLET_BG[wallet.color] || (index % 2 === 0 ? "bg-terra" : "bg-ink")
          }`}
        >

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
