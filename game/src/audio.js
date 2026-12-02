// WebAudio synth: engine hum, skid, countdown beeps, nitro whoosh,
// finish fanfare. No audio files, no network — everything is an
// oscillator/noise node built at runtime. Starts on first user gesture.

export function createAudio() {
  return {
    ctx: null,
    master: null,
    engineOsc: null,
    engineGain: null,
    noiseBuf: null,
    muted: false,
    enabled: false,
  };
}

export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return true;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.32;
    audio.master.connect(audio.ctx.destination);
    // engine: two detuned saws through a lowpass
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 60;
    const engineOsc2 = audio.ctx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.value = 90;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    audio.engineOsc.connect(filter);
    engineOsc2.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOsc.start();
    engineOsc2.start();
    audio.engineOsc2 = engineOsc2;
    // shared noise buffer for skid / whoosh
    const len = audio.ctx.sampleRate * 1;
    audio.noiseBuf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = audio.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    audio.enabled = true;
    return true;
  } catch {
    return false;
  }
}

export function setEngine(audio, speedRatio, drifting, nitro) {
  if (!audio.enabled || !audio.ctx) return;
  const t = audio.ctx.currentTime;
  const freq = 55 + speedRatio * 190 + (nitro ? 60 : 0);
  audio.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
  audio.engineOsc2.frequency.setTargetAtTime(freq * 1.5 + 3, t, 0.06);
  audio.engineGain.gain.setTargetAtTime(drifting ? 0.06 : 0.028 + speedRatio * 0.05, t, 0.08);
}

export function beep(audio, freq, dur = 0.14, type = 'square', vol = 0.2) {
  if (!audio.enabled || !audio.ctx) return;
  const o = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, audio.ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
  o.connect(g);
  g.connect(audio.master);
  o.start();
  o.stop(audio.ctx.currentTime + dur);
}

export function countdownBeep(audio, step) {
  // step 3,2,1 = 440Hz; GO = 880Hz
  beep(audio, step === 0 ? 880 : 440, step === 0 ? 0.4 : 0.14, 'square', 0.22);
}

export function skid(audio, on) {
  if (!audio.enabled || !audio.ctx) return;
  if (on && !audio.skidSrc) {
    const src = audio.ctx.createBufferSource();
    src.buffer = audio.noiseBuf;
    src.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const g = audio.ctx.createGain();
    g.gain.value = 0.1;
    src.connect(filter);
    filter.connect(g);
    g.connect(audio.master);
    src.start();
    audio.skidSrc = src;
    audio.skidGain = g;
  } else if (!on && audio.skidSrc) {
    try {
      audio.skidSrc.stop();
    } catch {
      // already stopped
    }
    audio.skidSrc = null;
  }
}

export function nitroWhoosh(audio) {
  if (!audio.enabled || !audio.ctx) return;
  const src = audio.ctx.createBufferSource();
  src.buffer = audio.noiseBuf;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(400, audio.ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(4000, audio.ctx.currentTime + 0.5);
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(0.25, audio.ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + 0.7);
  src.connect(filter);
  filter.connect(g);
  g.connect(audio.master);
  src.start();
  src.stop(audio.ctx.currentTime + 0.7);
}

export function fanfare(audio) {
  if (!audio.enabled || !audio.ctx) return;
  const notes = [523, 659, 784, 1047];
  notes.forEach((f, i) => {
    setTimeout(() => beep(audio, f, 0.32, 'triangle', 0.25), i * 140);
  });
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.32;
  return audio.muted;
}
