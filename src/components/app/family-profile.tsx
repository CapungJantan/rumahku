import { useState, type ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { uploadPhoto, useFamilyBackground, usePhoto, type Family } from "@/lib/data";
import { IconCopy } from "@/components/app/icons";
import { PhotoCropper } from "@/components/app/photo-cropper";

/** Kepala halaman Keluarga bergaya profil: foto bulat, nama, kode, dan ringkasan angka. */
export function FamilyProfile({
  family,
  canEdit,
  stats,
  onCopyCode,
}: {
  family: Family;
  canEdit: boolean;
  stats: { label: string; value: number }[];
  onCopyCode: () => void;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<File | null>(null);
  const { data: photo } = usePhoto(family.cover_url);
  const [pickedBg, setPickedBg] = useState<File | null>(null);
  const { data: background } = useFamilyBackground(family.id);

  function pickPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // agar foto yang sama bisa dipilih lagi
    if (file) setPicked(file);
  }

  async function savePhoto(file: File) {
    setBusy(true);
    try {
      const path = await uploadPhoto(family.id, file, "profil");
      if (!path) return;
      // RLS yang menolak tidak memberi error, jadi pastikan barisnya benar-benar berubah.
      const { data, error } = await supabase
        .from("families")
        .update({ cover_url: path })
        .eq("id", family.id)
        .select("id");
      if (error || !data?.length) throw error ?? new Error("Tidak ada izin");
      await qc.invalidateQueries({ queryKey: ["beranda"] });
      toast.success("Foto keluarga diperbarui.");
      setPicked(null);
    } catch {
      toast.error("Foto belum bisa disimpan. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  function pickBackground(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) setPickedBg(file);
  }

  async function saveBackground(file: File) {
    setBusy(true);
    try {
      if (!(await uploadPhoto(family.id, file, "latar"))) return;
      await qc.invalidateQueries({ queryKey: ["background", family.id] });
      toast.success("Latar diperbarui.");
      setPickedBg(null);
    } finally {
      setBusy(false);
    }
  }

  async function removeBackground() {
    if (!confirm("Hapus latar?")) return;
    setBusy(true);
    try {
      const marker = new File([], "latar.kosong", { type: "image/jpeg" });
      if (!(await uploadPhoto(family.id, marker, "latar"))) return;
      await qc.invalidateQueries({ queryKey: ["background", family.id] });
      toast.success("Latar dihapus.");
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    if (!confirm("Hapus foto keluarga?")) return;
    setBusy(true);
    try {
      const { data, error } = await supabase
        .from("families")
        .update({ cover_url: null })
        .eq("id", family.id)
        .select("id");
      if (error || !data?.length) throw error ?? new Error("Tidak ada izin");
      await qc.invalidateQueries({ queryKey: ["beranda"] });
      toast.success("Foto keluarga dihapus.");
    } catch {
      toast.error("Foto belum bisa dihapus. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  const avatar = (
    <span className="grid h-24 w-24 place-items-center overflow-hidden rounded-full border-2 border-surface bg-sand text-4xl">
      {photo ? (
        <img src={photo} alt="Foto keluarga" className="h-full w-full object-cover" />
      ) : (
        "🏡"
      )}
    </span>
  );

  return (
    <header className="flex flex-col items-center gap-2 text-center">
      {/* Latar gaya TikTok: selebar layar, memudar di bawah */}
      <div className="relative -mx-5 -mt-2 aspect-[16/9] self-stretch overflow-hidden bg-sand">
        {background && <img src={background} alt="" className="h-full w-full object-cover" />}
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent from-40% to-bg" />
        {canEdit && background && (
          <button
            type="button"
            onClick={removeBackground}
            disabled={busy}
            className="absolute left-3 top-3 h-10 rounded-full bg-black/45 px-4 text-[12px] font-semibold text-white disabled:opacity-50"
          >
            Hapus latar
          </button>
        )}
        {canEdit && (
          <label
            className={`absolute right-3 top-3 flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-black/45 px-4 text-[12px] font-semibold text-white focus-within:ring-2 focus-within:ring-terra ${busy ? "opacity-50" : ""}`}
          >
            <Camera size={15} />
            {background ? "Ubah latar" : "Tambah latar"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={busy}
              onChange={pickBackground}
            />
          </label>
        )}
      </div>
      {canEdit ? (
        <label
          className={`relative -mt-16 cursor-pointer rounded-full focus-within:ring-2 focus-within:ring-terra ${busy ? "opacity-50" : ""}`}
        >
          {avatar}
          <span className="absolute bottom-0 right-0 grid h-8 w-8 place-items-center rounded-full border-2 border-bg bg-terra text-surface">
            {photo ? <Camera size={15} /> : <Plus size={18} />}
          </span>
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Unggah foto keluarga"
            disabled={busy}
            onChange={pickPhoto}
          />
        </label>
      ) : (
        <div className="relative -mt-16">{avatar}</div>
      )}
      {canEdit && family.cover_url && (
        <button
          type="button"
          onClick={removePhoto}
          disabled={busy}
          className="px-3 py-1 text-[12px] font-semibold text-terra disabled:opacity-50"
        >
          Hapus foto
        </button>
      )}
      <h2 className="font-display text-[20px] font-bold text-ink">{family.name}</h2>
      <button
        type="button"
        onClick={onCopyCode}
        aria-label="Salin Kode Undangan"
        className="flex items-center gap-1.5 text-[12px] text-muted active:opacity-75"
      >
        Kode Undangan
        <span className="font-mono font-bold tracking-widest text-terra">{family.invite_code}</span>
        <IconCopy size={14} />
      </button>
      <dl className="mt-1 flex divide-x divide-line">
        {stats.map((s) => (
          <div key={s.label} className="flex min-w-[88px] flex-col-reverse px-3">
            <dt className="text-[11px] text-muted">{s.label}</dt>
            <dd className="text-[17px] font-bold text-ink">{s.value}</dd>
          </div>
        ))}
      </dl>
      <PhotoCropper file={picked} busy={busy} onCancel={() => setPicked(null)} onSave={savePhoto} />
      <PhotoCropper
        shape="banner"
        file={pickedBg}
        busy={busy}
        onCancel={() => setPickedBg(null)}
        onSave={saveBackground}
      />
    </header>
  );
}
