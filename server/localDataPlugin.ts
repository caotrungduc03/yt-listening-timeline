import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { Connect, Plugin } from 'vite';
import type { LessonRecord } from '../src/types';
import {
  deleteLesson,
  LessonStoreError,
  listLessons,
  saveLesson,
} from './lessonStore.ts';

const MAX_BODY_BYTES = 2 * 1024 * 1024;
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new LessonStoreError('Dữ liệu gửi lên quá lớn (tối đa 2MB)', 413);
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    throw new LessonStoreError('Thiếu nội dung JSON', 400);
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new LessonStoreError('JSON không hợp lệ', 400);
  }
}

function createApiMiddleware(resolvedDataDir: string): Connect.NextHandleFunction {
  return async (req, res, next) => {
    const reqUrl = req.url || '';
    if (!reqUrl.startsWith('/api/')) {
      next();
      return;
    }

    const parsedUrl = new URL(reqUrl, 'http://localhost');
    const pathname = parsedUrl.pathname;
    const method = (req.method || 'GET').toUpperCase();

    try {
      if (method === 'GET' && pathname === '/api/lessons') {
        const lessons = await listLessons(resolvedDataDir);
        sendJson(res, 200, { lessons });
        return;
      }

      if (method === 'GET' && pathname === '/api/youtube-meta') {
        const videoId = parsedUrl.searchParams.get('videoId') || '';
        if (!YOUTUBE_ID_RE.test(videoId)) {
          sendJson(res, 200, {});
          return;
        }
        try {
          const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
            `https://www.youtube.com/watch?v=${videoId}`
          )}&format=json`;
          const response = await fetch(oembedUrl, {
            signal: AbortSignal.timeout(3000),
          });
          if (!response.ok) {
            sendJson(res, 200, {});
            return;
          }
          const data = (await response.json()) as { title?: unknown };
          sendJson(res, 200, {
            title: typeof data.title === 'string' ? data.title : undefined,
          });
        } catch {
          sendJson(res, 200, {});
        }
        return;
      }

      const lessonMatch = pathname.match(/^\/api\/lessons\/([^/]+)$/);
      if (lessonMatch) {
        let id: string;
        try {
          id = decodeURIComponent(lessonMatch[1]);
        } catch {
          sendJson(res, 400, { error: 'ID bài học không hợp lệ' });
          return;
        }

        if (method === 'PUT') {
          const body = await readJsonBody(req);
          if (!body || typeof body !== 'object' || Array.isArray(body)) {
            sendJson(res, 400, { error: 'Payload bài học không hợp lệ' });
            return;
          }
          const payload = body as Partial<LessonRecord>;
          if (payload.id && payload.id !== id) {
            sendJson(res, 400, { error: 'ID trong đường dẫn và nội dung không khớp' });
            return;
          }
          const lesson = await saveLesson(resolvedDataDir, {
            ...(payload as LessonRecord),
            id,
          });
          sendJson(res, 200, { lesson });
          return;
        }

        if (method === 'DELETE') {
          const deleted = await deleteLesson(resolvedDataDir, id);
          if (!deleted) {
            sendJson(res, 404, { error: 'Không tìm thấy bài học' });
            return;
          }
          sendJson(res, 200, { ok: true });
          return;
        }
      }

      sendJson(res, 404, { error: 'Không tìm thấy API endpoint' });
    } catch (err) {
      if (err instanceof LessonStoreError) {
        sendJson(res, err.statusCode, { error: err.message });
        return;
      }
      console.error('[localDataPlugin] Unexpected error:', err);
      sendJson(res, 500, { error: 'Lỗi máy chủ local khi đọc/ghi file' });
    }
  };
}

export function localDataPlugin(dataDir?: string): Plugin {
  const resolvedDataDir = path.resolve(dataDir || path.join(process.cwd(), 'data'));
  const middleware = createApiMiddleware(resolvedDataDir);

  return {
    name: 'yt-listening-timeline-local-data',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
