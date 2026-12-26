import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { financeQuery } from "@/lib/finance.functions";
import { rp, parseAmount, fmtAmountInput } from "@/lib/format";
import { Btn, Card, Field, ProgressBar, Screen, TextInput } from "@/components/app/ui";
import { Money } from "@/components/app/money";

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
                <span className="text-[14px] font-semibold text-ink mt-1 block"><Money value={totalBudgeted} /></span>
              </Card>
              <Card className="p-3.5 bg-surface border border-line">
                <span className="text-[10px] text-muted font-semibold uppercase block">Terpakai</span>
                <span className="text-[14px] font-semibold text-terra mt-1 block"><Money value={totalSpent} /></span>
              </Card>
            </div>

            <p className="text-[12px] text-muted">
              Sentuh kategori untuk mengatur atau mengubah batas anggarannya.
            </p>

                        <div className="space-y-2.5">
              {categoryBudgets.map((cat) => {
                const isEditing = editCatId === cat.id;

                return (
                  <Card
                    key={cat.id}
                    onClick={() => {
                      if (isEditing) {
                        setEditCatId(null);
                      } else {
                        setEditCatId(cat.id);
                        setEditCatName(cat.name);
                        setEditBudgetAmount(cat.budget ? fmtAmountInput(String(cat.budget)) : "");
                      }
                    }}
                    className="p-3.5 bg-surface border border-line space-y-3 cursor-pointer transition-colors"
                  >
                    {/* Ringkasan Informasi Kategori */}
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[14px] font-semibold text-ink truncate">{cat.name}</span>
                      <div className="text-right shrink-0">
                        <span className={`text-[13px] font-semibold ${cat.status.over ? "text-terra" : "text-ink"}`}>
                          <Money value={cat.spent} />
                        </span>
                        <span className="text-[11px] text-muted block">
                          dari <Money value={cat.budget > 0 ? cat.budget : 0} />
                        </span>
                      </div>
                    </div>

                    {cat.budget > 0 ? (
                      <div className="space-y-1">
                        <ProgressBar pct={cat.status.pct} tone={cat.status.over ? "terra" : "sage"} />
                        <div className="flex justify-between text-[10px] text-muted">
                          <span>{Math.round(cat.status.pct)}% terpakai</span>
                          <span>{cat.status.over ? "Lewat " : "Sisa "}<Money value={cat.status.over ? cat.spent - cat.budget : cat.status.remaining} /></span>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-terra font-medium">Belum ada batas anggaran</div>
                    )}

                    {/* Formulir Ubah Anggaran Menempel di Bawah (Gaya Wishlist) */}
                    {isEditing && (
                      <form
                        onSubmit={handleSaveBudget}
                        onClick={(e) => e.stopPropagation()}
                        className="pt-2.5 border-t border-line/60 space-y-2.5 animate-in fade-in duration-150"
                      >
                        <div className="flex items-center justify-between text-[11px] text-muted">
                          <span className="font-semibold text-ink">Ubah Batas Anggaran</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditCatId(null);
                            }}
                            className="hover:text-terra transition-colors"
                          >
                            Tutup ✕
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <label className="text-[11px] text-muted font-medium block">Nama Kategori</label>
                            <TextInput
                              value={editCatName}
                              onChange={(e) => setEditCatName(e.target.value)}
                              required
                              className="!h-8 text-[12px]"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] text-muted font-medium block">Limit Bulanan (Rp)</label>
                            <TextInput
                              type="text"
                              inputMode="numeric"
                              placeholder="0 (tanpa limit)"
                              value={editBudgetAmount}
                              onChange={(e) => setEditBudgetAmount(fmtAmountInput(e.target.value))}
                              className="!h-8 text-[12px]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditCatId(null);
                            }}
                            className="h-8 px-3 text-[12px] font-medium text-muted hover:text-ink rounded-full border border-line bg-surface transition-colors"
                          >
                            Batal
                          </button>
                          <button
                            type="submit"
                            disabled={busy}
                            className="h-8 px-4 text-[12px] font-semibold text-white bg-terra hover:bg-terra/90 rounded-full transition-colors disabled:opacity-50"
                          >
                            {busy ? "Menyimpan…" : "Simpan"}
                          </button>
                        </div>
                      </form>
                    )}
                  </Card>
                );
              })}
            </div>
          </>
        )}
      </Screen>
    </div>
  );
}
