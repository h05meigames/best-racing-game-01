// DUSTLINE RUSH — sound, synthesized live with WebAudio: an engine hum
// whose pitch follows speed, a skid rasp when the car drifts, and short
// blips for the countdown, laps and the finish. No audio files anywhere.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let skid = null;
  let skidGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 60;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      engine.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
      skid = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      skid.buffer = buffer;
      skid.loop = true;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      skid.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      skid.start();
    } catch {
      ctx = null;
    }
  }

  function blip(freq, seconds, volume) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    /** Call from any user gesture; browsers need one before audio runs. */
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    update(speed, topSpeed, drifting, racing) {
      if (!ctx || muted) return;
      const ratio = Math.max(0, Math.min(1, Math.abs(speed) / topSpeed));
      engine.frequency.setTargetAtTime(55 + ratio * 165, ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(racing ? 0.045 + ratio * 0.05 : 0, ctx.currentTime, 0.1);
      skidGain.gain.setTargetAtTime(drifting ? 0.06 : 0, ctx.currentTime, 0.08);
    },
    countBeep(final) { blip(final ? 880 : 440, final ? 0.5 : 0.18, 0.12); },
    lapBeep() { blip(660, 0.12, 0.1); blip(990, 0.2, 0.1); },
    finishFanfare() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.35, 0.12), i * 130)); },
    toggleMute() {
      muted = !muted;
      if (ctx) {
        engineGain.gain.value = 0;
        skidGain.gain.value = 0;
      }
      return muted;
    },
    isMuted() { return muted; },
  };
}
