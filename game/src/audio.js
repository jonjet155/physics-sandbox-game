// Small synthesized sounds, created on the first gesture so no codec files or
// network fetches are needed. Everything is short and quiet by default.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
    return ctx;
  }

  function tone(freq, duration, type = 'sine', volume = 1, slideTo = null, delay = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noise(duration, volume = 0.6, delay = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const t0 = ac.currentTime + delay;
    const frames = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, frames, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const gain = ac.createGain();
    gain.gain.value = volume;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1600;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  function play(name) {
    switch (name) {
      case 'tick':
        tone(520, 0.05, 'square', 0.35);
        break;
      case 'click':
        tone(320, 0.05, 'triangle', 0.4);
        break;
      case 'place':
        tone(180, 0.12, 'triangle', 0.7, 120);
        noise(0.08, 0.25);
        break;
      case 'snap':
        tone(880, 0.07, 'square', 0.3);
        noise(0.16, 0.55);
        tone(220, 0.16, 'square', 0.22, 80);
        break;
      case 'motor':
        tone(110, 0.2, 'sawtooth', 0.35, 160);
        break;
      case 'deny':
        tone(200, 0.14, 'square', 0.3, 140);
        break;
      case 'run':
        tone(300, 0.1, 'triangle', 0.4, 620);
        break;
      case 'pause':
        tone(520, 0.1, 'triangle', 0.35, 260);
        break;
      case 'reset':
        tone(340, 0.16, 'sine', 0.4, 520);
        break;
      case 'start':
        tone(300, 0.1, 'triangle', 0.4, 450);
        tone(600, 0.12, 'triangle', 0.3, null, 0.09);
        break;
      case 'launch':
        tone(140, 0.3, 'sawtooth', 0.3, 380);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.5, null, i * 0.11));
        break;
      default:
        tone(440, 0.05, 'sine', 0.2);
        break;
    }
  }

  return {
    play,
    resume() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    get muted() {
      return muted;
    },
    setMuted(value) {
      muted = Boolean(value);
    },
  };
}
