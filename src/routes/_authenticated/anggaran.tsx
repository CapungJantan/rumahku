import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { rp, parseAmount, fmtAmountInput } from "@/lib/format";
import { Btn, Card, Field, ProgressBar, Screen, TextInput } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/anggaran")({
  head: () => ({
    meta: [
      { title: "Anggaran · Rumahku" },
      { name: "description", content: "Batas belanja bulanan per kategori keluarga." },
    ],
  }),
  loader: ({ context }) => { void context.queryClient.prefetchQuery(financeQuery()); },
  component: AnggaranPage,
});

function AnggaranPage() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(financeQuery());
  const categoryBudgets = data?.categoryBudgets ?? [];

  const [busy, setBusy] = useState(false);
  const [editCatId, setEditCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editBudgetAmount, setEditBudgetAmount] = useState("");

  const totalBudgeted = useMemo(() => categoryBudgets.reduce((s, c) => s + c.budget, 0), [categoryBudgets]);
  const totalSpent = useMemo(() => categoryBudgets.reduce((s, c) => s + c.spent, 0), [categoryBudgets]);

  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    if (!editCatId || !editCatName.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase
        .from("categories")
        .update({ name: editCatName.trim(), budget: parseAmount(editBudgetAmount) })
        .eq("id", editCatId);
      if (error) throw error;
      toast.success("Kategori berhasil diperbarui!");
      setEditCatId(null);
      setEditCatName("");
      setEditBudgetAmount("");
      void qc.invalidateQueries({ queryKey: ["keuangan"] });
      void qc.invalidateQueries({ queryKey: ["beranda"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui kategori.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[440px]">
      <Screen className="space-y-4">
        <div className="sticky top-16 z-20 -mx-5 px-5 py-2 bg-bg flex items-center gap-3">
          <Link to="/keuangan" aria-label="Kembali" className="w-10 h-10 shrink-0 rounded-full border border-line bg-surface flex items-center justify-center text-ink"><ArrowLeft size={18} /></Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-[18px] font-semibold text-ink leading-tight">Anggaran Bulanan</h1>
            <p className="text-[12px] text-muted truncate">Batas belanja per kategori bulan ini</p>
          </div>
        </div>

        {!data ? (
          <Card className="p-6 text-center text-[13px] text-muted bg-surface border border-line">Buat atau gabung keluarga dulu di Beranda.</Card>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <Card className="p-3.5 bg-surface border border-line">
                <span className="text-[10px] text-muted font-semibold uppercase block">Dialokasikan</span>
                <span className="text-[17px] font-semibold text-ink mt-1 block">{rp(totalBudgeted)}</span>
              </Card>
              <Card className="p-3.5 bg-surface border border-line">
                <span className="text-[10px] text-muted font-semibold uppercase block">Terpakai</span>
                <span className="text-[17px] font-semibold text-terra mt-1 block">{rp(totalSpent)}</span>
              </Card>
            </div>

            {editCatId ? (
              <form onSubmit={handleSaveBudget} className="p-4 bg-surface rounded-[20px] border border-line space-y-3">
                <div className="text-[13px] font-semibold text-ink">Ubah Batas Anggaran</div>
                <Field label="Nama Kategori">
                  <TextInput value={editCatName} onChange={(e) => setEditCatName(e.target.value)} required />
                </Field>
                <Field label="Limit Bulanan (Rp)">
                  <TextInput
                    type="text"
                    inputMode="numeric"
                    placeholder="Contoh: 1.500.000 (0 jika tanpa limit)"
                    value={editBudgetAmount}
                    onChange={(e) => setEditBudgetAmount(fmtAmountInput(e.target.value))}
                  />
                </Field>
                <div className="flex gap-2 pt-2">
                  <Btn type="button" variant="ghost" className="flex-1" onClick={() => setEditCatId(null)}>Batal</Btn>
                  <Btn type="submit" disabled={busy} className="flex-1">{busy ? "Menyimpan…" : "Simpan"}</Btn>
                </div>
              </form>
            ) : (
              <p className="text-[12px] text-muted">Sentuh kategori untuk mengubah limitnya.</p>
            )}

            <div className="space-y-2.5">
              {categoryBudgets.map((cat) => (
                <Card
                  key={cat.id}
                  onClick={() => {
                    setEditCatId(cat.id);
                    setEditCatName(cat.name);
                    setEditBudgetAmount(cat.budget ? fmtAmountInput(String(cat.budget)) : "");
                  }}
                  className="p-4 bg-surface border border-line space-y-2 cursor-pointer active:scale-[0.99] transition-transform"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[14px] font-semibold text-ink truncate">{cat.name}</span>
                    <div className="text-right shrink-0">
                      <span className={`text-[13px] font-semibold ${cat.status.over ? "text-terra" : "text-ink"}`}>{rp(cat.spent)}</span>
                      <span className="text-[11px] text-muted block">dari {cat.budget > 0 ? rp(cat.budget) : "Rp0"}</span>
                    </div>
                  </div>
                  {cat.budget > 0 ? (
                    <div className="space-y-1">
                      <ProgressBar pct={cat.status.pct} tone={cat.status.over ? "terra" : "sage"} />
                      <div className="flex justify-between text-[10px] text-muted">
                        <span>{Math.round(cat.status.pct)}% terpakai</span>
                        <span>{cat.status.over ? `Lewat ${rp(cat.spent - cat.budget)}` : `Sisa ${rp(cat.status.remaining)}`}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-terra font-medium">Belum ada batas anggaran</div>
                  )}
                </Card>
              ))}
            </div>
          </>
        )}
      </Screen>
    </div>
  );
}
