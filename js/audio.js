// Microphone access. Audio is analysed in memory only. Nothing is recorded, stored or sent.
let ctx = null, stream = null, source = null, analyser = null, sink = null, buf = null;
const listeners = new Set();

export const isOn = () => !!stream;
export const sampleRate = () => (ctx ? ctx.sampleRate : 48000);
export function onChange(fn) { listeners.add(fn); fn(isOn()); }
const emit = () => listeners.forEach((fn) => fn(isOn()));

export async function startMic() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('This browser can’t use the microphone. Open the app over HTTPS in Safari.');
  }
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  const resumed = ctx.resume(); // call within the tap gesture (iOS requirement)
  if (stream) { await resumed; return; }

  const s = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    video: false,
  });
  stream = s;
  await ctx.resume();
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
  emit();
}

export function stopMic() {
  if (!stream) return;
  stream.getTracks().forEach((t) => t.stop());
  source.disconnect(); analyser.disconnect(); sink.disconnect();
  stream = source = analyser = sink = null;
  if (ctx) ctx.suspend();
  emit();
}

// Most recent n samples (n ≤ 16384). Returns a view into a shared buffer; copy if you keep it.
export function samples(n = 16384) {
  if (!analyser) return null;
  analyser.getFloatTimeDomainData(buf);
  return n >= buf.length ? buf : buf.subarray(buf.length - n);
}

export function micError(e) {
  if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) {
    return 'Microphone access is blocked. Allow it when prompted, or check Settings › Safari › Microphone.';
  }
  if (e && e.name === 'NotFoundError') return 'No microphone found.';
  return (e && e.message) || 'Couldn’t start the microphone.';
}
