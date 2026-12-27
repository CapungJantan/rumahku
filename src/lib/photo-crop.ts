/** Posisi foto di dalam bingkai persegi berukuran `frame` piksel. */
export type Crop = { zoom: number; x: number; y: number };
export type Size = { width: number; height: number };

export const MAX_ZOOM = 4;

/** Skala tampil: pada zoom 1 sisi terpendek foto pas dengan bingkai. */
export const cropScale = (image: Size, frame: number, zoom: number) =>
  (frame / Math.min(image.width, image.height)) * zoom;

/** Menjaga zoom dalam batas dan bingkai selalu tertutup foto. */
export function clampCrop(crop: Crop, image: Size, frame: number): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom));
  const scale = cropScale(image, frame, zoom);
  const limit = (value: number, side: number) => Math.min(0, Math.max(frame - side * scale, value));
  return { zoom, x: limit(crop.x, image.width), y: limit(crop.y, image.height) };
}

export function centerCrop(image: Size, frame: number): Crop {
  const scale = cropScale(image, frame, 1);
  return { zoom: 1, x: (frame - image.width * scale) / 2, y: (frame - image.height * scale) / 2 };
}

/** Zoom dengan titik (px, py) pada bingkai tetap di tempatnya. */
export function zoomAt(
  crop: Crop,
  zoom: number,
  px: number,
  py: number,
  image: Size,
  frame: number,
): Crop {
  const next = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const ratio = next / crop.zoom;
  return clampCrop(
    { zoom: next, x: px - (px - crop.x) * ratio, y: py - (py - crop.y) * ratio },
    image,
    frame,
  );
}

/** Bagian foto asli (piksel) yang terlihat di dalam bingkai. */
export function sourceSquare(crop: Crop, image: Size, frame: number) {
  const scale = cropScale(image, frame, crop.zoom);
  return { x: -crop.x / scale, y: -crop.y / scale, size: frame / scale };
}
