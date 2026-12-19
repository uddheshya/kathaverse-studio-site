import { request } from './transport.js';
import { createProduction } from './production.js';
import { saveFilm, openSharedFilm } from './film.js';
import { combineFilm } from './combine.js';
import { analyzePrompt, makePromptStory } from './scene-plan.js';
import { localize, setUILanguage, uiText } from './language.js';

const styles = [
  {
    id: 'stylized',
    title: 'Playful 3D',
    description: 'Expressive characters and imaginative worlds',
    preview: '/style-previews/storybook-forest.jpg',
  },
  {
    id: 'cinematic',
    title: 'Cinematic CGI',
    description: 'Grounded materials and dramatic light',
    preview: '/style-previews/cinematic-night.jpg',
  },
  {
    id: 'fairytale',
    title: 'Fairytale 3D',
    description: 'Storybook settings and warm, soft colors',
    preview: '/style-previews/fairytale-sunrise.jpg',
  },
  {
    id: 'anime',
    title: 'Anime 2D',
    description: 'Ink lines, cel-shading, expressive poses and action effects',
    preview: '/style-previews/anime-city.jpg',
  },
];
const steps = [
  ['Animation style', 'Choose a visual direction'],
  ['Language', 'Set dialogue language'],
  ['Duration', 'Choose the running time'],
  ['Story prompt', 'Describe your idea'],
  ['Characters', 'Create your cast'],
  ['Dialogue', 'Write or suggest lines'],
  ['Story review', 'Read and export'],
];
const icons = {
  check: '<path d="m5 12 4 4L19 6"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H5m6-6-6 6 6 6"/>',
  reset: '<path d="M4 11a8 8 0 1 1 2 6M4 5v6h6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  spark:
    '<path d="m12 2 2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3L12 2Z"/>',
};
const icon = name =>
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' +
  icons[name] +
  '</svg>';
const esc = value =>
  String(value ?? '').replace(
    /[&<>"']/g,
    c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]
  );
const storageKey = 'kathaverse-studio-draft-v1';
const newCharacter = () => ({
  name: '',
  description: '',
  voice: '',
  dialogue: '',
  referenceImage: '',
});
const initial = () => ({
  step: 0,
  uiLanguage: localStorage.getItem('kathaverse-ui-language') === 'hi' ? 'hi' : 'en',
  style: 'anime',
  language: '',
  duration: 0,
  prompt: '',
  originalPrompt: '',
  promptReview: null,
  planningMode: 'prompt',
  research: true,
  researchMode: 'wiki',
  researchTopic: '',
  count: 1,
  characters: [newCharacter()],
  story: null,
  result: null,
  videoJob: null,
  renderMode: 'free',
  musicPreset: 'cinematic',
  musicVolume: 0.2,
});
let state = initial();
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
  if (
    saved &&
    Array.isArray(saved.characters) &&
    saved.characters.length &&
    Number.isInteger(saved.step)
  ) {
    state = {
      ...state,
      ...saved,
      uiLanguage: ['en', 'hi'].includes(saved.uiLanguage) ? saved.uiLanguage : state.uiLanguage,
      step: Math.max(0, Math.min(6, saved.step)),
      count: Math.max(1, Math.min(6, saved.count || 1)),
    };
  }
} catch {
  /* A draft is optional when storage is unavailable. */
}
state.uiLanguage = state.uiLanguage === 'hi' ? 'hi' : 'en';
// The local renderer currently ships one real visual pipeline: anime 2D.
if (state.style !== 'anime') state.style = 'anime';
if (state.step === 6 && !state.story) state.step = 5;
setUILanguage(state.uiLanguage);
let busy = false;
let config = {
  aiConfigured: false,
  webSearchConfigured: false,
  videoConfigured: false,
  gpuConfigured: false,
  maxVideoClipsPerDay: 6,
};
let pollTimer;
let revisionIndex = -1;
let promptReviewBusy = false;
let errorText = '';
const stage = document.querySelector('#stage');
const footer = document.querySelector('#stage-footer');
const nav = document.querySelector('#step-nav');
const message = document.querySelector('#message');
const status = document.querySelector('#save-status');
const production = createProduction({ getState: () => state, getConfig: () => config, cast, esc, safeLink, icon, clipCount, save });

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    localStorage.setItem('kathaverse-ui-language', state.uiLanguage);
    status.innerHTML = '<span class="status-dot"></span> ' + uiText('Saved locally', 'डिवाइस पर सेव');
  } catch {
    status.innerHTML = '<span class="status-dot"></span> ' + uiText('Session only', 'इस सत्र में सेव');
  }
}
function ensureCharacters() {
  while (state.characters.length < state.count)
    state.characters.push(newCharacter());
}
function cast() {
  return state.characters.slice(0, state.count);
}
function textCast() {
  return cast().map(({ referenceImage, ...character }) => character);
}
function safeLink(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? esc(url.href) : '';
  } catch {
    return '';
  }
}
function valid(step) {
  switch (step) {
    case 0:
      return styles.some(s => s.id === state.style);
    case 1:
      return ['English', 'Hindi'].includes(state.language);
    case 2:
      return [15, 30, 60, 120].includes(state.duration);
    case 3:
      return Boolean(state.prompt.trim());
    case 4:
      return (
        cast().length === state.count &&
        cast().every(c => c.name.trim()) &&
        new Set(cast().map(c => c.name.trim().toLowerCase())).size ===
          state.count
      );
    case 5:
      return true;
    case 6:
      return Boolean(state.story);
    default:
      return false;
  }
}
function reachable(step) {
  return (
    step <= state.step || Array.from({ length: step }, (_, i) => i).every(valid)
  );
}
function heading(kicker, title, desc) {
  return (
    '<div class="stage-heading"><div class="eyebrow">' +
    esc(kicker) +
    '</div><h2>' +
    esc(title) +
    '</h2><p>' +
    esc(desc) +
    '</p></div>'
  );
}
function choice(id, title, description, selected, art = '') {
  return (
    '<button type="button" class="choice ' +
    (selected ? 'selected' : '') +
    '" data-choice="' +
    esc(id) +
    '" aria-pressed="' +
    selected +
    '">' +
    (art ? '<span class="artwork">' + art + '</span>' : '') +
    '<span class="choice-copy"><span><span class="choice-title">' +
    esc(title) +
    '</span><span class="choice-desc">' +
    esc(description) +    '</span></span><span class="radio-mark">' +
    (selected ? icon('check') : '') +
    '</span></span></button>'
  );
}
function styleChoice(style) {
  const selected = state.style === style.id;
  const locked = style.id !== 'anime';
  return '<button type="button" class="style-choice ' + (selected ? 'selected ' : '') + (locked ? 'locked' : '') +
    '" ' + (locked ? 'data-unlock-style="' + esc(style.id) + '" aria-pressed="false" aria-label="' +
      esc(style.title + ', locked. Select unlock to learn more.') : 'data-choice="anime" aria-pressed="' + selected + '" aria-label="' +
      esc(style.title + (selected ? ', selected' : ', select')) ) + '">' +
    '<span class="style-preview-media"><img src="' + esc(style.preview) + '" alt="" loading="eager">' +
    '<span class="style-preview-shade"></span><span class="style-preview-glint"></span>' +
    (locked ? '<span class="style-lock-cover"><b>LOCKED</b><span>Unlock</span></span>' : '<span class="style-preview-play" aria-hidden="true">▶</span>') +
    '<span class="style-preview-tag">' +
    (locked ? uiText('LOCKED · UNLOCK', 'लॉक · अनलॉक') : uiText('ANIME 2D · ACTIVE', 'एनीमे 2D · चालू')) + '</span></span>' +
    '<span class="style-choice-copy"><span><strong>' + esc(style.title) + '</strong><small>' +
    esc(locked ? 'Locked while this renderer is being built' : 'Active renderer · detailed line art and motion') + '</small></span><span class="style-choice-check" aria-hidden="true">' +
    (selected ? icon('check') : '+') + '</span></span></button>';
}
function showStyleUnlock(styleId) {
  const style = styles.find(item => item.id === styleId);
  if (!style) return;
  document.querySelector('#style-unlock-dialog')?.remove();
  const dialog = document.createElement('dialog');
  dialog.id = 'style-unlock-dialog'; dialog.className = 'style-unlock-dialog';
  dialog.innerHTML = '<span class="mini-label">STYLE LOCKED</span><h2>' + esc(style.title) + '</h2>' +
    '<p>This renderer is not ready yet, so it is locked instead of showing a background-only result. Anime 2D is the active style.</p>' +
    '<button type="button" class="primary" data-close-style-unlock>Got it</button>';
  document.body.append(dialog);
  dialog.querySelector('[data-close-style-unlock]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  dialog.showModal();
}
const cameraOptions = [
  ['', 'Follow prompt · steady'],
  ['Wide shot', 'Wide shot'],
  ['Medium shot', 'Medium shot'],
  ['Close-up', 'Close-up'],
  ['Tracking shot', 'Tracking shot'],
  ['Overhead shot', 'Overhead shot'],
  ['Slow push-in', 'Slow push-in'],
  ['Pan left', 'Pan left'],
  ['Pan right', 'Pan right'],
];
function cameraControl(scene, index) {
  const known = cameraOptions.some(([value]) => value === scene.camera);
  const custom = scene.camera && !known
    ? '<option value="' + esc(scene.camera) + '" selected>' + esc(scene.camera) + '</option>'
    : '';
  return '<select class="camera-control" aria-label="Camera direction" data-edit="camera" data-index="' + index + '">' +
    custom + cameraOptions.map(([value, label]) => '<option value="' + esc(value) + '" ' +
      (scene.camera === value ? 'selected' : '') + '>' + esc(label) + '</option>').join('') + '</select>';
}
function renderNav() {
  nav.innerHTML = steps
    .map(([name, hint], i) => {
      const done = i !== state.step && valid(i);
      const locked = !reachable(i) || (i === 6 && !state.story);
      return (
        '<button type="button" class="nav-step ' +
        (i === state.step ? 'active' : done ? 'done' : '') +
        '" data-step="' +
        i +
        '" ' +
        (busy || locked ? 'disabled' : '') +
        ' ' +
        (i === state.step ? 'aria-current="step"' : '') +
        ' title="' +
        esc(name) +
        '">' +
        '<span class="step-number">' +
        (done ? icon('check') : String(i + 1).padStart(2, '0')) +
        '</span><span><span class="step-title">' +
        esc(name) +
        '</span><span class="step-hint">' +
        esc(hint) +
        '</span></span></button>'
      );
    })
    .join('');
  document.querySelector('#crumb-current').textContent =
    state.step === 0 ? 'New project' : steps[state.step][0];
}
function renderStage() {
  ensureCharacters();
  const activeStep = state.step;
  stage.innerHTML = '';
  renderStepContent();
  const body = stage.innerHTML;
  const currentStep = steps[activeStep];
  const activeStyle = styles.find(item => item.id === state.style)?.title || uiText('No look selected', 'लुक नहीं चुना');
  stage.innerHTML = '<div class="editor-workspace" data-section="' + activeStep + '">' +
    '<div class="editor-windowbar"><span class="window-lights" aria-hidden="true"><i></i><i></i><i></i></span>' +
    '<span class="editor-project-name">' + esc(state.story?.title || uiText('Untitled story', 'बिना नाम की कहानी')) + '</span>' +
    '<span class="editor-project-state"><i></i>' + uiText('Local draft', 'लोकल ड्राफ़्ट') + '</span></div>' +
    '<div class="editor-heading"><div><span class="editor-kicker">' + uiText('STORY STUDIO', 'स्टोरी स्टूडियो') +
    ' <b>·</b> ' + String(activeStep + 1).padStart(2, '0') + ' / ' + String(steps.length).padStart(2, '0') +
    '</span><h1>' + esc(currentStep[0]) + '</h1></div><span class="editor-look-chip"><i></i>' + esc(activeStyle) + '</span></div>' +
    '<section class="editor-step" id="studio-section-' + activeStep + '" aria-label="' + esc(currentStep[0]) + '">' +
    (activeStep === 6 ? '<div id="story-content">' + body + '</div>' : body) + '</section>' +
    renderEditorTimeline() + '</div>';
  renderVideoPanel();
}
function renderPromptReview() {
  const review = state.promptReview;
  if (!review || review.input !== state.prompt.trim()) return '';
  return '<div class="prompt-readout"><div><span class="mini-label">' + esc(review.source || 'Local analysis') +
    '</span><p>' + esc(review.summary || '') + '</p></div>' +
    '<div><strong>Emotion & expression</strong><p>' + esc(review.emotionalArc || '') + '</p></div>' +
    (review.suggestions?.length ? '<div><strong>Suggestions · you decide</strong><ul>' + review.suggestions.map(item => '<li>' + esc(item) + '</li>').join('') + '</ul></div>' : '') +
    '<label class="field-label" for="review-prompt">Optional polished prompt</label>' +
    '<textarea id="review-prompt" rows="5" maxlength="4000">' + esc(review.polishedPrompt || state.prompt) + '</textarea>' +
    '<p class="field-hint">Your original stays in the prompt box above. Edit this version, then choose whether to apply it.</p>' +
    (review.notice ? '<p class="field-hint" role="status">' + esc(review.notice) + '</p>' : '') +
    '<div class="film-actions"><button class="primary" type="button" data-action="apply-prompt-polish">Apply this version</button>' +
    '<button class="subtle" type="button" data-action="dismiss-prompt-review">Keep original</button></div></div>';
}
async function reviewPrompt() {
  const prompt = state.prompt.trim();
  if (!prompt || promptReviewBusy) return;
  promptReviewBusy = true;
  state.promptReview = { ...analyzePrompt(prompt, textCast()), input: prompt };
  save();
  renderStage();
  if (!config.aiConfigured) {
    promptReviewBusy = false;
    renderStage();
    return;
  }
  try {
    const response = await request('/api/prompt-review', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, style: state.style, language: state.language, duration: state.duration,
        characters: textCast().filter(character => character.name.trim()), uiLanguage: state.uiLanguage }),
      signal: AbortSignal.timeout(22000),
    });
    const data = await response.json();
    if (!response.ok || !data.polishedPrompt) throw new Error(data.error || 'AI review is unavailable.');
    if (state.prompt.trim() === prompt) state.promptReview = { ...data, input: prompt };
  } catch {
    if (state.prompt.trim() === prompt && state.promptReview) {
      state.promptReview.notice = 'AI review is unavailable right now. This local read is based on words in your prompt.';
    }
  } finally {
    promptReviewBusy = false;
    save();
    if (state.step === 3) renderStage();
  }
}
function renderEditorTimeline() {
  if (state.story?.scenes?.length) {
    return '<div class="editor-timeline"><div class="editor-timeline-heading"><span>' +
      uiText('SCENE TIMELINE', 'सीन टाइमलाइन') + '</span><small>' + state.story.scenes.length + ' ' +
      uiText(state.story.scenes.length === 1 ? 'scene' : 'scenes', 'सीन') + ' · ' + state.duration + 's</small></div>' +
      '<div class="editor-scene-track">' + state.story.scenes.map((scene, i) =>
        '<button type="button" class="editor-scene-clip" data-jump-scene="' + i + '" aria-label="' +
        esc(uiText('Jump to scene ' + (i + 1), 'सीन ' + (i + 1) + ' पर जाएँ')) + '"><span>' +
        String(i + 1).padStart(2, '0') + '</span><strong>' + esc(scene.title) + '</strong><small>' +
        esc(scene.durationSeconds) + 's</small></button>').join('') + '</div></div>';
  }
  const progress = ((state.step + 1) / steps.length) * 100;
  return '<div class="editor-timeline editor-workflow"><div class="editor-timeline-heading"><span>' +
    uiText('STORY WORKFLOW', 'कहानी का क्रम') + '</span><small>' + String(state.step + 1).padStart(2, '0') +
    ' / ' + String(steps.length).padStart(2, '0') + '</small></div><div class="workflow-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    Math.round(progress) + '"><i style="width:' + progress + '%"></i></div></div>';
}
function renderStepContent() {
  switch (state.step) {
    case 0:
      stage.innerHTML =
        heading(
          '01 / 07 · Visual direction',
          'Choose an animation style',
          'How should your story look on screen? Select a visual direction to begin.'
        ) +
        '<div class="style-grid">' +
        styles.map(styleChoice).join('') +
        '</div>';
      break;
    case 1:
      stage.innerHTML =
        heading(
          '02 / 07 · Language',
          'What language should the characters speak?',
          'Choose the language for your story and dialogue.'
        ) +
        '<div class="option-grid">' +
        choice(
          'English',
          'English',
          'English story and dialogue',
          state.language === 'English'
        ) +
        choice(
          'Hindi',
          'हिंदी',
          'हिंदी में कहानी और संवाद',
          state.language === 'Hindi'
        ) +
        '</div>';
      break;
    case 2:
      stage.innerHTML =
        heading(
          '03 / 07 · Running time',
          'How long is your story?',
          'Choose a target duration for the scene plan.'
        ) +
        '<div class="option-grid">' +
        [
          [15, '15 seconds', 'A quick scene'],
          [30, '30 seconds', 'A short story'],
          [60, '1 minute', 'A fuller narrative'],
          [120, '2 minutes', 'A longer sequence'],
        ]
          .map(([value, title, desc]) =>
            choice(String(value), title, desc, state.duration === value)
          )
          .join('') +
        '</div>';
      break;
    case 3:
      stage.innerHTML =
        heading(
          '04 / 07 · Story brief',
          'Tell us your story idea',
          'Describe the world, the conflict and the ending if you have one in mind.'
        ) +
        '<div class="form-panel"><label class="field-label" for="prompt">Story prompt</label><textarea id="prompt" data-field="prompt" maxlength="4000" rows="6" placeholder="A young inventor finds a broken robot in a floating city. Together they try to restore its lights…">' +
        esc(state.prompt) +
        '</textarea>' +
        '<div class="inline-row"><span class="field-hint">You can write in Hindi or English.</span><button class="subtle" type="button" data-action="example">Use example</button>' +
        (state.originalPrompt && state.originalPrompt !== state.prompt ? '<button class="subtle" type="button" data-action="restore-original-prompt">Restore original prompt</button>' : '') + '</div></div>' +
        '<div class="form-panel director-panel"><div class="card-heading"><span class="avatar">✦</span><div><h3>Director’s read</h3><p class="field-hint">Understand the story, mood and motion before building scenes.</p></div></div>' +
        '<button class="secondary" type="button" data-action="analyze-prompt" ' +
        (!state.prompt.trim() || promptReviewBusy ? 'disabled' : '') + '>' +
        (promptReviewBusy ? '<span class="spinner"></span> Reading your idea…' : 'Analyze & suggest improvements') + '</button>' +
        renderPromptReview() + '</div>' +
        '<div class="form-panel"><label class="field-label" for="planning-mode">Scene planning</label>' +
        '<select id="planning-mode" data-field="planningMode"><option value="prompt" ' +
        (state.planningMode !== 'ai' ? 'selected' : '') + '>Follow my prompt · free, local</option>' +
        '<option value="ai" ' + (state.planningMode === 'ai' ? 'selected' : '') + '>AI-assisted story planning</option></select>' +
        '<p class="field-hint">Local planning keeps your wording and uses your written dialogue. AI planning can suggest new scenes and lines.</p></div>' +
        (state.planningMode === 'ai' ? '<div class="form-panel"><label class="check-line"><input type="checkbox" data-field="research" ' +
        (state.research ? 'checked' : '') +
        '><span><strong>Use online references</strong><span class="field-hint">Find background information for the story. Sources are shown in the review.</span></span></label>' +
        (state.research
          ? '<div class="field research-options"><label class="field-label" for="research-topic">Research topic (optional)</label><input id="research-topic" data-field="researchTopic" maxlength="250" value="' +
            esc(state.researchTopic) +
            '" placeholder="e.g. Himalayan mountain villages"><span class="field-hint">Leave blank to search using the story prompt.</span></div>' +
            (config.webSearchConfigured
              ? '<div class="field"><label class="field-label" for="research-mode">Reference source</label><select id="research-mode" data-field="researchMode"><option value="wiki" ' +
                (state.researchMode !== 'web' ? 'selected' : '') +
                '>Wikipedia</option><option value="web" ' +
                (state.researchMode === 'web' ? 'selected' : '') +
                '>Web search · API usage</option></select></div>'
              : '<p class="field-hint">Source · Wikipedia</p>')
          : '') +
        '</div>' : '');
      break;
    case 4:
      ensureCharacters();
      stage.innerHTML =
        heading(
          '05 / 07 · Cast',
          'Who is in the story?',
          'Set the number of characters and describe each one. Give every character a unique name.'
        ) +
        '<div class="form-panel"><span class="field-label">Number of characters</span><div class="chip-row">' +
        Array.from(
          { length: 6 },
          (_, i) =>
            '<button type="button" class="chip ' +
            (state.count === i + 1 ? 'selected' : '') +
            '" data-count="' +
            (i + 1) +
            '" aria-pressed="' +
            (state.count === i + 1) +
            '">' +
            (i + 1) +
            '</button>'
        ).join('') +
        '</div></div>' +
        cast()
          .map(
            (c, i) =>
              '<div class="form-panel"><div class="card-heading"><span class="avatar">' +
              (i + 1) +
              '</span><h3>Character ' +
              (i + 1) +
              '</h3></div>' +
              '<div class="field"><label class="field-label" for="name-' +
              i +
              '">Name</label><input id="name-' +
              i +
              '" data-character="' +
              i +
              '" data-key="name" maxlength="80" value="' +
              esc(c.name) +
              '" placeholder="e.g. Mira"></div>' +
              '<div class="field"><label class="field-label" for="desc-' +
              i +
              '">Appearance and personality</label><textarea id="desc-' +
              i +
              '" data-character="' +
              i +
              '" data-key="description" maxlength="500" rows="3" placeholder="Outfit, age, personality, distinctive features">' +
              esc(c.description) +
              '</textarea></div>' +
              '<div class="field"><label class="field-label" for="voice-' +
              i +
              '">Voice direction (optional)</label><input id="voice-' +
              i +
              '" data-character="' +
              i +
              '" data-key="voice" maxlength="150" value="' +
              esc(c.voice) +
              '" placeholder="e.g. warm, calm, youthful"></div>' +
              '<div class="field"><label class="field-label" for="reference-' +
              i +
              '">Character reference image (optional)</label>' +
              (c.referenceImage
                ? '<div class="reference-preview"><img src="' +
                  esc(c.referenceImage) +
                  '" alt="Character reference"><button type="button" class="subtle" data-action="remove-reference" data-index="' +
                  i +
                  '">Remove</button></div>'
                : '') +
              '<input type="file" id="reference-' +
              i +
              '" data-reference="' +
              i +
              '" accept="image/jpeg,image/png,image/webp"><span class="field-hint">Up to three images. Free animation uses the character description. Reference images are available to the paid video mode.</span></div></div>'          )
          .join('');
      break;
    case 5:
      stage.innerHTML =
        heading(
          '06 / 07 · Dialogue',
          'What should they say?',
          'Write lines for each character or leave the fields blank for suggested dialogue.'
        ) +
        cast()
          .map(
            (c, i) =>
              '<div class="form-panel"><div class="card-heading"><span class="avatar">' +
              esc(c.name.trim().slice(0, 1).toUpperCase() || i + 1) +
              '</span><h3>' +
              esc(c.name || 'Character ' + (i + 1)) +
              '</h3></div><label class="field-label" for="line-' +
              i +
              '">Dialogue</label>' +
              '<textarea id="line-' +
              i +
              '" data-character="' +
              i +
              '" data-key="dialogue" maxlength="1500" rows="3" placeholder="' +
              (state.language === 'Hindi'
                ? 'संवाद लिखें या खाली छोड़ें'
                : 'Write lines or leave blank') +
              '">' +
              esc(c.dialogue) +
              '</textarea></div>'
          )
          .join('') +
        '<p class="field-hint">Story generation creates a scene plan with dialogue and camera direction. Voice direction is saved with the cast.</p>';
      break;
    case 6:
      renderStory();
      break;
  }
}
function renderStory() {
  const target = document.querySelector('#story-content') || stage;
  if (!state.story || !Array.isArray(state.story.scenes)) {
    target.innerHTML = heading(
      '07 / 07 · Story review',
      'Your story plan',
      'Generate a story to see the scene plan.'
    );
    return;
  }
  const s = state.story;
  target.innerHTML =
    heading(
      '07 / 07 · Story review',
      'Your story plan',
      'Edit any scene or dialogue before exporting your plan.'
    ) +
    '<div class="summary-panel"><div class="mini-label">' +
    esc(state.result?.mode === 'Prompt-first · local'
      ? uiText('Prompt-first · local', 'प्रॉम्प्ट-फर्स्ट · लोकल')
      : state.result?.mode || uiText('Story draft', 'कहानी का ड्राफ़्ट')) +
    ' · ' +
    esc(uiText(state.language, state.language === 'Hindi' ? 'हिंदी' : 'अंग्रेज़ी')) +
    '</div><h2 contenteditable="true" data-edit="title" aria-label="Story title">' +
    esc(s.title) +
    '</h2>' +
    '<p contenteditable="true" data-edit="synopsis" aria-label="Synopsis">' +
    esc(s.synopsis) +
    '</p></div>' +
    (state.result?.warning
      ? '<p class="field-hint">' + esc(state.result.warning) + '</p>'
      : '') +
    '<section class="continuity-board"><div class="continuity-head"><div><span class="mini-label">CHARACTER BIBLE</span><p>Visual references carried through the story</p></div><span class="continuity-count">' +
    cast().length + ' ' + uiText(cast().length === 1 ? 'character' : 'characters', 'किरदार') +
    '</span></div><div class="continuity-cast">' + cast().map(character =>
      '<article class="continuity-character"><strong>' + esc(character.name) +
      '</strong><span>' + esc(character.description || 'Add a visual description in Characters') +
      '</span>' + (character.voice ? '<small>Voice · ' + esc(character.voice) + '</small>' : '') +
      '</article>').join('') + '</div></section>' +
    '<nav class="story-timeline" aria-label="Scene timeline">' + s.scenes.map((scene, i) =>
      '<button type="button" class="timeline-stop" data-jump-scene="' + i +
      '" aria-label="' + uiText('Jump to scene ' + (i + 1), 'सीन ' + (i + 1) + ' पर जाएँ') + '"><span class="timeline-index">' +
      String(i + 1).padStart(2, '0') + '</span><span class="timeline-title">' +
      esc(scene.title) + '</span><span class="timeline-track"><i style="--segment:' +
      Math.max(18, Math.min(100, scene.durationSeconds / state.duration * 100)) +
      '%"></i></span><small>' + esc(scene.durationSeconds) + uiText('s', 'सेकंड') + '</small></button>'
    ).join('') + '</nav>' +
    s.scenes
      .map(
        (scene, i) =>
          '<article class="scene-card" id="scene-card-' + i + '" tabindex="-1"><div class="inline-row"><span class="mini-label">Scene ' +
          String(i + 1).padStart(2, '0') +
          ' · ' +
          esc(scene.durationSeconds) +
          ' sec</span>' +
          (config.aiConfigured
            ? '<button type="button" class="subtle small-button" data-action="revise" data-index="' +
              i +
              '">Revise with AI</button>'
            : '') +
          '</div><h3 contenteditable="true" data-edit="scene-title" data-index="' +
          i +
          '">' +
          esc(scene.title) +
          '</h3><div class="field"><span class="field-label">Visual direction</span><p contenteditable="true" data-edit="visual" data-index="' +
          i +
          '">' +
          esc(scene.visual) +
          '</p></div><div class="field camera-field"><span class="field-label">Camera direction · optional</span>' +
          cameraControl(scene, i) + '</div><div class="field"><span class="field-label">Dialogue</span>' +
          (scene.dialogue || [])
            .map(
              (d, j) =>
                '<p><strong>' +
                esc(d.character) +
                '</strong> · <span contenteditable="true" data-edit="line" data-index="' +
                i +
                '" data-line="' +
                j +
                '">' +
                esc(d.line) +
                '</span></p>'
            )
            .join('') +
          '</div><div class="field"><span class="field-label">Sound</span>' +
          '<p contenteditable="true" data-edit="sound" data-index="' +
          i +
          '">' +
          esc(scene.sound) +
          '</p></div></article>'
      )
      .join('') +
    (state.result?.sources?.length
      ? '<div class="form-panel"><h3>Online references</h3><ul class="source-list">' +
        state.result.sources
          .filter(s => safeLink(s.url))
          .map(
            s =>
              '<li><a href="' +
              safeLink(s.url) +
              '" target="_blank" rel="noopener noreferrer">' +
              esc(s.title) +
              '</a> <span class="field-hint">' +
              esc(s.source || 'Source') +
              '</span>' +
              (s.extract ? '<p>' + esc(s.extract) + '</p>' : '') +
              '</li>'
          )
          .join('') +
        '</ul></div>'
      : '') +
    '<section id="video-panel" class="form-panel video-panel"></section>' +
    '<section id="film-output"></section>';
  renderVideoPanel();
}
function clipCount() {
  return (state.story?.scenes || []).reduce(
    (sum, scene) => sum + Math.ceil(scene.durationSeconds / (state.renderMode === 'gpu' ? 5 : 15)),
    0
  );
}
function markVideoStale() {
  if (state.videoJob) state.videoJob.stale = true;
}
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-check-video]');
  if (!button) return;
  const result = document.querySelector('#video-check-result');
  button.disabled = true;
  result.textContent = 'Checking Gemini connection…';
  try {
    const response = await request('/api/video-check');
    const data = await response.json();
    result.textContent = data.message || data.error || 'The connection check could not finish.';
  } catch {
    result.textContent = 'The connection check could not finish. Please try again.';
  } finally {
    button.disabled = false;
  }
});

function renderVideoPanel() { production.render(); }
function clipEndpoint(job) { return job.provider === 'gpu' ? '/api/wan/clips' : '/api/clips'; }
async function startClip(job) {
  job.phase = 'starting';
  job.message =
    'Requesting clip ' + (job.ids.length + 1) + ' of ' + job.total + '.';
  save();
  renderVideoPanel();
  try {
    const response = await request(clipEndpoint(job), {
      method: 'POST',
      body: JSON.stringify({
        ...job.input,
        consent: true,
        index: job.ids.length,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.id)
      throw new Error(
        data.error || 'The provider did not confirm the request.'
      );
    job.ids.push(data.id);
    job.phase = 'polling';
    job.message =
      'Generating clip ' + job.ids.length + ' of ' + job.total + '.';
  } catch (error) {
    job.status = 'failed';
    job.phase = 'stopped';
    job.message =
      (error.message || 'Request interrupted.') +
      ' Check the provider before retrying.';
  }
  save();
  renderVideoPanel();
}
function pollVideo() {
  clearTimeout(pollTimer);
  const job = state.videoJob;
  if (!job || job.status !== 'running') return;
  if (job.phase === 'starting') {
    job.status = 'failed';
    job.message =
      'The last request was not confirmed. Check the provider before retrying.';
    save();
    renderVideoPanel();
    return;
  }
  pollTimer = setTimeout(async () => {
    if (state.videoJob !== job || job.status !== 'running') return;
    try {
      const id = job.ids[job.urls.length];
      if (!id) {
        job.status = 'failed';
        job.message = 'The clip request was not confirmed.';
      } else {
        const response = await request(clipEndpoint(job) + '/' + encodeURIComponent(id));
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.error || 'Could not check the clip.');
        if (result.status === 'failed') {
          job.status = 'failed';
          job.message = result.message || 'The video provider stopped this clip.';
        } else if (result.status === 'complete' && result.url) {
          job.urls.push(result.url);
          if (job.urls.length === job.total) {
            job.status = 'complete';
            job.message = 'All clips are ready.';
          } else {
            await startClip(job);
          }
        }
      }
    } catch (error) {
      job.message =
        'Checking the provider again shortly. ' + (error.message || '');
    }
    save();
    renderVideoPanel();
    pollVideo();
  }, 7000);
}
async function beginVideo() {
  const dialog = document.querySelector('#video-dialog');
  const submit = document.querySelector('#confirm-video');
  if (submit.disabled || !state.story) return;
  submit.disabled = true;
  const job = {
    status: 'running',
    provider: state.renderMode === 'gpu' ? 'gpu' : 'gemini',
    phase: 'starting',
    total: clipCount(),
    ids: [],
    urls: [],
    message: 'Starting the first clip.',
    input: structuredClone({
      style: state.style,
      language: state.language,
      characters: cast(),
      story: state.story,
      music: { preset: state.musicPreset || 'none', volume: Number(state.musicVolume ?? 0.2) },
    }),
  };
  state.videoJob = job;
  save();
  dialog.close();
  renderVideoPanel();
  await startClip(job);
  submit.disabled = false;
  pollVideo();
}
async function refreshClips(job) {
  for (let i = 0; i < job.urls.length; i++) {
    const response = await request(
      clipEndpoint(job) + '/' + encodeURIComponent(job.ids[i])
    );
    const data = await response.json();
    if (!response.ok || !data.url)
      throw new Error(data.error || 'Could not refresh the clip.');
    job.urls[i] = data.url;
  }
  save();
}
async function combineClips(job) {
  await refreshClips(job);
  return combineFilm(job.urls, message => {
    const status = document.querySelector('#combine-status');
    if (status) status.textContent = message;
  });
}
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-video-action]');
  if (!button || !state.videoJob) return;
  const status = document.querySelector('#combine-status');
  button.disabled = true;
  try {
    if (button.dataset.videoAction === 'refresh') {
      await refreshClips(state.videoJob);
      renderVideoPanel();
    } else {
      status.textContent = 'Combining clips. Keep this tab open.';
      const blob = await combineClips(state.videoJob);
      await saveFilm(blob, state.videoJob.input, state.videoJob.provider === 'gpu' ? 'Own GPU · Wan' : 'Gemini AI video');
      status.textContent = 'Playable film is ready.';
    }
  } catch (error) {
    if (status)
      status.textContent = error.message || 'Could not combine clips.';
  } finally {
    button.disabled = false;
  }
});

async function reviseScene() {
  const dialog = document.querySelector('#revision-dialog');
  const submit = document.querySelector('#confirm-revision');
  const error = document.querySelector('#revision-error');
  const direction = document.querySelector('#revision-direction').value.trim();
  if (!direction || revisionIndex < 0 || submit.disabled) return;
  submit.disabled = true;
  error.textContent = '';
  try {
    const response = await request('/api/scene', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        story: state.story,
        index: revisionIndex,
        language: state.language,
        characters: textCast(),
        uiLanguage: state.uiLanguage,
        direction,
      }),
      signal: AbortSignal.timeout(90000),
    });
    const data = await response.json();
    if (!response.ok || !data.scene)
      throw new Error(data.error || 'Could not revise the scene.');
    state.story.scenes[revisionIndex] = data.scene;
    markVideoStale();
    save();
    dialog.close();
    renderStory();
  } catch (err) {
    error.textContent = err.message || 'Could not revise the scene.';
  } finally {
    submit.disabled = false;
  }
}
function renderFooter() {
  const ready = [0, 1, 2, 3, 4, 5].every(valid);
  const stepReady = valid(state.step);
  const action = state.story
    ? state.step === 6 ? 'open-render' : state.step === 5 ? 'review-story' : 'next-step'
    : state.step === 5 ? 'generate-story' : 'next-step';
  const hindiSteps = ['एनिमेशन लुक', 'भाषा', 'अवधि', 'कहानी का आइडिया', 'किरदार', 'संवाद', 'कहानी की समीक्षा'];
  const label = busy
    ? '<span class="spinner"></span> ' + uiText('Generating…', 'बन रही है…')
    : action === 'next-step'
      ? icon('arrow') + ' ' + uiText('Next: ' + steps[state.step + 1][0], 'आगे: ' + hindiSteps[state.step + 1])
      : action === 'review-story'
        ? icon('arrow') + ' ' + uiText('Review story', 'कहानी देखें')
        : action === 'open-render'
          ? icon('arrow') + ' ' + uiText('Open render controls', 'रेंडर सेटिंग खोलें')
          : icon('spark') + ' ' + uiText('Generate story', 'कहानी बनाएँ');
  const note = ready
    ? uiText('All story details are ready', 'कहानी की जानकारी तैयार है')
    : stepReady
      ? uiText('Step complete · continue when ready', 'यह चरण पूरा है · आगे बढ़ें')
      : uiText('Complete this step to continue', 'आगे बढ़ने के लिए यह चरण पूरा करें');
  footer.innerHTML =
    '<div class="footer-left"><span class="footer-note">' +
    note +
    '</span></div><div class="footer-right">' +
    (state.story ? '<button type="button" class="secondary" data-action="export">' + icon('download') + ' Export plan</button>' : '') +
    '<button type="button" class="primary" data-action="' + action + '" ' +
    (busy || (action === 'next-step' && !stepReady) || (action === 'generate-story' && !ready) || (action === 'open-render' && !state.story) ? 'disabled' : '') + '>' + label + '</button>' +
    '</div>';
  localize(footer);
}
function showMessage(text) {
  errorText = text;
  message.textContent = text;
  message.hidden = !text;
}
const orbitCopy = [
  ['Choose a visual world', 'Start with a look that feels right for your story.', 'कहानी का लुक चुनें', 'अपनी कहानी के लिए सही अंदाज़ से शुरू करें।'],
  ['Set the voice', 'Pick the language your characters will use.', 'कहानी की भाषा चुनें', 'किरदार किस भाषा में बोलेंगे, चुनें।'],
  ['Find the rhythm', 'Choose a length that gives each moment room.', 'कहानी की अवधि चुनें', 'हर पल के लिए सही अवधि चुनें।'],
  ['Write the first spark', 'Tell the story in your own words. Hindi and English can mix.', 'कहानी का आइडिया लिखें', 'अपनी भाषा में बताएं। हिंदी और अंग्रेज़ी मिला सकते हैं।'],
  ['Meet the cast', 'Give each character a name, look and voice.', 'किरदारों से मिलें', 'हर किरदार का नाम, हुलिया और आवाज़ तय करें।'],
  ['Give them a voice', 'Write the lines you want to hear in the film.', 'किरदारों को आवाज़ दें', 'वीडियो में सुनाई देने वाले संवाद लिखें।'],
  ['Direct the scenes', 'Review the storyboard and refine the details.', 'सीन को आकार दें', 'स्टोरीबोर्ड देखें और बारीकियाँ सुधारें।'],
];
function syncOrbit() {
  const frame = document.querySelector('#story-orbit');
  const fill = document.querySelector('#orbit-fill');
  if (!frame || !fill) return;
  const sections = Array.from(document.querySelectorAll('[data-section]'));
  if (sections.length) {
    const focusLine = window.innerHeight * .36;
    let active = sections.find(section => {
      const rect = section.getBoundingClientRect();
      return rect.top <= focusLine && rect.bottom > focusLine;
    });
    if (!active) active = sections.reduce((nearest, section) => {
      const rect = section.getBoundingClientRect();
      const distance = Math.abs(rect.top - focusLine);
      return distance < nearest.distance ? { section, distance } : nearest;
    }, { section: sections[0], distance: Infinity }).section;
    const activeStep = Number(active.dataset.section);
    if (Number.isInteger(activeStep) && activeStep !== state.step) {
      state.step = activeStep;
      renderNav();
      document.querySelector('#crumb-current').textContent = steps[activeStep][0];
    }
  }
  const stepProgress = state.step / (steps.length - 1);
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const scrollProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
  const progress = Math.max(stepProgress, scrollProgress * 0.82 + stepProgress * 0.18);
  const rotation = Math.round((progress * 360 + stepProgress * 24) % 360);
  frame.style.setProperty('--story-rotation', rotation + 'deg');
  document.documentElement.style.setProperty('--story-progress', progress * 100 + '%');
  document.documentElement.style.setProperty('--hero-parallax', Math.min(window.scrollY, 420) + 'px');
  document.documentElement.dataset.look = state.style || 'stylized';
  const preview = styles.find(item => item.id === state.style) || styles[0];
  const previewImage = document.querySelector('#orbit-image');
  if (previewImage && previewImage.getAttribute('src') !== preview.preview)
    previewImage.setAttribute('src', preview.preview);
  document.querySelector('#orbit-percent').textContent = String(Math.round(progress * 100)).padStart(2, '0') + '%';
  document.querySelector('#orbit-step-count').textContent = uiText(
    String(state.step + 1).padStart(2, '0') + ' / 07 · STORY',
    String(state.step + 1).padStart(2, '0') + ' / 07 · कहानी'
  );
  document.querySelector('#orbit-step-title').textContent = uiText(orbitCopy[state.step][0], orbitCopy[state.step][2]);
  document.querySelector('#orbit-caption').textContent = uiText(orbitCopy[state.step][1], orbitCopy[state.step][3]);
}
let revealObserver;
function watchSections() {
  revealObserver?.disconnect();
  const sections = document.querySelectorAll('.studio-section');
  if (!('IntersectionObserver' in window)) {
    sections.forEach(section => section.classList.add('revealed'));
    return;
  }
  revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        revealObserver.unobserve(entry.target);
      }
    }
  }, { threshold: .08, rootMargin: '0px 0px -5% 0px' });
  sections.forEach(section => revealObserver.observe(section));
}
let orbitFrame = 0;
window.addEventListener('scroll', () => {
  if (orbitFrame) return;
  orbitFrame = requestAnimationFrame(() => { orbitFrame = 0; syncOrbit(); });
}, { passive: true });
window.addEventListener('resize', syncOrbit, { passive: true });
function render() {
  renderNav();
  renderStage();
  renderFooter();
  showMessage(errorText);
  setUILanguage(state.uiLanguage);
  const engineStatus = document.querySelector('#engine-status');
  if (engineStatus) engineStatus.textContent = config.aiConfigured
    ? uiText('AI story engine connected', 'AI कहानी सहायक जुड़ा है')
    : uiText('Story planner · AI key optional', 'कहानी सहायक · AI key ज़रूरी नहीं');
  syncOrbit();
  localize(document);
}
function go(step) {
  state.step = step;
  errorText = '';
  showMessage('');
  save();
  render();
  document.querySelector('#studio-section-' + step)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function invalidate() {
  state.story = null;
  state.result = null;
  markVideoStale();
}
function usePromptPlan(warning = '') {
  state.story = makePromptStory({ prompt: state.prompt, duration: state.duration, characters: textCast() });
  state.result = { mode: 'Prompt-first · local', sources: [], warning };
  markVideoStale();
  busy = false;
  stage.inert = false;
  render();
  go(6);
}
async function generate() {
  if (busy || ![0, 1, 2, 3, 4, 5].every(valid)) return;
  if (state.planningMode !== 'ai') { usePromptPlan(); return; }
  busy = true;
  stage.inert = true;
  showMessage('');
  renderNav();
  renderFooter();
  try {
    const response = await request('/api/story', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        style: state.style,
        language: state.language,
        duration: state.duration,
        prompt: state.prompt,
        research: state.research,
        researchTopic: state.researchTopic,
        researchMode: config.webSearchConfigured ? state.researchMode : 'wiki',
        characters: textCast(),
        uiLanguage: state.uiLanguage,
      }),
      signal: AbortSignal.timeout(180000),
    });
    const data = await response.json();
    if (!response.ok || !data.story || !Array.isArray(data.story.scenes))
      throw new Error(data.error || 'Could not generate the story.');
    state.story = data.story;
    state.result = {
      mode: data.mode,
      sources: data.sources || [],
      warning: data.warning || '',
    };
    markVideoStale();
    busy = false;
    stage.inert = false;
    render();
    go(6);
  } catch (error) {
    const detail = error instanceof Error && error.message ? error.message : '';
    const warning = state.uiLanguage === 'hi'
      ? 'AI कहानी सहायक से जवाब नहीं मिला' + (detail ? ' (' + detail + ')' : '') + '। आपका आइडिया और लिखे संवाद सुरक्षित रखते हुए मुफ़्त लोकल स्टोरीबोर्ड बनाया है।'
      : 'AI story planning did not finish' + (detail ? ' (' + detail + ')' : '') + '. A free local storyboard was made from your prompt and written dialogue.';
    usePromptPlan(warning);
  }
}
function exportPlan() {
  const plan = {
    project: 'Kathaverse',
    style: styles.find(s => s.id === state.style)?.title,
    language: state.language,
    duration: state.duration,
    prompt: state.prompt,
    characters: textCast(),    ...state.result,
    story: state.story,
  };
  const blob = new Blob([JSON.stringify(plan, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'kathaverse-story-plan.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.uiLanguage) {
    state.uiLanguage = button.dataset.uiLanguage === 'hi' ? 'hi' : 'en';
    setUILanguage(state.uiLanguage);
    save();
    render();
    return;
  }
  if (busy) return;
  if (button.hasAttribute('data-close-dialog')) {
    button.closest('dialog')?.close();
    return;
  }
  if (button.dataset.step !== undefined) {
    const step = Number(button.dataset.step);
    if (Number.isInteger(step) && step >= 0 && step < steps.length) go(step);
    return;
  }
  if (button.dataset.jumpScene !== undefined) {
    document.querySelector('#scene-card-' + Number(button.dataset.jumpScene))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  if (button.dataset.unlockStyle) {
    showStyleUnlock(button.dataset.unlockStyle);
    return;
  }
  if (button.dataset.choice !== undefined) {
    const value = button.dataset.choice;
    const section = Number(button.closest('[data-section]')?.dataset.section);
    if (section === 0) state.style = value;
    if (section === 1) state.language = value;
    if (section === 2) state.duration = Number(value);
    state.promptReview = null;
    invalidate();
    save();
    render();
    return;
  }
  if (button.dataset.count !== undefined) {
    state.count = Number(button.dataset.count);
    state.promptReview = null;
    ensureCharacters();
    invalidate();
    save();
    render();
    return;
  }
  switch (button.dataset.action) {
    case 'next-step':
      if (!valid(state.step)) {
        showMessage(uiText('Complete this step before continuing.', 'आगे बढ़ने से पहले यह चरण पूरा करें।'));
        return;
      }
      go(Math.min(state.step + 1, 5));
      break;
    case 'review-story':
      if (state.story) go(6);
      break;
    case 'generate-story': {
      if (state.step !== 5) {
        go(5);
        return;
      }
      const missing = [0, 1, 2, 3, 4, 5].find(index => !valid(index));
      if (missing !== undefined) {
        showMessage(uiText('Complete the highlighted story details first.', 'पहले कहानी की ज़रूरी जानकारी पूरी करें।'));
        go(missing);
        return;
      }
      generate();
      break;
    }
    case 'open-render':
      if (!state.story) return;
      document.querySelector('#video-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      break;
    case 'example':
      state.prompt =
        'A young inventor finds a broken robot in a floating city. Together they try to restore the city’s lights before sunrise.';
      state.originalPrompt = '';
      state.promptReview = null;
      invalidate();
      save();
      render();
      document.querySelector('#prompt')?.focus();
      break;
    case 'analyze-prompt':
      reviewPrompt();
      break;
    case 'apply-prompt-polish': {
      const polished = document.querySelector('#review-prompt')?.value.trim();
      if (!polished) return;
      state.originalPrompt = state.prompt;
      state.prompt = polished;
      state.promptReview = null;
      invalidate();
      save();
      renderStage();
      renderFooter();
      document.querySelector('#prompt')?.focus();
      break;
    }
    case 'restore-original-prompt':
      state.prompt = state.originalPrompt;
      state.promptReview = null;
      invalidate();
      save();
      renderStage();
      renderFooter();
      document.querySelector('#prompt')?.focus();
      break;
    case 'dismiss-prompt-review':
      state.promptReview = null;
      save();
      renderStage();
      break;
    case 'export':
      exportPlan();
      break;
    case 'remove-reference': {
      const c = state.characters[Number(button.dataset.index)];
      if (c) {
        c.referenceImage = '';
        markVideoStale();
        save();
        renderStage();
      }
      break;
    }
    case 'revise':
      revisionIndex = Number(button.dataset.index);
      document.querySelector('#revision-direction').value = '';
      document.querySelector('#revision-error').textContent = '';
      document.querySelector('#revision-dialog').showModal();
      break;
    case 'render-video': {
      const refs = cast().filter(c => c.referenceImage).length;
      document.querySelector('#video-details').textContent = state.renderMode === 'gpu'
        ? 'This will run ' + clipCount() + ' clips on your GPU. Rendering can take a long time. Character reference images are not sent to this worker.'
        : 'This will request ' +
        clipCount() +
        ' clip' +
        (clipCount() === 1 ? '' : 's') +
        ' from the video provider. API charges may apply.' +
        (refs
          ? ' Your ' +
            refs +
            ' character reference image' +
            (refs === 1 ? '' : 's') +
            ' will be sent with each clip.'
          : '');
      document.querySelector('#video-error').textContent = '';
      document.querySelector('#video-dialog').showModal();
      break;
    }
  }
});
document.addEventListener('input', event => {
  const el = event.target;
  if (el.dataset.field === 'prompt') {
    state.prompt = el.value;
    state.promptReview = null;
    invalidate();
  } else if (el.dataset.field === 'research') {
    state.research = el.checked;
    invalidate();
    render();
  } else if (el.dataset.field === 'planningMode') {
    state.planningMode = el.value === 'ai' ? 'ai' : 'prompt';
    invalidate();
    render();
  } else if (
    el.dataset.field === 'researchTopic' ||
    el.dataset.field === 'researchMode'
  ) {
    state[el.dataset.field] = el.value;
    invalidate();
  } else if (el.dataset.character !== undefined) {
    const c = state.characters[Number(el.dataset.character)];
    if (
      c &&
      ['name', 'description', 'voice', 'dialogue'].includes(el.dataset.key)
    ) {
      c[el.dataset.key] = el.value;
      state.promptReview = null;
      invalidate();
    }
  } else if (el.dataset.edit && state.story) {
    const wasStale = state.videoJob?.stale;
    markVideoStale();
    if (state.videoJob && !wasStale) renderVideoPanel();
    const scene = state.story.scenes[Number(el.dataset.index)];
    const value = el.innerText.trim();
    if (el.dataset.edit === 'title' || el.dataset.edit === 'synopsis')
      state.story[el.dataset.edit] = value;
    else if (scene && el.dataset.edit === 'scene-title') {
      scene.title = value;
      const timelineTitle = document.querySelector('.editor-scene-clip[data-jump-scene="' + Number(el.dataset.index) + '"] strong');
      if (timelineTitle) timelineTitle.textContent = value;
    }
    else if (scene && el.dataset.edit === 'line')
      scene.dialogue[Number(el.dataset.line)].line = value;
    else if (scene && ['visual', 'camera', 'sound'].includes(el.dataset.edit))
      scene[el.dataset.edit] = value;
  } else return;
  save();
  renderNav();
  renderFooter();
});
document.addEventListener('change', async event => {
  const el = event.target;
  if (el.matches('[data-edit="camera"]')) {
    const scene = state.story?.scenes[Number(el.dataset.index)];
    if (scene) {
      scene.camera = el.value;
      markVideoStale();
      save();
      renderVideoPanel();
    }
    return;
  }
  if (el.dataset.reference === undefined || !el.files?.[0]) return;
  const index = Number(el.dataset.reference);
  const character = state.characters[index];
  const file = el.files[0];
  el.value = '';
  if (!character) return;
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 12000000
  ) {
    showMessage('Choose a JPEG, PNG or WebP image smaller than 12 MB.');
    return;
  }
  if (
    !character.referenceImage &&
    cast().filter(c => c.referenceImage).length >= 3
  ) {
    showMessage(
      'A video can use up to three reference images. Remove one first.'
    );
    return;
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas
      .getContext('2d')
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let data = canvas.toDataURL('image/jpeg', 0.82);
    if (data.length > 220000) data = canvas.toDataURL('image/jpeg', 0.55);
    if (data.length > 220000) throw new Error('Image is too large.');
    character.referenceImage = data;
    markVideoStale();
    save();
    showMessage('');
    if (state.step === 4) render();
  } catch {
    showMessage('This image could not be processed. Try a smaller image.');
  } finally {
    bitmap?.close();
  }
});
document.querySelector('#confirm-video').addEventListener('click', beginVideo);
document
  .querySelector('#confirm-revision')
  .addEventListener('click', reviseScene);
document.querySelector('#reset-button').innerHTML = icon('reset');
document
  .querySelector('#reset-button')
  .addEventListener('click', () =>
    document.querySelector('#reset-dialog').showModal()  );
document.querySelector('#reset-dialog').addEventListener('close', event => {
  if (event.target.returnValue === 'reset') {
    clearTimeout(pollTimer);
    production.cancel();
    state = initial();
    save();
    render();
    window.scrollTo(0, 0);
  }
  event.target.returnValue = '';
});
request('/api/config')
  .then(r => r.json())
  .then(data => {
    config = { ...config, ...data };
    document.querySelector('#engine-status').textContent = config.aiConfigured
      ? uiText('AI story engine connected', 'AI कहानी सहायक जुड़ा है')
      : uiText('Story planner · AI key optional', 'कहानी सहायक · AI key ज़रूरी नहीं');
    render();
  })
  .catch(() => {
    document.querySelector('#engine-status').textContent =
      uiText('Story engine unavailable', 'कहानी सहायक उपलब्ध नहीं है');
  });
document.querySelector('#brand-name').textContent = 'Kathaverse';
document.title = 'Kathaverse Studio | Story and Animation Maker';
render();
pollVideo();


openSharedFilm();
