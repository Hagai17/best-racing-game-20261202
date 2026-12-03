// Synthesised sound, no audio files: a WebAudio engine hum whose pitch
// follows speed, plus countdown beeps, a lap chime and a boost whoosh.
export function createAudio() {
  let ctx = null;
  let osc = null;
  let osc2 = null;
  let gain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      gain = ctx.createGain();
      gain.gain.value = 0.0;
      gain.connect(ctx.destination);
      osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc2 = ctx.createOscillator();
      osc2.type = 'square';
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      osc.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      osc.start();
      osc2.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function blip(freq, dur, type, vol) {
    if (!ctx || muted) return;
    try {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    } catch {
      // Sound is garnish; a blocked context never breaks the race.
    }
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    engine(speedFrac, boosting) {
      if (!ctx || muted || !started) return;
      const f = 55 + speedFrac * 165 + (boosting ? 40 : 0);
      osc.frequency.setTargetAtTime(f, ctx.currentTime, 0.06);
      osc2.frequency.setTargetAtTime(f * 0.5 + 3, ctx.currentTime, 0.06);
      gain.gain.setTargetAtTime(0.05 + speedFrac * 0.05, ctx.currentTime, 0.1);
    },
    engineOff() {
      if (gain) gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    },
    count(final) {
      this.unlock();
      blip(final ? 880 : 440, final ? 0.5 : 0.18, 'sine', 0.22);
    },
    lap() {
      blip(660, 0.12, 'triangle', 0.2);
      setTimeout(() => blip(990, 0.25, 'triangle', 0.2), 110);
    },
    boost() {
      if (!ctx || muted) return;
      try {
        const src = ctx.createBufferSource();
        const buf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1200;
        const g = ctx.createGain();
        g.gain.value = 0.12;
        src.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);
        src.start();
      } catch {
        // ignore
      }
    },
    toggleMute() {
      muted = !muted;
      if (gain) gain.gain.value = 0;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
