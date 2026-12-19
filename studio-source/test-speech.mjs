import ESpeakNg from 'espeak-ng';

for (const [voice, text] of [['en-us', 'Hello from Kathaverse.'], ['hi', 'नमस्ते, कथावर्स में आपका स्वागत है।']]) {
  const engine = await ESpeakNg({ arguments: ['-w', 'speech.wav', '-v', voice, '-s', '155', text] });
  const wav = engine.FS.readFile('speech.wav');
  console.log(voice, wav.length, new TextDecoder().decode(wav.slice(0, 4)));
}
