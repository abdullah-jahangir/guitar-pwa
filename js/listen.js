import * as audio from './audio.js';
import { detectPitch } from './pitch.js';
import { freqToMidi, median } from './notes.js';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function rms(a) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * a[i];
  return Math.sqrt(s / a.length);
}

// Resolves true on a sudden rise in level (a pluck or strum), false on timeout or cancel.
export async function waitForOnset(token, { timeout = 10000, minLevel = 0.0015 } = {}) {
  const hist = [];
  const start = performance.now();
  while (!token.cancelled) {
    const buf = audio.samples(1024);
    if (!buf) return false;
    const r = rms(buf);
    const recentMin = hist.length ? Math.min(...hist) : Infinity;
    hist.push(r);
    if (hist.length > 8) hist.shift();
    if (hist.length >= 8 && r > minLevel && r > recentMin * 3) return true;
    if (performance.now() - start > timeout) return false;
    await sleep(15);
  }
  return false;
}

// Collect a stable monophonic pitch over ~half a second. Returns fractional MIDI or null.
export async function readPitch(token, a4 = 440) {
  const sr = audio.sampleRate();
  const readings = [];
  for (let k = 0; k < 12 && !token.cancelled; k++) {
    const buf = audio.samples(4096);
    if (!buf) break;
    const r = detectPitch(buf, sr);
    if (r.freq && r.clarity > 0.75 && r.rms > 0.0005) readings.push(freqToMidi(r.freq, a4));
    await sleep(35);
  }
  return readings.length >= 4 ? median(readings) : null;
}
