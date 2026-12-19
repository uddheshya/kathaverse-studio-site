import test from 'node:test';
import assert from 'node:assert/strict';
import { makePromptStory, planScene, planStory } from '../src/scene-plan.js';
import { soundKind, ambientBuffer } from '../src/scene-sound.js';

const scene = visual => ({ visual, title: 'Shot', camera: 'Wide shot', durationSeconds: 5, dialogue: [] });

test('local planning preserves requested content, timing and dialogue', () => {
  const story = makePromptStory({ duration: 30, prompt: 'A red cat runs in a forest. Then a blue bird flies.',
    characters: [{ name: 'Mira', dialogue: 'Hello. Welcome.' }] });
  assert.equal(story.scenes.reduce((n, s) => n + s.durationSeconds, 0), 30);
  assert.match(story.scenes[0].visual, /red cat/);
  assert.match(story.scenes[1].visual, /blue bird/);
  assert.deepEqual(story.scenes.flatMap(s => s.dialogue).map(d => d.line), ['Hello.', 'Welcome.']);
  assert.ok(makePromptStory({ duration: 120, prompt: 'A city at night', characters: [] }).scenes.every(s => s.durationSeconds <= 60));
});
test('prompt-first planning does not invent camera moves', () => {
  const story = makePromptStory({ duration: 30, prompt: 'A red cat crosses the garden. Then a blue bird lands.' });
  assert.ok(story.scenes.every(s => s.camera === ''));
  const directed = makePromptStory({ duration: 30, prompt: 'Wide shot of a red cat. Then a blue bird.' });
  assert.equal(directed.scenes[0].camera, 'Wide shot');
  assert.equal(directed.scenes[1].camera, '');
});
test('subject color, movement and held objects follow the scene', () => {
  const plan = planScene(scene('Mira walks holding a red book in a forest'), [{ name: 'Mira', description: 'A young inventor' }]);
  assert.equal(plan.environment, 'forest');
  assert.equal(plan.entities[0].action, 'walk');
  assert.equal(plan.entities[0].x, .5);
  assert.equal(plan.entities[1].color, '#df5148');
  assert.equal(plan.entities[1].heldBy, 0);
  assert.equal(plan.entities[1].action, 'still');
});
test('Hindi subjects, weather and color are recognized', () => {
  const plan = planScene(scene('बारिश में लाल बिल्ली जंगल में चलती है'));
  assert.equal(plan.environment, 'forest');
  assert.equal(plan.rain, true);
  assert.equal(plan.entities[0].kind, 'cat');
  assert.equal(plan.entities[0].color, '#df5148');
});
test('Hinglish characters, movement and color are recognized', () => {
  const plan = planScene(scene('Ek laal billi bhaagti hai aur neeli chidiya ghoomti hai'));
  assert.equal(plan.entities[0].kind, 'cat');
  assert.equal(plan.entities[0].color, '#df5148');
  assert.equal(plan.entities[0].action, 'run');
  assert.equal(plan.entities[1].kind, 'bird');
  assert.equal(plan.entities[1].color, '#4586d6');
  assert.equal(plan.entities[1].action, 'spin');
});
test('scene continuity retains the setting and a pronoun subject', () => {
  const plans = planStory([scene('A red car drives through the city'), scene('Then it stops at a house')]);
  assert.equal(plans[1].environment, 'city');
  assert.equal(plans[1].entities[0].kind, 'car');
  assert.equal(plans[1].entities[0].action, 'stop');
});
test('objects do not inherit another subject’s action', () => {
  const plan = planScene(scene('A cat jumps over a blue ball'));
  assert.equal(plan.entities.find(e => e.kind === 'cat').action, 'jump');
  assert.equal(plan.entities.find(e => e.kind === 'ball').action, 'still');
});
test('human action sequences are timed and stairs get a climb path', () => {
  const plan = planScene(scene('A man climbs the stairs, waves, then sits down'));
  const person = plan.entities.find(e => e.kind === 'person');
  assert.equal(plan.environment, 'stairs');
  assert.equal(person.x, .14);
  assert.deepEqual(person.actionTimeline.map(item => item.kind), ['climb','wave','sit']);
  assert.ok(person.actionTimeline[0].at < person.actionTimeline[1].at);
  assert.ok(person.actionTimeline[1].at < person.actionTimeline[2].at);
  assert.equal(planScene(scene('A man climbs up the steps')).environment, 'stairs');
  assert.equal(planScene(scene('A man climbs down the stairs')).entities[0].action, 'descend');
  const ladder = planScene(scene('A man climbs a ladder'));
  assert.equal(ladder.environment, 'ladder');
  assert.equal(ladder.entities[0].action, 'climb');
});
test('common movement, gesture and posture verbs are recognized in one sequence', () => {
  const person = planScene(scene('A person waves, claps, then jumps, kneels, and meditates')).entities[0];
  assert.deepEqual(person.actionTimeline.map(item => item.kind), ['wave','clap','jump','kneel','meditate']);
  const pastTense = planScene(scene('A man walked, then swam, then slept')).entities[0];
  assert.deepEqual(pastTense.actionTimeline.map(item => item.kind), ['walk','swim','sleep']);
});
test('a new neutral scene does not inherit a previous mountain setting', () => {
  assert.equal(planScene(scene('A person waves'), [], 'mountain').environment, 'land');
  assert.equal(planScene(scene('Then he waves'), [], 'mountain').environment, 'mountain');
});
test('pronoun follow-up keeps the character at the top of the stairs', () => {
  const plans = planStory([scene('A man climbs the stairs'), scene('Then he waves')]);
  assert.equal(plans[1].environment, 'stairs');
  assert.equal(plans[1].entities[0].x, .84);
  assert.deepEqual(plans[1].entities[0].actionTimeline.map(item => item.kind), ['wave']);
});
test('table placement and sound cues are local and deterministic', () => {
  const plan = planScene(scene('A cup on a table in the kitchen'));
  assert.equal(plan.entities.find(e => e.kind === 'cup').onTable, 1);
  assert.equal(soundKind('Forest ambience'), 'forest');
  assert.equal(soundKind('Silence'), '');
  const context = { sampleRate: 8000, createBuffer: (_, n, rate) => {
    const data = new Float32Array(n); return { getChannelData: () => data };
  }};
  const a = ambientBuffer(context, { sound: 'Rain', durationSeconds: 1 }, 17).getChannelData(0);
  const b = ambientBuffer(context, { sound: 'Rain', durationSeconds: 1 }, 17).getChannelData(0);
  assert.deepEqual(a, b);
  assert.ok(a.some(x => x !== 0));
});
