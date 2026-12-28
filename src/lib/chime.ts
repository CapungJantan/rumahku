/** Denting gamelan singkat, dibuat lewat Web Audio, tanpa file suara. */
let ctx: AudioContext | undefined;

/** Panggil dari sentuhan pengguna: browser HP hanya mengizinkan suara setelah disentuh. */
export function primeChime() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
  } catch { /* tanpa suara */ }
}

// Bagian bunyi logam ala gamelan: [kelipatan nada, kekuatan, panjang gema]
const PARTIALS = [[1, 1, 1], [1.008, 0.8, 1], [2.76, 0.35, 0.35], [5.4, 0.15, 0.15]] as const;
// Dua ketukan: [jeda, frekuensi, kekuatan, gema]
const STRIKES = [[0, 587.33, 0.7, 0.25], [0.11, 880, 1, 0.5]] as const;
const VOLUME = 0.18;

export function playChime(delaySeconds = 0) {
  if (!ctx) return;
  for (const [offset, frequency, strength, decay] of STRIKES) {
    const start = ctx.currentTime + delaySeconds + offset;
    for (const [multiple, level, length] of PARTIALS) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = frequency * multiple;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(VOLUME * strength * level, start + 0.004);
      gain.gain.setTargetAtTime(0, start + 0.004, decay * length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.3);
    }
  }
}
