let context: AudioContext | null = null;

/**
 * A short, soft "tick" for switches, synthesised with the Web Audio API so no audio file
 * is needed. Call it from a user gesture (a click); browsers block sound otherwise.
 * `up` plays a slightly higher tick, so on/off or light/dark feel different.
 */
export function playToggleSound(up = true) {
  if (typeof window === "undefined") return;
  try {
    const AudioContextClass =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    context ??= new AudioContextClass();
    if (context.state === "suspended") void context.resume();

    const now = context.currentTime;
    const gain = context.createGain();
    gain.connect(context.destination);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

    const tone = context.createOscillator();
    tone.type = "sine";
    tone.frequency.setValueAtTime(up ? 1500 : 1100, now);
    tone.frequency.exponentialRampToValueAtTime(up ? 900 : 650, now + 0.06);
    tone.connect(gain);
    tone.start(now);
    tone.stop(now + 0.08);
  } catch {
    // Sound is a nicety; never let it break the UI.
  }
}
