// DUSTLINE RUSH — synthesized WebAudio: engine hum, skid hiss and beeps.
// Everything is built from oscillators and noise, so there are no audio
// assets to ship. All entry points are no-ops until `unlock()` runs from a
// real user gesture, which keeps headless runs silent and error-free.

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let skidSrc = null;
let skidGain = null;
let muted = false;

function ensure() {
  if (ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function unlock() {
  if (!ensure()) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (!engineOsc) {
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engineOsc.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
  }
  if (!skidSrc) {
    const len = ctx.sampleRate * 1;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    skidSrc = ctx.createBufferSource();
    skidSrc.buffer = buf;
    skidSrc.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.8;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSrc.connect(filter);
    filter.connect(skidGain);
    skidGain.connect(master);
    skidSrc.start();
  }
}

export function setMuted(m) {
  muted = !!m;
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.05);
}

export function isMuted() {
  return muted;
}

// Called every frame while racing: engine pitch follows speed, skid gain
// follows drifting / off-track sliding.
export function updateEngine(speed, topSpeed, drifting, offTrack) {
  if (!ctx || !engineOsc) return;
  const norm = Math.min(1, Math.abs(speed) / topSpeed);
  const freq = 52 + norm * 165 + (drifting ? 18 : 0);
  engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.06);
  engineGain.gain.setTargetAtTime(0.05 + norm * 0.075, ctx.currentTime, 0.08);
  if (skidGain) {
    const skid = drifting || (offTrack && Math.abs(speed) > 120) ? 0.12 : 0;
    skidGain.gain.setTargetAtTime(skid, ctx.currentTime, 0.05);
  }
}

export function beep(freq, seconds, when = 0) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

export function countdownBeeps() {
  beep(440, 0.12, 0);
  beep(440, 0.12, 0.33);
  beep(440, 0.12, 0.66);
  beep(880, 0.3, 1.0);
}

export function fanfare() {
  beep(523, 0.14, 0);
  beep(659, 0.14, 0.14);
  beep(784, 0.28, 0.28);
}

export function stopEngine() {
  if (!ctx || !engineOsc) return;
  engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  if (skidGain) skidGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
}
