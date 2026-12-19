// Small, locally synthesized ambience beds. No network or recorded samples are used.
export function soundKind(text) {
  const s = String(text || '').toLowerCase();
  if (!s || /silent|silence|no sound|मौन|शांत दृश्य/iu.test(s)) return '';
  if (/rain|storm|बारिश|वर्षा|baarish/iu.test(s)) return 'rain';
  if (/ocean|wave|river|water|sea\b|समुद्र|नदी|पानी/iu.test(s)) return 'water';
  if (/forest|bird|jungle|garden|जंगल|पक्षी|चिड़िया/iu.test(s)) return 'forest';
  if (/wind|breeze|हवा/iu.test(s)) return 'wind';
  if (/city|street|traffic|urban|शहर|सड़क/iu.test(s)) return 'city';
  if (/space|sci.fi|planet|अंतरिक्ष/iu.test(s)) return 'space';
  return '';
}
export function ambientBuffer(context, scene, seed) {
  const kind = soundKind(scene.sound);
  if (!kind) return null;
  const rate = context.sampleRate, length = Math.ceil(Number(scene.durationSeconds) * rate);
  const buffer = context.createBuffer(1, length, rate), samples = buffer.getChannelData(0);
  let state = (seed * 2654435761) >>> 0, low = 0;
  for (let i=0; i<length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const noise = state / 2147483648 - 1, t = i / rate;
    low += (noise - low) * (kind === 'rain' ? .18 : .025);
    const fade = Math.min(1, i/(rate*.18), (length-i)/(rate*.25));
    let value = 0;
    if (kind === 'rain') value = noise*.045 + low*.05;
    if (kind === 'wind') value = low*.23*(.7+.3*Math.sin(t*1.7));
    if (kind === 'water') value = low*.22*(.55+.4*Math.sin(t*1.8));
    if (kind === 'forest') {
      const chirp = t % 2.35;
      const bird = chirp > .3 && chirp < .58 ? Math.sin(2*Math.PI*(1650*chirp+850*chirp*chirp))*
        Math.sin((chirp-.3)/.28*Math.PI) : 0;
      value = low*.10 + bird*.035;
    }
    if (kind === 'city') value = low*.12 + Math.sin(t*Math.PI*104)*.009*(.7+.3*Math.sin(t*.7));
    if (kind === 'space') value = Math.sin(t*Math.PI*110)*.013 + Math.sin(t*Math.PI*165)*.008;
    samples[i] = value * Math.max(0, fade);
  }
  return buffer;
}
export function scheduleAmbience(context, destination, scenes, starts, sources) {
  scenes.forEach((scene, i) => {
    const buffer = ambientBuffer(context, scene, i+17);
    if (!buffer) return;
    const source = context.createBufferSource(); source.buffer = buffer;
    source.connect(destination); source.start(starts[i]); sources?.push(source);
  });
}

const musicChords = {
  cinematic: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
  hopeful: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]],
  tender: [[53, 57, 60], [60, 64, 67], [55, 59, 62], [57, 60, 64]],
  mystery: [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59]],
  dream: [[60, 64, 67], [64, 67, 71], [65, 69, 72], [55, 59, 62]],
};

function midi(midiNote) { return 440 * 2 ** ((midiNote - 69) / 12); }

// Procedural, royalty-free instrumental beds. No audio is fetched or uploaded.
export function scheduleMusic(context, destination, duration, preset, volume = 0.2, startAt = 0, sources = []) {
  const chords = musicChords[preset];
  if (!chords || !duration || volume <= 0) return;
  const beat = 0.62, bar = beat * 4, bars = Math.ceil(duration / bar);
  const master = context.createGain();
  master.gain.value = Math.max(0, Math.min(0.65, Number(volume)));
  master.connect(destination);
  for (let index = 0; index < bars; index++) {
    const start = startAt + index * bar;
    const length = Math.min(bar, startAt + duration - start);
    if (length <= 0) break;
    const chord = chords[index % chords.length];
    chord.forEach((note, voice) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = voice === 0 ? 'sine' : 'triangle';
      oscillator.frequency.value = midi(note + (voice === 0 ? -12 : 0));
      const peak = voice === 0 ? 0.22 : 0.12;
      const attackEnd = start + Math.min(0.35, length * 0.25);
      const releaseStart = Math.max(attackEnd, start + length - 0.18);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(peak, attackEnd);
      gain.gain.setValueAtTime(peak, releaseStart);
      gain.gain.linearRampToValueAtTime(0, start + length);
      oscillator.connect(gain).connect(master);
      oscillator.start(start);
      oscillator.stop(start + length + 0.02);
      sources.push(oscillator);
    });
    if (preset === 'dream' || preset === 'hopeful') {
      const note = chord[(index + 1) % chord.length] + 12;
      const pluck = context.createOscillator(), envelope = context.createGain();
      pluck.type = 'sine'; pluck.frequency.value = midi(note);
      const pluckAt = start + beat * (index % 2 ? 2 : 1);
      if (pluckAt + 0.15 < start + length) {
        envelope.gain.setValueAtTime(0, pluckAt);
        envelope.gain.linearRampToValueAtTime(0.12, pluckAt + 0.02);
        envelope.gain.exponentialRampToValueAtTime(0.001, pluckAt + Math.min(0.9, start + length - pluckAt));
        pluck.connect(envelope).connect(master);
        pluck.start(pluckAt); pluck.stop(Math.min(start + length, pluckAt + 1));
        sources.push(pluck);
      }
    }
  }
  sources.push(master);
}
