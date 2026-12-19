import { json, error, secrets, storage, db, type RouterRoutes } from '@appdeploy/sdk';

type Worker = { url: string; token: string };
const jobId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export async function wanWorker(): Promise<Worker | null> {
  try {
    const [url, token] = await Promise.all([
      secrets.readSecret('WAN_WORKER_URL'),
      secrets.readSecret('WAN_WORKER_TOKEN'),
    ]);
    if (!url || !token) return null;
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    return { url: url.replace(/\/+$/, ''), token };
  } catch { return null; }
}
async function call(worker: Worker, path: string, body?: unknown) {
  return fetch(worker.url + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: 'Bearer ' + worker.token,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(body === undefined ? 12000 : 10000),
  });
}
export const wanRoutes: RouterRoutes = {
  'GET /api/wan/check': [
    async () => {
      const worker = await wanWorker();
      if (!worker) return json({ ok: false, message: 'Connect your GPU worker to enable Wan rendering.' });
      try {
        const response = await call(worker, '/health');
        const data = await response.json() as { ready?: boolean };
        return json({
          ok: response.ok && data.ready === true,
          message: response.ok && data.ready
            ? 'Your GPU worker is reachable.'
            : 'The GPU worker is not ready. Check its setup.',
        });
      } catch {
        return json({ ok: false, message: 'The GPU worker could not be reached.' });
      }
    },
  ],
  'POST /api/wan/clips': [
    async ({ body }) => {
      const input = body as {
        consent?: boolean; style?: string; language?: string;
        characters?: { name: string; description: string }[];
        story?: { scenes?: { title: string; visual: string; camera: string; durationSeconds: number; dialogue: { character: string; line: string }[] }[] };
        index?: number;
      };
      if (!input || input.consent !== true || !['stylized', 'cinematic', 'fairytale', 'anime'].includes(input.style || '') ||
        !['English', 'Hindi'].includes(input.language || '') || !Array.isArray(input.characters) ||
        input.characters.length > 6 || !Array.isArray(input.story?.scenes) ||
        input.story.scenes.length > 6 || !Number.isInteger(input.index))
        return error('Check the film details and confirm rendering.', 400);
      const clips = input.story.scenes.flatMap(scene => {
        if (!scene || typeof scene.visual !== 'string' || scene.visual.length > 5000 ||
          !Number.isInteger(scene.durationSeconds) || scene.durationSeconds < 3 ||
          scene.durationSeconds > 60 || !Array.isArray(scene.dialogue)) return [];
        const count = Math.ceil(scene.durationSeconds / 5);
        return Array.from({ length: count }, (_, part) => ({
          scene, part, count,
          seconds: Math.floor(scene.durationSeconds / count) + (part < scene.durationSeconds % count ? 1 : 0),
        }));
      });
      if (clips.length > 30 || !clips[input.index!]) return error('The film has too many clips.', 400);
      const worker = await wanWorker();
      if (!worker) return error('Connect a GPU worker first.', 503);
      const clip = clips[input.index!];
      const style: Record<string, string> = {
        stylized: 'expressive stylized 3D animation',
        cinematic: 'cinematic CGI, detailed materials and lighting',
        fairytale: 'painterly fairytale 3D animation',
        anime: 'hand-drawn anime 2D animation',
      };
      const cast = input.characters.filter(c => c && typeof c.name === 'string' && typeof c.description === 'string')
        .map(c => c.name.slice(0, 80) + ': ' + c.description.slice(0, 500)).join('; ');
      const dialogue = clip.scene.dialogue.filter(d => d && typeof d.line === 'string')
        .slice(0, 12).filter((_, i, all) => Math.floor(i * clip.count / all.length) === clip.part)
        .map(d => d.line.slice(0, 400));
      try {
        const response = await call(worker, '/jobs', {
          prompt: (style[input.style!] + '. Cast: ' + cast + '. Scene: ' + clip.scene.visual +
            '. Camera: ' + String(clip.scene.camera || '').slice(0, 800) +
            '. Continuous motion, shot ' + (clip.part + 1) + ' of ' + clip.count + '.').slice(0, 7000),
          seconds: clip.seconds, language: input.language, dialogue,
        });
        const data = await response.json() as { id?: string; error?: string };
        if (!response.ok || !data.id || !jobId.test(data.id))
          return error(data.error || 'The GPU worker could not start this clip.', response.status === 429 ? 429 : 503);
        return json({ id: 'wan-' + data.id });
      } catch {
        return error('The GPU worker could not be reached. Check it before retrying.', 503);
      }
    },
  ],
  'GET /api/wan/clips/:id': [
    async ({ params }) => {
      const id = params.id.startsWith('wan-') ? params.id.slice(4) : '';
      if (!jobId.test(id)) return error('Invalid GPU clip ID.', 400);
      const path = 'gpu-clips/' + id + '.mp4';
      const recordId = 'wan-' + id;
      try {
        const [saved] = await db.get<{ id: string }>('stored_clips', [recordId], { consistent: true });
        if (saved) {
          const [{ url }] = await storage.url([path]);
          return json({ status: 'complete', url });
        }
        const worker = await wanWorker();
        if (!worker) return error('Connect the GPU worker first.', 503);
        const response = await call(worker, '/jobs/' + id);
        if (!response.ok) return error('The GPU job could not be checked.', 503);
        const job = await response.json() as { status: string; message?: string };
        if (job.status === 'failed') return json({ status: 'failed', message: job.message || 'GPU rendering failed.' });
        if (job.status !== 'complete') return json({ status: 'running' });
        const video = await call(worker, '/jobs/' + id + '/video');
        if (!video.ok) return error('The GPU clip is not available yet.', 503);
        const bytes = new Uint8Array(await video.arrayBuffer());
        if (bytes.length > 16 * 1024 * 1024) return error('The GPU clip exceeds the studio size limit.', 413);
        let binary = '';
        for (let i = 0; i < bytes.length; i += 8192)
          binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
        const [ok] = await storage.write([{ path, content: btoa(binary), contentType: 'video/mp4' }]);
        if (!ok) return error('The GPU clip could not be saved yet.', 503);
        await db.tx.add('stored_clips', [{ id: recordId }]);
        const [{ url }] = await storage.url([path]);
        return json({ status: 'complete', url });
      } catch {
        return error('The GPU clip could not be retrieved yet.', 503);
      }
    },
  ],
};
