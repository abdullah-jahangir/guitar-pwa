// Microphone access. Audio is analysed in memory only. Nothing is recorded, stored or sent.
const AC = window.AudioContext || window.webkitAudioContext;
let ctx = null, stream = null, source = null, analyser = null, sink = null, buf = null;
const listeners = new Set();

export const isOn = () => !!stream;                                     // mic captured
export const isListening = () => !!stream && !!ctx && ctx.state === 'running'; // audio actually flowing
export const sampleRate = () => (ctx ? ctx.sampleRate : 48000);
export function onChange(fn) { listeners.add(fn); fn(isOn()); }
const emit = () => listeners.forEach((fn) => fn(isOn()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeContext(rate) {
  let c;
  try { c = rate ? new AC({ sampleRate: rate }) : new AC(); } catch { c = new AC(); }
  c.onstatechange = emit; // e.g. iOS 'interrupted' by a call, or resumed
  return c;
}

async function ensureRunning() {
  if (ctx.state === 'running') return;
  try { await Promise.race([ctx.resume(), sleep(1500)]); } catch { /* stays suspended; UI offers a retry tap */ }
}

export async function startMic() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('This browser can’t use the microphone. Open the app over HTTPS in Safari.');
  }
  // Unlock audio while we're still inside the tap (iOS requirement).
  if (!ctx) ctx = makeContext();
  ctx.resume().catch(() => {});
  if (stream) { await ensureRunning(); emit(); return; }

  stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    video: false,
  });

  // WebKit: if the audio context's rate differs from the mic's, the mic source can be silent.
  // Rebuild the context at the mic's rate (or let iOS pick it now that the mic is active).
  const track = stream.getAudioTracks()[0];
  const micRate = track && track.getSettings ? track.getSettings().sampleRate : undefined;
  if (!micRate || ctx.sampleRate !== micRate) {
    try { await ctx.close(); } catch { /* ignore */ }
    ctx = makeContext(micRate);
  }

  source = ctx.createMediaStreamSource(stream);
  analyser = ctx.createAnalyser();
  analyser.fftSize = 16384;
  analyser.smoothingTimeConstant = 0;
  sink = ctx.createGain();
  sink.gain.value = 0; // keeps Safari pulling audio through the graph; outputs silence
  source.connect(analyser);
  analyser.connect(sink);
  sink.connect(ctx.destination);
  buf = new Float32Array(analyser.fftSize);
  stream.getTracks().forEach((t) => t.addEventListener('ended', stopMic));
  await ensureRunning();
  emit();
}

export function stopMic() {
  if (!stream) return;
  stream.getTracks().forEach((t) => t.stop());
  source.disconnect(); analyser.disconnect(); sink.disconnect();
  stream = source = analyser = sink = null;
  if (ctx) ctx.suspend().catch(() => {});
  emit();
}

// Most recent n samples (n ≤ 16384). Returns a view into a shared buffer; copy if you keep it.
export function samples(n = 16384) {
  if (!analyser) return null;
  analyser.getFloatTimeDomainData(buf);
  return n >= buf.length ? buf : buf.subarray(buf.length - n);
}

// For the on-screen diagnostics panel.
export function info() {
  const track = stream && stream.getAudioTracks()[0];
  const s = track && track.getSettings ? track.getSettings() : {};
  return {
    context: ctx ? ctx.state : 'none',
    contextRate: ctx ? ctx.sampleRate : null,
    micRate: s.sampleRate || null,
    track: track ? `${track.readyState}${track.muted ? ', muted' : ''}${track.enabled ? '' : ', disabled'}` : 'none',
  };
}

export function micError(e) {
  if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) {
    return 'Microphone access is blocked. Allow it when prompted, or check Settings › Safari › Microphone.';
  }
  if (e && e.name === 'NotFoundError') return 'No microphone found.';
  return (e && e.message) || 'Couldn’t start the microphone.';
}

// Reference tone for tuning by ear. Rich in harmonics so low notes are audible on a phone speaker.
let wave = null;
export function playTone(freq, seconds = 2.5) {
  if (!ctx) ctx = makeContext();
  ctx.resume().catch(() => {});
  if (!wave || wave.ctx !== ctx) {
    const n = 8, real = new Float32Array(n + 1), imag = new Float32Array(n + 1);
    for (let h = 1; h <= n; h++) imag[h] = 1 / h;
    wave = { ctx, w: ctx.createPeriodicWave(real, imag) };
  }
  const t = ctx.currentTime + 0.02;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  const o = ctx.createOscillator();
  o.setPeriodicWave(wave.w);
  o.frequency.value = freq;
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + seconds + 0.05);
}
