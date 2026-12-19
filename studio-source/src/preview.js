import { drawFrame } from './animation.js';
import { planStory } from './scene-plan.js';
import { localize, uiText } from './language.js';

export function openStoryboard(project) {
  const scenes = project.story.scenes;
  if (!scenes.length) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'storyboard-dialog';
  dialog.innerHTML = '<div class="storyboard-head"><div><div class="mini-label">' + uiText('Free animation','मुफ़्त ऐनिमेशन') + '</div>' +
    '<h2>' + uiText('Storyboard preview','स्टोरीबोर्ड प्रीव्यू') + '</h2></div><button type="button" class="subtle" data-close>' + uiText('Close','बंद करें') + '</button></div>' +
    '<canvas width="960" height="540" aria-label="Animated scene preview"></canvas>' +
    '<div class="storyboard-controls"><label>' + uiText('Scene','सीन') + ' <select data-scene></select></label>' +
    '<button type="button" class="secondary" data-play>' + uiText('Play','चलाएँ') + '</button>' +
    '<label class="storyboard-time">' + uiText('Time','समय') + ' <input type="range" min="0" step="0.05" data-time></label></div>' +
    '<p class="field-hint" data-description></p><p class="field-hint" data-recognized></p>' +
    '<p class="field-hint">' + uiText('This preview uses the same illustrated renderer as the free video. Complex details and reference photos may not be reproduced.', 'यह प्रीव्यू मुफ़्त वीडियो वाले ही चित्र-आधारित renderer का इस्तेमाल करता है। बहुत बारीकियाँ और reference photos हूबहू न दिखें।') + '</p>';
  document.body.append(dialog);
  const canvas = dialog.querySelector('canvas'), ctx = canvas.getContext('2d');
  const select = dialog.querySelector('[data-scene]'), slider = dialog.querySelector('[data-time]');
  const play = dialog.querySelector('[data-play]'), description = dialog.querySelector('[data-description]');
  const plans = planStory(scenes, project.characters || []);
  scenes.forEach((scene, i) => {
    const option = document.createElement('option'); option.value = String(i);
    option.textContent = (i+1) + ' · ' + scene.title; select.append(option);
  });
  let index = 0, time = 0, running = false, frame = 0, last = 0;
  function paint() {
    drawFrame(ctx, project, index, time, scenes[index].durationSeconds, canvas.width, canvas.height);
    slider.value = String(time);
  }
  function stop() { running = false; cancelAnimationFrame(frame); play.textContent = uiText('Play','चलाएँ'); }
  function selectScene(i) {
    stop(); index = i; time = 0; select.value = String(i);
    slider.max = String(scenes[i].durationSeconds); description.textContent = scenes[i].visual;
    const plan = plans[i], kinds = [...new Set(plan.entities.map(e => e.kind))];
    dialog.querySelector('[data-recognized]').textContent = 'Illustrated setting · ' + plan.environment +
      ' | Subjects · ' + (kinds.join(', ') || 'No supported subjects detected');
    paint();
  }
  function tick(now) {
    if (!running) return;
    if (now - last >= 40) {
      time += Math.min(.15, (now-last)/1000); last = now;
      if (time >= scenes[index].durationSeconds) { time = scenes[index].durationSeconds; paint(); stop(); return; }
      paint();
    }
    frame = requestAnimationFrame(tick);
  }
  select.addEventListener('change', () => selectScene(Number(select.value)));
  slider.addEventListener('input', () => { stop(); time = Number(slider.value); paint(); });
  play.addEventListener('click', () => {
    if (running) return stop();
    if (time >= scenes[index].durationSeconds) time = 0;
    running = true; last = performance.now(); play.textContent = uiText('Pause','रोकें'); frame = requestAnimationFrame(tick);
  });
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { stop(); dialog.remove(); }, { once: true });
  selectScene(0); dialog.showModal(); localize(dialog);
}
