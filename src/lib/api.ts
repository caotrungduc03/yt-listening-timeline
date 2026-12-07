import type { LessonRecord } from '../types';

const AUTH_TOKEN_KEY = 'yt_lt_admin_token';

export class AuthRequiredError extends Error {
  constructor(message = 'Unauthorized') {
    super(message);
    this.name = 'AuthRequiredError';
  }
}

export function getStoredAuthToken(): string {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAuthToken(token: string): void {
  try {
    const trimmed = token.trim();
    if (trimmed) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, trimmed);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function clearStoredAuthToken(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage errors.
  }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getStoredAuthToken();
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === 'string' && data.error) {
      return data.error;
    }
  } catch {
    // Ignore non-JSON error responses.
  }
  return fallback;
}

async function handleApiError(response: Response, fallback: string): Promise<never> {
  if (response.status === 401) {
    clearStoredAuthToken();
    throw new AuthRequiredError(await parseErrorMessage(response, 'Unauthorized'));
  }
  throw new Error(await parseErrorMessage(response, fallback));
}

export async function fetchLessons(): Promise<LessonRecord[]> {
  const response = await fetch('/api/lessons', {
    headers: authHeaders(),
  });
  if (!response.ok) {
    await handleApiError(response, 'Failed to load lessons');
  }
  const data = (await response.json()) as { lessons: LessonRecord[] };
  return data.lessons;
}

export async function saveLessonApi(lesson: LessonRecord): Promise<LessonRecord> {
  const response = await fetch(`/api/lessons/${encodeURIComponent(lesson.id)}`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(lesson),
  });
  if (!response.ok) {
    await handleApiError(response, 'Failed to save lesson');
  }
  const data = (await response.json()) as { lesson: LessonRecord };
  return data.lesson;
}

export async function deleteLessonApi(id: string): Promise<void> {
  const response = await fetch(`/api/lessons/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!response.ok) {
    await handleApiError(response, 'Failed to delete lesson');
  }
}

export async function fetchYouTubeTitle(videoId: string): Promise<string | null> {
  try {
    const response = await fetch(`/api/youtube-meta?videoId=${encodeURIComponent(videoId)}`, {
      headers: authHeaders(),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { title?: unknown };
    return typeof data.title === 'string' && data.title.trim() ? data.title.trim() : null;
  } catch {
    return null;
  }
}
