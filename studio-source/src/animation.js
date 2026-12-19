import { planStory } from './scene-plan.js';
import { drawEnvironment, drawEntities, drawWeather } from './scene-art.js';
import { soundKind, scheduleAmbience, scheduleMusic } from './scene-sound.js';

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const plans = new WeakMap();
function visualPlans(project) {
  const { scenes } = project.story, characters = project.characters || [];
  const key = JSON.stringify([scenes.map(s => [s.visual, s.title, s.camera, s.dialogue]),
    characters.map(c => [c.name, c.description])]);
  const cached = plans.get(project.story);
  if (cached?.key === key) return cached.plans;
  const result = planStory(scenes, characters);
  plans.set(project.story, { key, plans: result });
  return result;
}
function wrap(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').split(/\s+/);
  const result = [];
  let row = '';
  for (const word of words) {
    const next = row ? row + ' ' + word : word;
    if (row && ctx.measureText(next).width > maxWidth) {
      result.push(row);
      row = word;
    } else row = next;
  }
  if (row) result.push(row);
  return result.slice(0, maxLines);
}
export function drawFrame(ctx, project, sceneIndex, elapsed, total, width, height) {
  const scene = project.story.scenes[sceneIndex];
  const plan = visualPlans(project)[sceneIndex];
  const duration = Math.max(1, Number(scene.durationSeconds));
  const progress = clamp(elapsed / duration, 0, 0.9999);
  const camera = (plan.camera + ' ' + scene.visual).toLowerCase();
  const zoom = /close.?up|close shot|portrait|क्लोज/iu.test(camera) ? 1.4 :
    /medium shot|mid shot/iu.test(camera) ? 1.16 : 1.025;
  const travel = /track|pan|follow|ट्रैक/iu.test(camera) ? (progress - .5) * (zoom - 1) * 550 : 0;
  const drift = Math.sin(progress * Math.PI) * .012;
  ctx.save(); ctx.scale(width / 960, height / 540);
  ctx.save();
  ctx.translate(480 + travel, 270); ctx.scale(zoom + drift, zoom + drift); ctx.translate(-480, -270);
  const seed = 17 + sceneIndex * 73;
  drawEnvironment(ctx, plan, project.style, elapsed, seed);
  const dialogue = Array.isArray(scene.dialogue) ? scene.dialogue : [];
  const active = dialogue.length ? Math.min(dialogue.length - 1, Math.floor(progress * dialogue.length)) : -1;
  const speaker = active >= 0 ? String(dialogue[active].character || '').toLowerCase() : '';
  const framePlan = { ...plan, entities: plan.entities.map(e => ({ ...e,
    speaking: Boolean(speaker && String(e.name || '').toLowerCase() === speaker) })) };
  drawEntities(ctx, framePlan, elapsed, progress, project.style);
  drawWeather(ctx, plan, elapsed, seed);
  ctx.restore();
  if (active >= 0 && dialogue[active].line) {
    const label = (dialogue[active].character ? dialogue[active].character + '  ·  ' : '') + dialogue[active].line;
    ctx.font = '600 23px system-ui, sans-serif';
    const rows = wrap(ctx, label, 860, 3);
    const boxHeight = rows.length * 29 + 18;
    ctx.fillStyle = '#111827df'; ctx.beginPath(); ctx.roundRect(35, 521-boxHeight, 890, boxHeight, 12); ctx.fill();
    ctx.fillStyle = '#fff6e8'; ctx.textAlign = 'center';
    rows.forEach((row, i) => ctx.fillText(row, 480, 522-boxHeight+26+i*29));
  }
  ctx.restore();
}
export function recordingType() {
  if (typeof VideoEncoder !== 'undefined') return 'video/webm';
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return '';
  return [
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/webm;codecs=vp9,opus',
    'video/mp4',
  ].find(type => MediaRecorder.isTypeSupported(type)) || '';
}
function speechLines(project) {
  const lines = [];
  project.story.scenes.forEach((scene, sceneIndex) => {
    const dialogue = Array.isArray(scene.dialogue) ? scene.dialogue : [];
    dialogue.forEach((line, i) => {
      if (!String(line.line || '').trim()) return;
      if (String(line.line).length > 400) throw new Error('Shorten dialogue in scene ' + (sceneIndex + 1) + ' to 400 characters or fewer.');
      const speaker = Math.max(0, project.characters.findIndex(c =>
        c.name.toLowerCase() === String(line.character || '').toLowerCase()));
      lines.push({
        text: String(line.line), speaker, sceneIndex,
        offset: scene.durationSeconds * i / dialogue.length,
        slot: scene.durationSeconds / dialogue.length,
      });
    });
  });
  return lines.slice(0, 72);
}
async function synthesize(project, onProgress, signal) {
  const lines = speechLines(project);
  if (!lines.length) return [];
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./speech-worker.js', import.meta.url), { type: 'module' });
    const wavs = [];
    const finish = (err) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      worker.terminate();
      if (err) reject(err);
      else resolve(lines.map((line, i) => ({ ...line, wav: wavs[i] })));
    };
    const abort = () => finish(new Error('Rendering cancelled.'));
    const timer = setTimeout(() => finish(new Error('Voice preparation timed out.')), 120000);
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) return abort();
    worker.onerror = () => finish(new Error('Voice preparation failed.'));
    worker.onmessage = ({ data }) => {
      if (data.error) return finish(new Error(data.error));
      if (data.done) return finish();
      wavs[data.index] = data.wav;
      onProgress('Preparing voices ' + (data.index + 1) + ' / ' + lines.length);
    };
    worker.postMessage({ lines, language: project.language });
  });
}
function speechRate(buffer, line) {
  const ratio = Math.max(1, buffer.duration / Math.max(.25, line.slot - .12));
  if (ratio > 2.2) throw new Error('Dialogue in scene ' + (line.sceneIndex + 1) +
    ' is too long for its duration. Shorten the line or increase the story length.');
  return ratio;
}
async function renderRealtime(project, canvas, onProgress, signal, preparedLines, withAmbience) {
  const mimeType = recordingType();
  if (!mimeType) throw new Error('Video recording is unavailable in this browser. Try Chrome or Edge.');
  const scenes = project.story.scenes;
  const duration = scenes.reduce((sum, scene) => sum + Number(scene.durationSeconds), 0);
  if (!duration || duration > 150) throw new Error('The scene duration is invalid.');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  const audio = new AudioContext();
  let stream, recorder, frame;
  const sources = [];
  try {
    await audio.resume();
    const lines = preparedLines;
    const buffers = [];
    for (const line of lines) {
      if (line.wav) buffers.push({ ...line, buffer: await audio.decodeAudioData(line.wav.slice(0)) });
    }
    if (signal?.aborted) throw new Error('Rendering cancelled.');
    const destination = audio.createMediaStreamDestination();
    stream = canvas.captureStream(24);
    const videoTrack = stream.getVideoTracks()[0];
    destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1400000 });
    const chunks = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise((resolve, reject) => {
      recorder.onstop = resolve;
      recorder.onerror = () => reject(new Error('Video recording failed.'));
    });
    const starts = [];
    let cursor = 0;
    scenes.forEach(scene => { starts.push(cursor); cursor += Number(scene.durationSeconds); });
    const startAudio = audio.currentTime + 0.18;
    if (withAmbience) scheduleAmbience(audio, destination, scenes, starts.map(t => t + startAudio), sources);
    if (project.music?.preset && project.music.preset !== 'none')
      scheduleMusic(audio, destination, duration, project.music.preset, project.music.volume, startAudio, sources);
    buffers.forEach(line => {
      const source = audio.createBufferSource();
      source.buffer = line.buffer;
      source.playbackRate.value = speechRate(line.buffer, line);
      const gain = audio.createGain();
      gain.gain.value = 0.85;
      source.connect(gain).connect(destination);
      source.start(startAudio + starts[line.sceneIndex] + line.offset);
      source.stop(startAudio + starts[line.sceneIndex] + line.offset + line.slot);
      sources.push(source);
    });
    drawFrame(ctx, project, 0, 0, duration, canvas.width, canvas.height);
    recorder.start(1000);
    await new Promise((resolve, reject) => {
      const start = performance.now();
      const tick = now => {
        if (signal?.aborted) return reject(new Error('Rendering cancelled.'));
        const elapsed = Math.min(duration, (now - start) / 1000);
        let index = starts.length - 1;
        while (index > 0 && starts[index] > elapsed) index--;
        drawFrame(ctx, project, index, elapsed - starts[index], duration, canvas.width, canvas.height);
        videoTrack.requestFrame?.();
        onProgress('Rendering ' + Math.round(elapsed) + ' / ' + duration + ' seconds');
        if (elapsed >= duration) {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
          return;
        }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    recorder.stop();
    await stopped;
    const blob = new Blob(chunks, { type: recorder.mimeType || mimeType });
    if (!blob.size) throw new Error('The browser returned an empty video.');
    return blob;
  } finally {
    cancelAnimationFrame(frame);
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    sources.forEach(source => { try { source.stop(); } catch {} });
    stream?.getTracks().forEach(track => track.stop());
    await audio.close().catch(() => {});
  }
}

async function renderEncoded(project, canvas, onProgress, signal, lines, withAmbience) {
  const { Output, WebMOutputFormat, BufferTarget, CanvasSource, AudioBufferSource, Quality } =
    await import('mediabunny');
  const duration = project.story.scenes.reduce((n, s) => n + Number(s.durationSeconds), 0);
  if (!duration || duration > 150) throw new Error('The scene duration is invalid.');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  const fps = 24;
  const starts = [];
  let cursor = 0;
  project.story.scenes.forEach(scene => { starts.push(cursor); cursor += scene.durationSeconds; });
  let renderedAudio;
  if (lines.length || (withAmbience && project.story.scenes.some(s => soundKind(s.sound))) ||
      (project.music?.preset && project.music.preset !== 'none')) {
    const rate = 48000;
    const offline = new OfflineAudioContext(1, Math.ceil(duration * rate), rate);
    for (const line of lines) {
      if (signal?.aborted) throw new Error('Rendering cancelled.');
      const buffer = await offline.decodeAudioData(line.wav.slice(0));
      const source = offline.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = speechRate(buffer, line);
      const gain = offline.createGain();
      gain.gain.value = 0.85;
      source.connect(gain).connect(offline.destination);
      const start = starts[line.sceneIndex] + line.offset;
      source.start(start);
      source.stop(Math.min(duration, start + line.slot));
    }
    if (withAmbience) scheduleAmbience(offline, offline.destination, project.story.scenes, starts);
    if (project.music?.preset && project.music.preset !== 'none')
      scheduleMusic(offline, offline.destination, duration, project.music.preset, project.music.volume);
    renderedAudio = await offline.startRendering();
  }
  const target = new BufferTarget();
  const output = new Output({ format: new WebMOutputFormat(), target });
  const video = new CanvasSource(canvas, { codec: 'vp8', quality: new Quality({ bitrate: 1400000 }) });
  output.addVideoTrack(video, { frameRate: fps });
  let audio;
  if (renderedAudio) {
    audio = new AudioBufferSource({ codec: 'opus', quality: new Quality({ bitrate: 96000 }) });
    output.addAudioTrack(audio);
  }
  await output.start();
  try {
    const totalFrames = Math.ceil(duration * fps);
    for (let frame = 0; frame < totalFrames; frame++) {
      if (signal?.aborted) throw new Error('Rendering cancelled.');
      const time = frame / fps;
      let scene = starts.length - 1;
      while (scene > 0 && starts[scene] > time) scene--;
      drawFrame(ctx, project, scene, time - starts[scene], duration, canvas.width, canvas.height);
      await video.add(time, Math.min(1 / fps, duration - time));
      if (audio && (frame % fps === fps - 1 || frame === totalFrames - 1)) {
        const end = Math.min(renderedAudio.length, Math.round((frame + 1) * renderedAudio.sampleRate / fps));
        const start = Math.max(0, Math.round((Math.floor(frame / fps)) * renderedAudio.sampleRate));
        if (end > start) {
          const chunk = new AudioBuffer({ numberOfChannels: 1, length: end - start, sampleRate: renderedAudio.sampleRate });
          chunk.copyToChannel(renderedAudio.getChannelData(0).subarray(start, end), 0);
          await audio.add(chunk);
        }
      }
      if (frame % 12 === 0) {
        onProgress('Rendering ' + Math.round(time) + ' / ' + duration + ' seconds');
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    video.close();
    audio?.close();
    await output.finalize();
    if (!target.buffer?.byteLength) throw new Error('The encoder returned an empty video.');
    return new Blob([target.buffer], { type: 'video/webm' });
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }
}

export async function renderAnimation(project, canvas, onProgress, signal, withVoice = true, withAmbience = true) {
  const lines = withVoice ? await synthesize(project, onProgress, signal) : [];
  const videoSupport = typeof VideoEncoder !== 'undefined' &&
    (await VideoEncoder.isConfigSupported({ codec: 'vp8', width: 960, height: 540 })).supported;
  const needsAudio = lines.length || (withAmbience && project.story.scenes.some(s => soundKind(s.sound))) ||
    (project.music?.preset && project.music.preset !== 'none');
  const audioSupport = !needsAudio || (typeof AudioEncoder !== 'undefined' &&
    (await AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: 48000, numberOfChannels: 1 })).supported);
  if (videoSupport && audioSupport)
    return renderEncoded(project, canvas, onProgress, signal, lines, withAmbience);
  return renderRealtime(project, canvas, onProgress, signal, lines, withAmbience);
}
