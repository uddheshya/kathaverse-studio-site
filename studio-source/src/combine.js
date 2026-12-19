export async function combineFilm(urls, progress) {
  const blobs = [];
  for (const url of urls) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error('A clip could not be downloaded. Refresh the clip links.');
    blobs.push(await response.blob());
  }
  if (blobs.length === 1) return new Blob(blobs, { type: 'video/mp4' });
  const {
    Input, BlobSource, ALL_FORMATS, CanvasSink, Output, WebMOutputFormat,
    BufferTarget, CanvasSource, AudioBufferSource, Quality,
  } = await import('mediabunny');
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  const target = new BufferTarget();
  const output = new Output({ format: new WebMOutputFormat(), target });
  const video = new CanvasSource(canvas, { codec: 'vp8', quality: new Quality({ bitrate: 2500000 }) });
  const audio = new AudioBufferSource({ codec: 'opus', quality: new Quality({ bitrate: 96000 }) });
  output.addVideoTrack(video);
  output.addAudioTrack(audio);
  await output.start();
  let offset = 0;
  try {
    for (let i = 0; i < blobs.length; i++) {
      progress('Combining clip ' + (i + 1) + ' / ' + blobs.length);
      const input = new Input({ source: new BlobSource(blobs[i]), formats: ALL_FORMATS });
      try {
        const track = await input.getPrimaryVideoTrack();
        if (!track) throw new Error('A clip has no video track.');
        const duration = await input.computeDuration([track]);
        if (!Number.isFinite(duration) || duration <= 0) throw new Error('A clip has an invalid duration.');
        const rate = 48000;
        const offline = new OfflineAudioContext(1, Math.ceil(duration * rate), rate);
        try {
          const decoded = await offline.decodeAudioData(await blobs[i].arrayBuffer());
          const source = offline.createBufferSource();
          source.buffer = decoded;
          source.connect(offline.destination);
          source.start();
        } catch { /* A silent clip receives a silent audio track. */ }
        const sound = await offline.startRendering();
        let audioPosition = 0;
        const addAudioUntil = async time => {
          const end = Math.min(sound.length, Math.round(time * rate));
          if (end <= audioPosition) return;
          const chunk = new AudioBuffer({ numberOfChannels: 1, length: end - audioPosition, sampleRate: rate });
          chunk.copyToChannel(sound.getChannelData(0).subarray(audioPosition, end), 0);
          await audio.add(chunk);
          audioPosition = end;
        };
        const sink = new CanvasSink(track);
        for await (const sample of sink.canvases()) {
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          const scale = Math.min(canvas.width / sample.canvas.width, canvas.height / sample.canvas.height);
          const w = sample.canvas.width * scale, h = sample.canvas.height * scale;
          ctx.drawImage(sample.canvas, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
          await video.add(offset + Math.max(0, sample.timestamp), sample.duration || 1 / 24);
          if (sample.timestamp + sample.duration - audioPosition / rate >= 0.5)
            await addAudioUntil(sample.timestamp + sample.duration);
        }
        await addAudioUntil(duration);
        offset += duration;
      } finally { input.dispose(); }
    }
    video.close();
    audio.close();
    await output.finalize();
    if (!target.buffer?.byteLength) throw new Error('The combined video is empty.');
    return new Blob([target.buffer], { type: 'video/webm' });
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }
}
