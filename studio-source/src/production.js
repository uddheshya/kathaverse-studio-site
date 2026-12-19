import { renderAnimation, recordingType } from './animation.js';
import { getFilm, loadFilm, saveFilm, fingerprint, mountPlayer, releasePlayer } from './film.js';
import { request } from './transport.js';
import { openStoryboard } from './preview.js';
import { openFilmEditor } from './film-editor.js';
import { localize } from './language.js';

export function createProduction({ getState, getConfig, cast, esc, safeLink, icon, clipCount, save }) {
  let local = null;
  let mountedContainer = null, mountedFilm = null;
  function project() {
    const state = getState();
    return { style: state.style, language: state.language, characters: cast(), story: state.story,
      music: { preset: state.musicPreset || 'none', volume: Number(state.musicVolume ?? 0.2) } };
  }
  function render() {
    const panel = document.querySelector('#video-panel');
    if (!panel) return;
    const state = getState(), config = getConfig(), mode = state.renderMode || 'free';
    const job = state.videoJob, running = job?.status === 'running';
    const locked = Boolean(local || running);
    const urls = job?.urls || [];
    const film = getFilm();
    const options = [
      ['free', 'Anime 2D · Free', 'Hand-drawn scenes, expressions and synthetic voices on this device'],
      ['gpu', 'Own GPU · Wan', config.gpuConfigured ? 'Self-hosted AI video' : 'GPU worker connection required'],
      ['gemini', 'Gemini · paid', config.videoConfigured ? 'Uses your Gemini API quota and billing' : 'API key required'],
    ];
    panel.innerHTML =
      '<div class="mini-label">Film production</div><h3>Render your animation</h3>' +
      '<p class="field-hint">Choose a rendering mode. Every finished film can be played here, downloaded and shared.</p>' +
      '<div class="render-modes">' + options.map(([id, title, desc]) =>
        '<label class="render-mode ' + (mode === id ? 'selected' : '') + '">' +
        '<input type="radio" name="render-mode" data-render-mode value="' + id + '" ' +
        (mode === id ? 'checked ' : '') + (locked ? 'disabled' : '') + '>' +
        '<span><strong>' + title + '</strong><small>' + desc + '</small></span></label>'
      ).join('') + '</div>' +
      (mode === 'free'
        ? '<p class="field-hint">Anime 2D draws supported characters and actions locally with inked linework, changing expressions, cel-shaded color and action effects. Scene details are simplified; this is not studio CGI. Voices are synthetic.</p>' +
          '<label class="check-line"><input type="checkbox" id="include-voice" checked> Include Hindi or English dialogue voices</label>' +
          '<label class="check-line"><input type="checkbox" id="include-ambience" checked> Include scene ambience when available</label>' +
          '<div class="form-panel music-panel"><label class="field-label" for="music-preset">Background score · original generated music</label>' +
          '<select id="music-preset" data-music="musicPreset">' +
          [['none','No background score'],['cinematic','Cinematic'],['hopeful','Hopeful'],['tender','Tender'],['mystery','Mysterious'],['dream','Dreamy']].map(([value,label]) =>
            '<option value="' + value + '" ' + ((state.musicPreset || 'cinematic') === value ? 'selected' : '') + '>' + label + '</option>').join('') +
          '</select><label class="field-label music-volume" for="music-volume">Music level <span id="music-volume-label">' +
          Math.round(Number(state.musicVolume ?? 0.2) * 100) + '%</span></label><input id="music-volume" type="range" min="0" max="0.45" step="0.01" value="' +
          Number(state.musicVolume ?? 0.2) + '" data-music="musicVolume"><p class="field-hint">A soft instrumental bed is synthesized in your browser and mixed with dialogue and scene ambience.</p></div>' +
          '<button type="button" class="secondary render-button" data-production="preview">Preview storyboard</button>' +
          '<button type="button" class="primary render-button" data-production="render" ' +
          (locked || !recordingType() ? 'disabled' : '') + '>' + icon('spark') + ' Generate free video</button>' +
          (!recordingType() ? '<p class="field-hint">This browser cannot record video. Try Chrome or Edge.</p>' : '')
        : mode === 'gpu'
          ? '<p class="field-hint">Wan runs on your connected CUDA GPU. Setup requires the GPU worker in the project folder. GPU time and hosting may cost money.</p>' +
            '<button type="button" class="primary render-button" data-action="render-video" ' +
            (locked || !config.gpuConfigured || clipCount() > 30 ? 'disabled' : '') + '>Render on own GPU</button>' +
            '<button type="button" class="subtle render-button" data-check-gpu>Check GPU connection</button>'
          : '<p class="field-hint">Gemini uses your configured API key. Paid usage and provider limits apply.</p>' +
            '<button type="button" class="primary render-button" data-action="render-video" ' +
            (locked || !config.videoConfigured || clipCount() > 12 ? 'disabled' : '') + '>Render with Gemini</button>' +
            '<button type="button" class="subtle render-button" data-check-video>Check video connection</button>') +
      '<p id="video-check-result" class="field-hint" role="status"></p>' +
      (local ? '<div class="job-status"><strong>Free render</strong><canvas id="render-canvas"></canvas>' +
        '<p id="local-progress" role="status"></p><button class="secondary" data-production="cancel">Cancel render</button></div>' : '') +
      (job ? '<div class="job-status"><strong>' +
        (running ? 'Rendering AI clips' : job.status === 'complete' ? 'AI clips ready' : 'Render stopped') +
        '</strong><p>' + esc(job.message || '') + '</p><progress max="' + Math.max(1, job.total || 1) +
        '" value="' + urls.length + '"></progress><span class="field-hint">' + urls.length +
        ' of ' + (job.total || 0) + ' clips' + (job.stale ? ' · Earlier story version' : '') + '</span>' +
        urls.map((url, i) => '<video controls playsinline preload="none" src="' + safeLink(url) +
          '" aria-label="AI clip ' + (i + 1) + '"></video>').join('') +
        (job.status === 'complete' && urls.length
          ? '<button type="button" class="secondary render-button" data-video-action="combine">Build playable film</button>' : '') +
        (urls.length ? '<button type="button" class="subtle render-button" data-video-action="refresh">Refresh clip links</button>' : '') +
        '<p id="combine-status" role="status"></p></div>' : '');
    if (local) {
      panel.querySelector('#render-canvas').replaceWith(local.canvas);
      local.canvas.id = 'render-canvas';
      panel.querySelector('#local-progress').textContent = local.message;
    }
    const output = document.querySelector('#film-output');
    if (output !== mountedContainer || film !== mountedFilm) {
      releasePlayer(mountedContainer);
      mountedContainer = output;
      mountedFilm = film;
      if (output && film) mountPlayer(output, film);
    }
    if (film && output && !output.querySelector('.film-player')) {
      mountPlayer(output, film);
    }
    if (film && output) {
      output.querySelector('.film-stale-note')?.remove();
      if (film.fingerprint !== fingerprint(project())) {
        const note = document.createElement('p');
        note.className = 'field-hint film-stale-note';
        note.textContent = 'This film was rendered from an earlier version of the story.';
        output.prepend(note);
      }
    }
    localize(panel);
    if (output) localize(output);
  }
  document.addEventListener('change', event => {
    if (event.target.matches('[data-music]')) {
      const key = event.target.dataset.music;
      getState()[key] = key === 'musicVolume' ? Number(event.target.value) : event.target.value;
      save();
      if (key === 'musicVolume') {
        const label = document.querySelector('#music-volume-label');
        if (label) label.textContent = Math.round(getState().musicVolume * 100) + '%';
      }
      return;
    }
    if (!event.target.matches('[data-render-mode]')) return;
    getState().renderMode = event.target.value;
    save();
    render();
  });
  document.addEventListener('click', async event => {
    const check = event.target.closest('[data-check-gpu]');
    if (check) {
      const result = document.querySelector('#video-check-result');
      check.disabled = true;
      result.textContent = 'Checking GPU worker…';
      try {
        const response = await request('/api/wan/check');
        const data = await response.json();
        result.textContent = data.message || 'Could not check the GPU worker.';
      } catch { result.textContent = 'Could not check the GPU worker.'; }
      finally { check.disabled = false; }
      return;
    }
    const button = event.target.closest('[data-production]');
    if (!button) return;
    if (button.dataset.production === 'cancel') { local?.controller.abort(); return; }
    if (button.dataset.production === 'preview') {
      if (getState().story) openStoryboard(structuredClone(project()));
      return;
    }
    if (local || !getState().story) return;
    const withVoice = Boolean(document.querySelector('#include-voice')?.checked);
    const withAmbience = Boolean(document.querySelector('#include-ambience')?.checked);
    const snapshot = structuredClone(project());
    const controller = new AbortController();
    const canvas = document.createElement('canvas');
    local = { controller, canvas, message: 'Preparing animation…' };
    render();
    try {
      const blob = await renderAnimation(snapshot, canvas, message => {
        if (!local) return;
        local.message = message;
        const progress = document.querySelector('#local-progress');
        if (progress) progress.textContent = message;
      }, controller.signal, withVoice, withAmbience);
      await saveFilm(blob, snapshot, 'Free illustrated animation');
    } catch (error) {
      const message = document.querySelector('#video-check-result');
      if (message) message.textContent = error.message || 'Video rendering failed.';
    } finally {
      const message = document.querySelector('#video-check-result')?.textContent;
      local = null;
      render();
      if (message) document.querySelector('#video-check-result').textContent = message;
    }
  });
  window.addEventListener('katha-film-changed', render);
  window.addEventListener('katha-film-edit', event => openFilmEditor(event.detail));
  loadFilm();
  return { render, cancel: () => local?.controller.abort() };
}
