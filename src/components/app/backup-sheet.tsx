import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Upload } from "lucide-react";
import { collectBackup, restoreBackup } from "@/lib/backup";
import { Sheet } from "@/components/app/ui";
import { MenuRow } from "@/components/app/menu-row";

export function BackupSheet({
  open,
  onClose,
  familyId,
  familyName,
}: {
  open: boolean;
  onClose: () => void;
  familyId: string | undefined;
  familyName: string;
}) {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [working, setWorking] = useState<"backup" | "restore" | null>(null);

  async function handleBackup() {
    if (!familyId) {
      toast.error("Data keluarga tidak ditemukan.");
      return;
    }
    setWorking("backup");
    try {
      const payload = {
        app: "Ruma",
        version: "1.0",
        exported_at: new Date().toISOString(),
        family: { id: familyId, name: familyName },
        data: await collectBackup(familyId),
      };
      const fileData = JSON.stringify(payload, null, 2);
      const safeName = familyName.toLowerCase().replace(/[^a-z0-9]/g, "-");
      const fileName = `ruma-${safeName}-${new Date().toISOString().split("T")[0]}.json`;

      if ("showSaveFilePicker" in window) {
        try {
          const handle = await (window as any).showSaveFilePicker({
            suggestedName: fileName,
            types: [
              { description: "JSON Backup Ruma", accept: { "application/json": [".json"] } },
            ],
          });
          const stream = await handle.createWritable();
          await stream.write(fileData);
          await stream.close();
          toast.success("File cadangan berhasil disimpan.");
          return;
        } catch (err) {
          if ((err as Error).name === "AbortError") {
            toast.info("Penyimpanan dibatalkan.");
            return;
          }
        }
      }

      const url = URL.createObjectURL(new Blob([fileData], { type: "application/json" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success("File cadangan berhasil diunduh.");
    } catch (err) {
      toast.error((err as Error).message || "Gagal mencadangkan data.");
    } finally {
      setWorking(null);
    }
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || !familyId) return;
    if (
      !confirm(
        `Pulihkan data dari file "${file.name}"?\nData dari file ini akan digabungkan ke akun keluarga Anda.`,
      )
    ) {
      input.value = "";
      return;
    }
    setWorking("restore");
    try {
      const parsed = JSON.parse(await file.text());
      if (!["Ruma", "Rumahku"].includes(parsed.app) || !parsed.data)
        throw new Error("Format file cadangan tidak valid.");
      const { saved, failed } = await restoreBackup(familyId, parsed.data);
      await queryClient.invalidateQueries();
      if (failed) toast.error(`${saved} data dipulihkan, ${failed} data gagal disimpan.`);
      else toast.success("Pemulihan data berhasil diselesaikan.");
    } catch (err) {
      toast.error((err as Error).message || "Gagal membaca atau memulihkan data.");
    } finally {
      setWorking(null);
      input.value = "";
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Backup">
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleFile}
      />
      <div className="space-y-2">
        <MenuRow
          icon={<Download size={17} />}
          label={working === "backup" ? "Menyiapkan…" : "Cadangkan Data"}
          desc="Simpan salinan data keluarga ke file"
          disabled={working !== null}
          onClick={handleBackup}
        />
        <MenuRow
          icon={<Upload size={17} />}
          label={working === "restore" ? "Memulihkan…" : "Pulihkan Data"}
          desc="Gabungkan data dari file cadangan"
          disabled={working !== null}
          onClick={() => fileRef.current?.click()}
        />
      </div>
    </Sheet>
  );
}
