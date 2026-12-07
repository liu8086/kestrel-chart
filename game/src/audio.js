// Sound, synthesized in the browser: no audio files, nothing to download.
// A soft thruster hum, a scan tick, a discovery chime and a low warning.
// The context is made on the first user gesture, so a silent page stays silent.
export function createAudio() {
  let ctx = null;
  let hum = null;
  let humGain = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      hum = ctx.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 52;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      humGain = ctx.createGain();
      humGain.gain.value = 0;
      hum.connect(filter);
      filter.connect(humGain);
      humGain.connect(ctx.destination);
      hum.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gainValue, when = 0) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(gainValue, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    /** Call on any gesture so later sounds are allowed. */
    unlock() {
      ensure();
    },
    /** Thrust hum follows the engines: on while thrusting, off otherwise. */
    setThrust(on) {
      if (!ensure() || !humGain) return;
      humGain.gain.linearRampToValueAtTime(on ? 0.05 : 0, ctx.currentTime + 0.08);
    },
    scanTick() {
      tone(880, 0.06, 'sine', 0.04);
    },
    survey() {
      tone(523, 0.16, 'sine', 0.09);
      tone(784, 0.22, 'sine', 0.09, 0.1);
      tone(1047, 0.3, 'sine', 0.07, 0.2);
    },
    anomaly() {
      tone(659, 0.14, 'triangle', 0.08);
      tone(988, 0.3, 'triangle', 0.08, 0.09);
    },
    hit() {
      tone(110, 0.25, 'square', 0.08);
    },
    dock() {
      tone(392, 0.12, 'sine', 0.06);
      tone(523, 0.18, 'sine', 0.06, 0.08);
    },
    alarm() {
      tone(220, 0.3, 'sawtooth', 0.06);
      tone(220, 0.3, 'sawtooth', 0.06, 0.35);
    },
  };
}
