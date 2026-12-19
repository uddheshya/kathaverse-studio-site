import { scheduleMusic } from './scene-sound.js';
import { saveFilm } from './film.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const presets = [
  ['none', 'No added music'], ['cinematic', 'Cinematic'], ['hopeful', 'Hopeful'],
  ['tender', 'Tender'], ['mystery', 'Mysterious'], ['dream', 'Dreamy'],
];
const stamp = value => {
  const seconds = Math.max(0, Number(value) || 0);
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
};

function supportedMime() {
  if (typeof MediaRecorder === 'undefined') return '';
  return ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    .find(type => MediaRecorder.isTypeSupported(type)) || '';
}

export function openFilmEditor(film) {
  if (!film?.blob) return;
  document.querySelector('.film-editor-dialog')?.remove();
  const dialog = document.createElement('dialog');
  dialog.className = 'film-editor-dialog';
  const duration = Math.max(0.5, Number(film.duration) || 0.5);
  dialog.innerHTML = '<div class="film-editor-head"><div><span class="mini-label">KATHAVERSE · QUICK CUT</span><h2>Edit your film</h2>' +
    '<p class="field-hint">Trim the clip, add a title or caption, and mix a generated score or your own audio track.</p></div>' +
    '<button type="button" class="subtle" data-editor-close aria-label="Close editor">Close</button></div>' +
    '<div class="film-editor-preview"><video id="film-edit-source" controls playsinline preload="metadata"></video>' +
    '<div class="film-editor-overlay" aria-hidden="true"><strong data-overlay-title></strong><span data-overlay-caption></span></div></div>' +
    '<div class="film-edit-timeline"><div class="film-edit-track"><span>IN</span><input type="range" data-trim-start min="0" max="' + duration + '" value="0" step="0.1"><strong data-in-label>0:00</strong></div>' +
    '<div class="film-edit-track"><span>OUT</span><input type="range" data-trim-end min="0.5" max="' + duration + '" value="' + duration + '" step="0.1"><strong data-out-label>' + stamp(duration) + '</strong></div></div>' +
    '<div class="film-edit-tools"><label class="field"><span class="field-label">Title overlay</span><input type="text" data-edit-title maxlength="72" placeholder="Add a film title"></label>' +
    '<label class="field"><span class="field-label">Caption / end card</span><input type="text" data-edit-caption maxlength="120" placeholder="Add a short line"></label>' +
    '<label class="field"><span class="field-label">Background score</span><select data-edit-music>' + presets.map(([value,label]) => '<option value="' + value + '">' + label + '</option>').join('') + '</select></label>' +
    '<label class="field"><span class="field-label">Music level <b data-edit-volume-label>22%</b></span><input type="range" min="0" max="0.45" value="0.22" step="0.01" data-edit-volume></label>' +
    '<label class="field upload-track"><span class="field-label">Or add your own audio</span><input type="file" accept="audio/*" data-edit-audio><small>Track stays on this device. Use audio you have permission to use.</small></label></div>' +
    '<div class="film-editor-footer"><p class="field-hint" data-edit-status role="status">The original film stays available so you can restore it after exporting an edit.</p>' +
    '<button type="button" class="primary" data-edit-export>Export edited copy</button></div>';
  document.body.append(dialog);
  const video = dialog.querySelector('#film-edit-source');
  const objectUrl = URL.createObjectURL(film.blob);
  video.src = objectUrl;
  const start = dialog.querySelector('[data-trim-start]'), end = dialog.querySelector('[data-trim-end]');
  const status = dialog.querySelector('[data-edit-status]'), exportButton = dialog.querySelector('[data-edit-export]');
  const title = dialog.querySelector('[data-edit-title]'), caption = dialog.querySelector('[data-edit-caption]');
  const music = dialog.querySelector('[data-edit-music]'), volume = dialog.querySelector('[data-edit-volume]');
  let uploadedTrack = null, rendering = false;
  video.addEventListener('loadedmetadata', () => {
    const actual = Number.isFinite(video.duration) ? video.duration : duration;
    start.max = Math.max(0, actual - 0.5); end.max = actual;
    end.value = actual; dialog.querySelector('[data-out-label]').textContent = stamp(actual);
  }, { once: true });
  const updateTrim = changed => {
    const actual = Number.isFinite(video.duration) ? video.duration : duration;
    const a = Number(start.value), b = Number(end.value);
    if (b - a < 0.5) {
      if (changed === start) end.value = Math.min(actual, a + 0.5);
      else start.value = Math.max(0, b - 0.5);
    }
    dialog.querySelector('[data-in-label]').textContent = stamp(start.value);
    dialog.querySelector('[data-out-label]').textContent = stamp(end.value);
    video.currentTime = Number(start.value);
  };
  start.addEventListener('input', () => updateTrim(start));
  end.addEventListener('input', () => updateTrim(end));
  title.addEventListener('input', () => { dialog.querySelector('[data-overlay-title]').textContent = title.value; });
  caption.addEventListener('input', () => { dialog.querySelector('[data-overlay-caption]').textContent = caption.value; });
  volume.addEventListener('input', () => { dialog.querySelector('[data-edit-volume-label]').textContent = Math.round(Number(volume.value) * 100) + '%'; });
  dialog.querySelector('[data-edit-audio]').addEventListener('change', event => { uploadedTrack = event.target.files?.[0] || null; });
  const close = () => {
    if (rendering) return;
    dialog.close();
  };
  dialog.querySelector('[data-editor-close]').addEventListener('click', close);
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
  dialog.addEventListener('close', () => { URL.revokeObjectURL(objectUrl); dialog.remove(); });

  exportButton.addEventListener('click', async () => {
    if (rendering) return;
    const mimeType = supportedMime();
    if (!mimeType || typeof video.captureStream !== 'function' || !HTMLCanvasElement.prototype.captureStream) {
      status.textContent = 'This browser cannot export an edited video. Open Kathaverse in a recent Chrome or Edge browser.';
      return;
    }
    const inPoint = Math.max(0, Number(start.value));
    const outPoint = Math.min(Number.isFinite(video.duration) ? video.duration : duration, Number(end.value));
    if (outPoint - inPoint < 0.5) { status.textContent = 'Choose a range at least half a second long.'; return; }
    rendering = true; exportButton.disabled = true;
    dialog.querySelector('[data-editor-close]').disabled = true;
    status.textContent = 'Preparing your edit… keep this tab open.';
    const canvas = document.createElement('canvas'); canvas.width = 960; canvas.height = 540;
    const ctx = canvas.getContext('2d');
    const audio = new AudioContext();
    let recorder, raf = 0, canvasStream;
    const sources = [];
    try {
      await audio.resume();
      const destination = audio.createMediaStreamDestination();
      const mediaSource = audio.createMediaElementSource(video);
      const originalGain = audio.createGain(); originalGain.gain.value = 1;
      mediaSource.connect(originalGain).connect(destination);
      canvasStream = canvas.captureStream(30);
      const mixed = new MediaStream([...canvasStream.getVideoTracks(), ...destination.stream.getAudioTracks()]);
      const chunks = [];
      recorder = new MediaRecorder(mixed, { mimeType });
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      const stopped = new Promise((resolve, reject) => {
        recorder.onstop = resolve; recorder.onerror = () => reject(new Error('The browser could not encode this edit.'));
      });
      let uploadedBuffer = null;
      if (uploadedTrack) uploadedBuffer = await audio.decodeAudioData(await uploadedTrack.arrayBuffer());
      if (uploadedBuffer) {
        const trackSource = audio.createBufferSource(); trackSource.buffer = uploadedBuffer;
        const trackGain = audio.createGain(); trackGain.gain.value = Number(volume.value);
        trackSource.connect(trackGain).connect(destination);
        trackSource.start(audio.currentTime + 0.12, 0, Math.min(uploadedBuffer.duration, outPoint - inPoint));
        sources.push(trackSource);
      } else if (music.value !== 'none') {
        scheduleMusic(audio, destination, outPoint - inPoint, music.value, Number(volume.value), audio.currentTime + 0.12, sources);
      }
      await new Promise((resolve, reject) => {
        const onSeeked = () => { video.removeEventListener('seeked', onSeeked); resolve(); };
        video.addEventListener('seeked', onSeeked, { once: true });
        video.currentTime = inPoint;
        if (Math.abs(video.currentTime - inPoint) < 0.02) { video.removeEventListener('seeked', onSeeked); resolve(); }
        setTimeout(() => reject(new Error('Could not seek to the selected start point.')), 8000);
      });
      recorder.start(500);
      await video.play();
      await new Promise((resolve, reject) => {
        const draw = () => {
          if (dialog.closed) return reject(new Error('Edit cancelled.'));
          const width = video.videoWidth || 960, height = video.videoHeight || 540;
          const scale = Math.min(960 / width, 540 / height), dw = width * scale, dh = height * scale;
          ctx.fillStyle = '#080b10'; ctx.fillRect(0, 0, 960, 540);
          ctx.drawImage(video, (960-dw)/2, (540-dh)/2, dw, dh);
          const elapsed = video.currentTime - inPoint;
          const titleText = title.value.trim(), captionText = caption.value.trim();
          if (titleText && elapsed < 3) {
            const opacity = Math.min(1, elapsed / 0.4, Math.max(0, (3-elapsed) / 0.6));
            ctx.save(); ctx.globalAlpha = opacity;
            ctx.fillStyle = '#080b10a8'; ctx.fillRect(0, 0, 960, 80);
            ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '650 32px system-ui';
            ctx.fillText(titleText.slice(0, 72), 480, 51, 880); ctx.restore();
          }
          if (captionText && elapsed > Math.max(0, outPoint - inPoint - 3)) {
            ctx.fillStyle = '#080b10c9'; ctx.fillRect(40, 458, 880, 48);
            ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '500 22px system-ui';
            ctx.fillText(captionText.slice(0, 120), 480, 489, 840);
          }
          const progress = Math.min(100, Math.round((elapsed / (outPoint-inPoint)) * 100));
          status.textContent = 'Exporting edited cut · ' + progress + '%';
          if (video.currentTime >= outPoint || video.ended) { video.pause(); return resolve(); }
          raf = requestAnimationFrame(draw);
        };
        video.addEventListener('error', () => reject(new Error('The source video stopped while exporting.')), { once: true });
        raf = requestAnimationFrame(draw);
      });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      recorder.stop(); await stopped;
      const blob = new Blob(chunks, { type: recorder.mimeType || mimeType });
      if (!blob.size) throw new Error('The browser returned an empty edited video.');
      const project = film.project || { style: 'cinematic', language: 'English', characters: [], story: { title: film.title, scenes: [] } };
      await saveFilm(blob, project, 'Quick edit · browser timeline', { preserveCurrent: true });
      status.textContent = 'Edited video saved. The player now has Download and Share options; you can restore the original cut.';
      dialog.close();
    } catch (error) {
      status.textContent = error?.message || 'Could not export this edit.';
    } finally {
      cancelAnimationFrame(raf);
      if (recorder && recorder.state !== 'inactive') { try { recorder.stop(); } catch {} }
      sources.forEach(source => { try { source.stop(); } catch {} });
      canvasStream?.getTracks().forEach(track => track.stop());
      await audio.close().catch(() => {});
      rendering = false;
      if (dialog.isConnected) {
        exportButton.disabled = false;
        dialog.querySelector('[data-editor-close]').disabled = false;
      }
    }
  });
  dialog.showModal();
}
