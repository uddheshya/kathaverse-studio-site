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
