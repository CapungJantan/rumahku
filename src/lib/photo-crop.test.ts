import { describe, expect, it } from "vitest";
import { MAX_ZOOM, centerCrop, clampCrop, sourceSquare, zoomAt } from "./photo-crop";

const image = { width: 1000, height: 500 };
const frame = 250;

describe("photo crop", () => {
  it("mulai dari bagian tengah", () => {
    expect(sourceSquare(centerCrop(image, frame), image, frame)).toEqual({
      x: 250,
      y: -0,
      size: 500,
    });
  });

  it("tidak bisa digeser sampai bingkai kosong", () => {
    expect(clampCrop({ zoom: 1, x: 999, y: 999 }, image, frame)).toEqual({ zoom: 1, x: 0, y: 0 });
    expect(clampCrop({ zoom: 1, x: -999, y: -999 }, image, frame)).toEqual({
      zoom: 1,
      x: -250,
      y: 0,
    });
  });

  it("zoom dibatasi dan titik tengah tetap", () => {
    const zoomed = zoomAt(centerCrop(image, frame), 99, 125, 125, image, frame);
    const area = sourceSquare(zoomed, image, frame);
    expect(zoomed.zoom).toBe(MAX_ZOOM);
    expect(area.x + area.size / 2).toBeCloseTo(500);
    expect(area.y + area.size / 2).toBeCloseTo(250);
  });
});
