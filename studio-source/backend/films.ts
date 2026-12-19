import { randomUUID } from 'node:crypto';
import { error, json, storage, type RouterRoutes } from '@appdeploy/sdk';

const partSize = 384 * 1024;
const maxSize = 32 * 1024 * 1024;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
type FilmSession = {
  id: string;
  token: string;
  title: string;
  mime: string;
  size: number;
  count: number;
  published: boolean;
  created: string;
};
const folder = (id: string) => 'shared-films/' + id + '/';
const manifest = (id: string) => folder(id) + 'manifest.json';
const partPath = (id: string, part: number) => folder(id) + 'part-' + part + '.json';
async function readSession(id: string): Promise<FilmSession | null> {
  if (!uuid.test(id)) return null;
  const [file] = await storage.read([manifest(id)]);
  if (!file?.content) return null;
  try {
    return JSON.parse(file.content) as FilmSession;
  } catch {
    return null;
  }
}
async function writeSession(session: FilmSession) {
  const [ok] = await storage.write([{
    path: manifest(session.id),
    content: JSON.stringify(session),
    contentType: 'application/json',
  }]);
  if (!ok) throw new Error('Could not save the film session.');
}
export function filmRoutes(reserve: (kind: string, limit: number) => Promise<boolean>): RouterRoutes {
  return {
    'POST /api/films/session': [
      async ({ body }) => {
        const input = body as { title?: string; mime?: string; size?: number };
        if (!input || typeof input.title !== 'string' || !input.title.trim() ||
          input.title.length > 250 || !['video/webm', 'video/mp4'].includes(input.mime || '') ||
          !Number.isSafeInteger(input.size) || !input.size || input.size < 1 || input.size > maxSize)
          return error('Choose a WebM or MP4 video under 32 MB.', 400);
        if (!(await reserve('publishing', 30)))
          return error('The studio daily publishing allowance has been reached.', 429);
        try {
          const session: FilmSession = {
            id: randomUUID(), token: randomUUID(), title: input.title.trim(),
            mime: input.mime!, size: input.size, count: Math.ceil(input.size / partSize),
            published: false, created: new Date().toISOString(),
          };
          await writeSession(session);
          return json({ id: session.id, token: session.token, partSize, count: session.count });
        } catch {
          return error('Could not start publishing. Please try again.', 503);
        }
      },
    ],
    'POST /api/films/:id/parts/:part': [
      async ({ params, body }) => {
        try {
          const session = await readSession(params.id);
          const input = body as { token?: string; data?: string };
          const part = Number(params.part);
          if (!session || session.published || !input || input.token !== session.token)
            return error('This upload session is unavailable.', 404);
          if (!Number.isInteger(part) || part < 0 || part >= session.count || String(part) !== params.part)
            return error('Invalid video part.', 400);
          const expected = Math.min(partSize, session.size - part * partSize);
          if (typeof input.data !== 'string' || input.data.length !== 4 * Math.ceil(expected / 3) ||
            !/^[A-Za-z0-9+/]*={0,2}$/.test(input.data))
            return error('Invalid video part data.', 400);
          const [ok] = await storage.write([{
            path: partPath(session.id, part),
            content: JSON.stringify({ data: input.data }),
            contentType: 'application/json',
          }]);
          return ok ? json({ ok: true }) : error('Could not upload this part.', 503);
        } catch {
          return error('Could not upload this part. Please retry.', 503);
        }
      },
    ],
    'POST /api/films/:id/publish': [
      async ({ params, body }) => {
        try {
          const session = await readSession(params.id);
          const input = body as { token?: string };
          if (!session || !input || session.token !== input.token)
            return error('This upload session is unavailable.', 404);
          if (session.published) return json({ id: session.id });
          const { paths } = await storage.list({ prefix: folder(session.id) + 'part-', limit: 100 });
          const uploaded = new Set(paths);
          for (let i = 0; i < session.count; i++)
            if (!uploaded.has(partPath(session.id, i)))
              return error('Some video parts are missing. Please retry publishing.', 409);
          session.published = true;
          await writeSession(session);
          return json({ id: session.id });
        } catch {
          return error('Could not publish the film. Please retry.', 503);
        }
      },
    ],
    'POST /api/films/:id/revoke': [
      async ({ params, body }) => {
        try {
          const session = await readSession(params.id);
          const input = body as { token?: string };
          if (!session || !input || session.token !== input.token)
            return error('This share link cannot be revoked from this device.', 404);
          session.published = false;
          await writeSession(session);
          const paths = Array.from({ length: session.count }, (_, i) => partPath(session.id, i));
          for (let i = 0; i < paths.length; i += 20) {
            const results = await storage.delete(paths.slice(i, i + 20));
            if (results.some(ok => !ok)) return error('The link was disabled. Retry to finish removing its files.', 503);
          }
          const [removed] = await storage.delete([manifest(session.id)]);
          return removed ? json({ ok: true }) : error('Retry to finish removing the link.', 503);
        } catch {
          return error('Could not finish removing the share link. Please retry.', 503);
        }
      },
    ],
    'GET /api/films/:id': [
      async ({ params }) => {
        try {
          const s = await readSession(params.id);
          if (!s?.published) return error('This shared film was not found.', 404);
          return json({ id: s.id, title: s.title, mime: s.mime, size: s.size, count: s.count });
        } catch {
          return error('Could not open the shared film.', 503);
        }
      },
    ],
    'GET /api/films/:id/parts/:part': [
      async ({ params }) => {
        try {
          const s = await readSession(params.id);
          const part = Number(params.part);
          if (!s?.published || !Number.isInteger(part) || part < 0 || part >= s.count ||
            String(part) !== params.part)
            return error('This video part was not found.', 404);
          const [file] = await storage.read([partPath(s.id, part)]);
          if (!file?.content) return error('This video part is unavailable.', 503);
          return json(JSON.parse(file.content));
        } catch {
          return error('Could not load this video part.', 503);
        }
      },
    ],
  };
}
