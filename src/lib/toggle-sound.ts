/**
 * UI sounds, ported from the 0xShon project's `lib/sounds.ts`: CLICK / CLICK_OFF for switches,
 * TICK / TICK_OFF for hovering a control.
 * Each sound is a short burst of band-passed noise plus a quickly falling tone, synthesised
 * with the Web Audio API, so no audio files are needed. Call from a user gesture (a click);
 * browsers block sound otherwise.
 */

type Blip = {
  noiseGain: number;
  noiseFreq: number;
  noiseQ: number;
  noiseDur: number;
  toneFreq: number;
  toneEnd: number;
  toneGain: number;
  toneDur: number;
  toneType: OscillatorType;
};

/** Switching "on" (to dark mode, to Create account). */
const CLICK: Blip = {
  noiseGain: 0.3,
  noiseFreq: 1500,
  noiseQ: 0.55,
  noiseDur: 0.04,
  toneFreq: 540,
  toneEnd: 210,
  toneGain: 0.11,
  toneDur: 0.055,
  toneType: "triangle",
};

/** Switching "off" (to light mode, back to Sign in): lower and softer. */
const CLICK_OFF: Blip = {
  noiseGain: 0.18,
  noiseFreq: 720,
  noiseQ: 0.7,
  noiseDur: 0.034,
  toneFreq: 260,
  toneEnd: 120,
  toneGain: 0.08,
  toneDur: 0.05,
  toneType: "triangle",
};

/** Pointer enters a control. */
const TICK: Blip = {
  noiseGain: 0.34,
  noiseFreq: 3600,
  noiseQ: 1.1,
  noiseDur: 0.028,
  toneFreq: 2100,
  toneEnd: 1400,
  toneGain: 0.045,
  toneDur: 0.032,
  toneType: "sine",
};

/** Pointer leaves a control: lower and softer. */
const TICK_OFF: Blip = {
  noiseGain: 0.16,
  noiseFreq: 1900,
  noiseQ: 0.8,
  noiseDur: 0.024,
  toneFreq: 980,
  toneEnd: 620,
  toneGain: 0.03,
  toneDur: 0.028,
  toneType: "sine",
};

let context: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

function getContext() {
  if (typeof window === "undefined") return null;
  if (context) return context;

  const AudioContextClass =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;

  context = new AudioContextClass();
  master = context.createGain();
  master.gain.value = 0.9;
  master.connect(context.destination);
  return context;
}

function getNoise(audio: AudioContext) {
  if (noise && noise.sampleRate === audio.sampleRate) return noise;
  const length = Math.floor(audio.sampleRate * 0.08);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  noise = buffer;
  return buffer;
}

function playBlip(blip: Blip) {
  try {
    const audio = getContext();
    if (!audio || !master) return;
    const out = master;

    const start = () => {
      const t = audio.currentTime;

      const source = audio.createBufferSource();
      source.buffer = getNoise(audio);
      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = blip.noiseFreq;
      filter.Q.value = blip.noiseQ;
      const noiseGain = audio.createGain();
      noiseGain.gain.setValueAtTime(blip.noiseGain, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + blip.noiseDur);
      source.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(out);
      source.start(t);
      source.stop(t + blip.noiseDur + 0.02);

      const osc = audio.createOscillator();
      osc.type = blip.toneType;
      osc.frequency.setValueAtTime(blip.toneFreq, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, blip.toneEnd), t + blip.toneDur);
      const toneGain = audio.createGain();
      toneGain.gain.setValueAtTime(blip.toneGain, t);
      toneGain.gain.exponentialRampToValueAtTime(0.0001, t + blip.toneDur);
      osc.connect(toneGain);
      toneGain.connect(out);
      osc.start(t);
      osc.stop(t + blip.toneDur + 0.02);
    };

    if (audio.state === "running") {
      start();
      return;
    }
    void audio.resume().then(() => {
      if (audio.state === "running") start();
    });
  } catch {
    // Sound is a nicety; never let it break the UI.
  }
}

/** `up` plays the "on" click, otherwise the lower "off" click. */
export function playToggleSound(up = true) {
  playBlip(up ? CLICK : CLICK_OFF);
}

/** Only on devices with a real hover (mouse/trackpad), so taps on phones stay silent. */
function canHover() {
  return typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;
}

export function playHoverSound() {
  if (canHover()) playBlip(TICK);
}

export function playHoverOffSound() {
  if (canHover()) playBlip(TICK_OFF);
}
