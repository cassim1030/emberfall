// Synthesised sounds, WebAudio only — no audio files, no network.
// Every effect is a short oscillator/noise burst; silence if audio is unavailable.
export function createSound() {
  let ctx = null;
  function audio() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }
  function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
    const ac = audio();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), ac.currentTime + dur);
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(g).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }
  function noise(dur, gain = 0.1, low = 800) {
    const ac = audio();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const len = Math.floor(ac.sampleRate * dur);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = low;
      const g = ac.createGain();
      g.gain.value = gain;
      src.connect(filter).connect(g).connect(ac.destination);
      src.start();
    } catch {
      // See above.
    }
  }
  return {
    chop() { noise(0.09, 0.16, 1200); tone(180, 0.08, 'triangle', 0.08, -60); },
    pickup() { tone(660, 0.09, 'sine', 0.1); tone(880, 0.12, 'sine', 0.08); },
    build() { noise(0.14, 0.14, 900); tone(240, 0.12, 'triangle', 0.1, 80); },
    hurt() { tone(140, 0.22, 'sawtooth', 0.14, -70); },
    eat() { tone(520, 0.08, 'sine', 0.1); tone(700, 0.1, 'sine', 0.08); },
    wolfDie() { tone(320, 0.3, 'sawtooth', 0.1, -220); },
    howl() { tone(420, 0.9, 'sine', 0.05, 260); },
    dawn() { tone(392, 0.16, 'sine', 0.09); tone(523, 0.2, 'sine', 0.09); tone(659, 0.3, 'sine', 0.08); },
    denied() { tone(160, 0.12, 'square', 0.06); },
  };
}
