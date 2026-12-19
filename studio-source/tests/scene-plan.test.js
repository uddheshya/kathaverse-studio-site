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
