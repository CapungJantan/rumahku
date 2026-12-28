/** Denting singkat dibuat lewat Web Audio, tanpa file suara. */
let ctx: AudioContext | undefined;

/** Panggil dari sentuhan pengguna: browser HP hanya mengizinkan suara setelah disentuh. */
export function primeChime() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
  } catch { /* tanpa suara */ }
}

export function playChime(delaySeconds = 0) {
  if (!ctx) return;
  const start = ctx.currentTime + delaySeconds;
  for (const [frequency, volume] of [[1046.5, 0.18], [2093, 0.05]] as const) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.46);
  }
}
