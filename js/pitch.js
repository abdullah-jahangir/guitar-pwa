// YIN monophonic pitch detector (de Cheveigné & Kawahara, 2002).
// Returns { freq, clarity, rms }; freq is null when no clear pitch is found.
export function detectPitch(buf, sampleRate, { minFreq = 60, maxFreq = 1400, threshold = 0.15 } = {}) {
  const n = buf.length;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += buf[i] * buf[i];
  const rms = Math.sqrt(sum / n);

  const maxLag = Math.min(Math.floor(sampleRate / minFreq), n >> 1);
  const minLag = Math.max(2, Math.floor(sampleRate / maxFreq));
  const w = n - maxLag;

  // Difference function + cumulative mean normalisation
  const cmnd = new Float32Array(maxLag + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    let d = 0;
    for (let i = 0; i < w; i++) {
      const x = buf[i] - buf[i + tau];
      d += x * x;
    }
    running += d;
    cmnd[tau] = running > 0 ? (d * tau) / running : 1;
  }

  let tau = -1;
  for (let t = minLag; t <= maxLag; t++) {
    if (cmnd[t] < threshold) {
      while (t + 1 <= maxLag && cmnd[t + 1] < cmnd[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) {
    let best = minLag;
    for (let t = minLag; t <= maxLag; t++) if (cmnd[t] < cmnd[best]) best = t;
    if (cmnd[best] > 0.35) return { freq: null, clarity: 1 - cmnd[best], rms };
    tau = best;
  }

  // Parabolic interpolation for sub-sample accuracy
  let period = tau;
  if (tau > 1 && tau < maxLag) {
    const a = cmnd[tau - 1], b = cmnd[tau], c = cmnd[tau + 1];
    const den = a + c - 2 * b;
    if (den !== 0) period = tau + (a - c) / (2 * den);
  }
  return { freq: sampleRate / period, clarity: 1 - cmnd[tau], rms };
}
