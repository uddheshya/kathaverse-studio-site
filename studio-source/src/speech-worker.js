import ESpeakNg from 'espeak-ng';

self.onmessage = async ({ data }) => {
  try {
    const lines = Array.isArray(data.lines) ? data.lines.slice(0, 72) : [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const voice = data.language === 'Hindi' ? 'hi' : 'en-us';
      const pitch = [42, 58, 48, 65, 38, 53][line.speaker % 6];
      const engine = await ESpeakNg({
        arguments: [
          '-w', 'speech.wav', '-v', voice, '-s', '160',
          '-p', String(pitch), ' ' + String(line.text).slice(0, 400),
        ],
      });
      const wav = engine.FS.readFile('speech.wav').slice();
      self.postMessage({ index: i, wav: wav.buffer }, [wav.buffer]);
    }
    self.postMessage({ done: true });
  } catch (error) {
    self.postMessage({ error: error.message || 'Speech synthesis failed.' });
  }
};
