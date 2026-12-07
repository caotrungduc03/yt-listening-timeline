import type { LessonRecord } from '../src/types';

interface KVListResult {
  keys: Array<{ name: string }>;
  list_complete: boolean;
  cursor?: string;
}

interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  list(options?: { prefix?: string; cursor?: string }): Promise<KVListResult>;
}

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: AssetsFetcher;
  LESSONS_KV: KVNamespace;
  APP_ENV?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const LESSON_KEY_PREFIX = 'lesson:';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function basicAuthChallenge(): Response {
  return new Response('Authentication required', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="YT Listening Timeline", charset="UTF-8"',
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function decodeBasicCredentials(
  authHeader: string
): { username: string; password: string } | null {
  if (!authHeader.startsWith('Basic ')) return null;
  const encoded = authHeader.slice(6).trim();
  try {
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    const decoded = new TextDecoder().decode(bytes);
    const colonIdx = decoded.indexOf(':');
    if (colonIdx === -1) return null;
    return {
      username: decoded.slice(0, colonIdx),
      password: decoded.slice(colonIdx + 1),
    };
  } catch {
    return null;
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);
  const maxLen = Math.max(bufA.length, bufB.length);
  let diff = bufA.length ^ bufB.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (bufA[i] ?? 0) ^ (bufB[i] ?? 0);
  }
  return diff === 0;
}

function isAuthorized(request: Request, env: Env): boolean {
  const expectedUsername = env.ADMIN_USERNAME?.trim() || '';
  const expectedPassword = env.ADMIN_PASSWORD?.trim() || '';
  if (!expectedUsername && !expectedPassword) {
    // Rely on Cloudflare Access when auth variables are not configured.
    return true;
  }
  const authHeader = request.headers.get('Authorization') || '';
  const creds = decodeBasicCredentials(authHeader);
  if (!creds) {
    return false;
  }
  const usernameOk = expectedUsername
    ? constantTimeEqual(creds.username, expectedUsername)
    : creds.username.trim().length > 0;
  const passwordOk = expectedPassword
    ? constantTimeEqual(creds.password, expectedPassword)
    : true;
  return usernameOk && passwordOk;
}

async function listLessonsFromKV(kv: KVNamespace): Promise<LessonRecord[]> {
  const keys: string[] = [];
  let cursor: string | undefined;

  do {
    const result = await kv.list({ prefix: LESSON_KEY_PREFIX, cursor });
    for (const item of result.keys) {
      keys.push(item.name);
    }
    cursor = result.list_complete ? undefined : result.cursor;
  } while (cursor);

  const rawValues = await Promise.all(keys.map((key) => kv.get(key)));
  const lessons: LessonRecord[] = [];

  for (const raw of rawValues) {
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as LessonRecord;
      if (parsed && typeof parsed.id === 'string') {
        lessons.push(parsed);
      }
    } catch {
      // Skip malformed records.
    }
  }

  lessons.sort((a, b) => {
    const tA = Date.parse(a.updatedAt || '') || 0;
    const tB = Date.parse(b.updatedAt || '') || 0;
    return tB - tA;
  });
  return lessons;
}

async function handleApiRequest(request: Request, env: Env): Promise<Response> {
  if (!isAuthorized(request, env)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method.toUpperCase();

  if (method === 'GET' && pathname === '/api/lessons') {
    const lessons = await listLessonsFromKV(env.LESSONS_KV);
    return jsonResponse({ lessons });
  }

  if (method === 'GET' && pathname === '/api/youtube-meta') {
    const videoId = url.searchParams.get('videoId') || '';
    if (!YOUTUBE_ID_RE.test(videoId)) {
      return jsonResponse({});
    }
    try {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`;
      const response = await fetch(oembedUrl, {
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) {
        return jsonResponse({});
      }
      const data = (await response.json()) as { title?: unknown };
      return jsonResponse({
        title: typeof data.title === 'string' ? data.title : undefined,
      });
    } catch {
      return jsonResponse({});
    }
  }

  const lessonMatch = pathname.match(/^\/api\/lessons\/([^/]+)$/);
  if (lessonMatch) {
    let id: string;
    try {
      id = decodeURIComponent(lessonMatch[1]);
    } catch {
      return jsonResponse({ error: 'Invalid lesson ID' }, 400);
    }

    const kvKey = `${LESSON_KEY_PREFIX}${id}`;

    if (method === 'PUT') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Invalid JSON' }, 400);
      }

      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return jsonResponse({ error: 'Invalid lesson payload' }, 400);
      }

      const payload = body as Partial<LessonRecord>;
      if (payload.id && payload.id !== id) {
        return jsonResponse({ error: 'Lesson ID in path and body do not match' }, 400);
      }

      const now = new Date().toISOString();
      const lesson: LessonRecord = {
        ...(payload as LessonRecord),
        id,
        createdAt: typeof payload.createdAt === 'string' && payload.createdAt ? payload.createdAt : now,
        updatedAt: now,
      };

      await env.LESSONS_KV.put(kvKey, JSON.stringify(lesson));
      return jsonResponse({ lesson });
    }

    if (method === 'DELETE') {
      const existing = await env.LESSONS_KV.get(kvKey);
      if (!existing) {
        return jsonResponse({ error: 'Lesson not found' }, 404);
      }
      await env.LESSONS_KV.delete(kvKey);
      return jsonResponse({ ok: true });
    }
  }

  return jsonResponse({ error: 'API endpoint not found' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApiRequest(request, env);
      } catch (err) {
        console.error('[worker] Unexpected error:', err);
        return jsonResponse({ error: 'Server error while processing data' }, 500);
      }
    }

    if (!isAuthorized(request, env)) {
      return basicAuthChallenge();
    }

    return env.ASSETS.fetch(request);
  },
};
