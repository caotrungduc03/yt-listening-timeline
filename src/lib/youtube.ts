const RAW_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (RAW_VIDEO_ID_RE.test(trimmed)) {
    return trimmed;
  }

  let urlString = trimmed;
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(urlString)) {
    if (/^(?:[\w-]+\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(urlString)) {
      urlString = `https://${urlString}`;
    } else {
      return null;
    }
  }

  try {
    const parsed = new URL(urlString);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

    if (host === 'youtu.be') {
      const candidate = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return RAW_VIDEO_ID_RE.test(candidate) ? candidate : null;
    }

    const isYouTubeHost =
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com';

    if (!isYouTubeHost) {
      return null;
    }

    const vParam = parsed.searchParams.get('v');
    if (vParam && RAW_VIDEO_ID_RE.test(vParam)) {
      return vParam;
    }

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (
      segments.length >= 2 &&
      (segments[0] === 'embed' ||
        segments[0] === 'shorts' ||
        segments[0] === 'live' ||
        segments[0] === 'v')
    ) {
      const candidate = segments[1];
      return RAW_VIDEO_ID_RE.test(candidate) ? candidate : null;
    }

    return null;
  } catch {
    return null;
  }
}

export function toCanonicalYouTubeUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}
