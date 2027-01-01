import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { toast } from "sonner";
import { Btn, Sheet } from "@/components/app/ui";
import {
  MAX_ZOOM,
  centerCrop,
  clampCrop,
  cropScale,
  sourceRect,
  zoomAt,
  type Crop,
  type Size,
} from "@/lib/photo-crop";

// Ukuran bingkai di layar dan lebar maksimum hasil simpan.
const SHAPES = {
  circle: { frame: { width: 256, height: 256 }, output: 640, title: "Atur Foto" },
  banner: { frame: { width: 272, height: 153 }, output: 1280, title: "Atur Latar" },
};

/** Layar atur foto: geser, cubit atau penggeser untuk zoom, lalu simpan isi bingkai. */
export function PhotoCropper({
  file,
  busy,
  onCancel,
  onSave,
  shape = "circle",
}: {
  file: File | null;
  busy: boolean;
  onCancel: () => void;
  onSave: (photo: File) => void;
  shape?: keyof typeof SHAPES;
}) {
  const { frame, output, title } = SHAPES[shape];
  // Latar: bingkai selebar kartu (hampir selebar layar) dengan rasio 4:3 seperti di halaman.
  const FRAME = useMemo(() => {
    if (shape !== "banner" || typeof window === "undefined") return frame;
    const width = Math.min(420, window.innerWidth - 32);
    return { width, height: Math.round((width * 9) / 16) };
  }, [shape, frame, file]);
  const [url, setUrl] = useState<string | null>(null);
  const [image, setImage] = useState<Size | null>(null);
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 });
  const img = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    setImage(null);
    pointers.current.clear();
    if (!file) return undefined;
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  function handleDown(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  function handleMove(e: PointerEvent<HTMLDivElement>) {
    const before = pointers.current.get(e.pointerId);
    if (!before || !image || busy) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, now);
    if (!other) {
      setCrop((c) =>
        clampCrop({ ...c, x: c.x + now.x - before.x, y: c.y + now.y - before.y }, image, FRAME),
      );
      return;
    }
    // Dua jari: jarak menentukan zoom, titik tengahnya menjadi pusat.
    const old = Math.hypot(before.x - other.x, before.y - other.y);
    const ratio = old ? Math.hypot(now.x - other.x, now.y - other.y) / old : 1;
    const box = e.currentTarget.getBoundingClientRect();
    const midX = (now.x + other.x) / 2 - box.left;
    const midY = (now.y + other.y) / 2 - box.top;
    setCrop((c) => zoomAt(c, c.zoom * ratio, midX, midY, image, FRAME));
  }

  const handleUp = (e: PointerEvent<HTMLDivElement>) => pointers.current.delete(e.pointerId);

  function save() {
    if (!image || !img.current) return;
    const area = sourceRect(crop, image, FRAME);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.min(output, Math.round(area.width)));
    canvas.height = Math.max(1, Math.round((canvas.width * FRAME.height) / FRAME.width));
    const context = canvas.getContext("2d")!;
    // Latar putih agar bagian transparan tidak menjadi hitam pada JPEG.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      img.current,
      area.x,
      area.y,
      area.width,
      area.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    canvas.toBlob(
      (blob) => {
        if (blob) onSave(new File([blob], "foto.jpg", { type: "image/jpeg" }));
        else toast.error("Foto belum bisa diproses. Coba foto lain.");
      },
      "image/jpeg",
      0.85,
    );
  }

  const scale = image ? cropScale(image, FRAME, crop.zoom) : 0;

  return (
    <Sheet open={!!file} onClose={busy ? () => {} : onCancel} title={title}>
      <div className="flex flex-col items-center gap-4">
        <div
          className={`relative shrink-0 cursor-grab touch-none select-none overflow-hidden bg-sand active:cursor-grabbing ${shape === "circle" ? "rounded-2xl" : "-mx-4"}`}
          style={FRAME}
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
        >
          {url && (
            <img
              ref={img}
              src={url}
              alt="Pratinjau foto"
              draggable={false}
              onLoad={(e) => {
                const size = {
                  width: e.currentTarget.naturalWidth,
                  height: e.currentTarget.naturalHeight,
                };
                setImage(size);
                setCrop(centerCrop(size, FRAME));
              }}
              onError={() => {
                toast.error("Format foto ini tidak bisa dibuka. Pilih JPG atau PNG.");
                onCancel();
              }}
              className="pointer-events-none absolute left-0 top-0 max-w-none origin-top-left"
              style={
                image
                  ? {
                      width: image.width * scale,
                      height: image.height * scale,
                      transform: `translate(${crop.x}px, ${crop.y}px)`,
                    }
                  : { opacity: 0 }
              }
            />
          )}
          {shape === "circle" ? (
            // Bagian di luar lingkaran digelapkan
            <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-white shadow-[0_0_0_999px_rgba(0,0,0,0.45)]" />
          ) : (
            // Pratinjau gradasi memudar seperti di halaman
            <span className="pointer-events-none absolute inset-0 border-2 border-white bg-gradient-to-b from-transparent from-40% to-bg" />
          )}
        </div>
        <label className="flex w-full items-center gap-2 text-[12px] text-muted">
          Zoom
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={crop.zoom}
            disabled={!image || busy}
            onChange={(e) => {
              const zoom = Number(e.target.value);
              if (image)
                setCrop((c) => zoomAt(c, zoom, FRAME.width / 2, FRAME.height / 2, image, FRAME));
            }}
            className="h-10 flex-1 accent-terra"
          />
        </label>
        <div className="grid w-full grid-cols-2 gap-2">
          <Btn variant="secondary" disabled={busy} onClick={onCancel}>
            Batal
          </Btn>
          <Btn disabled={!image || busy} onClick={save}>
            {busy ? "Menyimpan…" : "Simpan"}
          </Btn>
        </div>
      </div>
    </Sheet>
  );
}
