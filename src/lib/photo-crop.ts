/** Posisi foto di dalam bingkai; `frame` angka berarti persegi. */
export type Crop = { zoom: number; x: number; y: number };
export type Size = { width: number; height: number };

export type Frame = number | Size;

export const frameSize = (frame: Frame): Size =>
  typeof frame === "number" ? { width: frame, height: frame } : frame;

export const MAX_ZOOM = 4;

/** Skala tampil: pada zoom 1 foto pas menutupi bingkai. */
export function cropScale(image: Size, frame: Frame, zoom: number) {
  const box = frameSize(frame);
  return Math.max(box.width / image.width, box.height / image.height) * zoom;
}

/** Menjaga zoom dalam batas dan bingkai selalu tertutup foto. */
export function clampCrop(crop: Crop, image: Size, frame: Frame): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom));
  const scale = cropScale(image, frame, zoom);
  const box = frameSize(frame);
  const limit = (value: number, room: number) => Math.min(0, Math.max(room, value));
  return {
    zoom,
    x: limit(crop.x, box.width - image.width * scale),
    y: limit(crop.y, box.height - image.height * scale),
  };
}

export function centerCrop(image: Size, frame: Frame): Crop {
  const scale = cropScale(image, frame, 1);
  const box = frameSize(frame);
  return {
    zoom: 1,
    x: (box.width - image.width * scale) / 2,
    y: (box.height - image.height * scale) / 2,
  };
}

/** Zoom dengan titik (px, py) pada bingkai tetap di tempatnya. */
export function zoomAt(
  crop: Crop,
  zoom: number,
  px: number,
  py: number,
  image: Size,
  frame: Frame,
): Crop {
  const next = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const ratio = next / crop.zoom;
  return clampCrop(
    { zoom: next, x: px - (px - crop.x) * ratio, y: py - (py - crop.y) * ratio },
    image,
    frame,
  );
}

/** Bagian foto asli (piksel) yang terlihat di dalam bingkai persegi. */
export function sourceSquare(crop: Crop, image: Size, frame: Frame) {
  const scale = cropScale(image, frame, crop.zoom);
  return { x: -crop.x / scale, y: -crop.y / scale, size: frameSize(frame).width / scale };
}

/** Sama seperti di atas, untuk bingkai dengan lebar dan tinggi berbeda. */
export function sourceRect(crop: Crop, image: Size, frame: Size) {
  const scale = cropScale(image, frame, crop.zoom);
  return {
    x: -crop.x / scale,
    y: -crop.y / scale,
    width: frame.width / scale,
    height: frame.height / scale,
  };
}
