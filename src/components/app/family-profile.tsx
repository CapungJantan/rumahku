import { useRef, useState, type ChangeEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { uploadPhoto, useFamilyBackground, usePhoto, type Family } from "@/lib/data";
import { IconCopy } from "@/components/app/icons";
import { PhotoCropper } from "@/components/app/photo-cropper";

/** Tombol pensil dengan kartu melayang, seperti menu profil di atas. */
function PencilMenu({
  label,
  busy,
  hasImage,
  onPick,
  onRemove,
}: {
  label: "foto" | "latar";
  busy: boolean;
  hasImage: boolean;
  onPick: (e: ChangeEvent<HTMLInputElement>) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  // Input ada di luar kartu agar tetap terpasang setelah kartu ditutup.
  const input = useRef<HTMLInputElement>(null);
  const item =
    "flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] text-ink hover:bg-sand/60 active:bg-sand";
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={busy}
        aria-label={`Atur ${label}`}
        aria-expanded={open}
        className="grid h-9 w-9 place-items-center rounded-full border-2 border-bg bg-terra text-surface active:scale-95 disabled:opacity-50"
      >
        <Pencil size={15} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[65]" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-[70] mt-1 w-[180px] rounded-2xl border border-line bg-surface p-2 shadow-xl animate-in fade-in zoom-in-95 duration-150">
            <button
              type="button"
              className={item}
              onClick={() => {
                setOpen(false);
                input.current?.click();
              }}
            >
              <ImagePlus size={15} className="text-muted" />
              {hasImage ? "Ubah" : "Tambah"} {label}
            </button>
            {hasImage && (
              <button
                type="button"
                className={item}
                onClick={() => {
                  setOpen(false);
                  onRemove();
                }}
              >
                <Trash2 size={15} className="text-muted" />
                Hapus {label}
              </button>
            )}
          </div>
        </>
      )}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={onPick} />
    </div>
  );
}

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
        {canEdit && (
          <div className="absolute right-3 top-3">
            <PencilMenu
              label="latar"
              busy={busy}
              hasImage={!!background}
              onPick={pickBackground}
              onRemove={removeBackground}
            />
          </div>
        )}
      </div>
      <div className="relative -mt-16">
        {avatar}
        {canEdit && (
          <div className="absolute -bottom-1 -right-1">
            <PencilMenu
              label="foto"
              busy={busy}
              hasImage={!!family.cover_url}
              onPick={pickPhoto}
              onRemove={removePhoto}
            />
          </div>
        )}
      </div>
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
