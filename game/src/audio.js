// audio.js — WebAudio blips for STARWARD SURVEY. No audio files: every sound
// is a short oscillator sweep. M toggles mute. The context starts on the
// first user gesture, as browsers require.

export function makeAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  return {
    blip(freq) { tone(freq || 660, 0.09, 'sine', 0.06); },
    jump() { tone(180, 0.5, 'sawtooth', 0.05, 720); },
    scan() { tone(420, 0.7, 'sine', 0.07, 1240); },
    land() { tone(320, 0.35, 'triangle', 0.08, 140); },
    collect() { tone(980, 0.12, 'sine', 0.07, 1560); },
    discovery() { tone(523, 0.16, 'triangle', 0.08); setTimeout(() => tone(784, 0.22, 'triangle', 0.08), 110); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
  };
}
