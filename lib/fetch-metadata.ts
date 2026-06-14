// lib/fetch-metadata.ts
import { getYoutubeVideoDetails } from './youtube-api';

const PLATFORM_MAP: Record<string, string> = {
  'youtube.com': 'youtube', 'youtu.be': 'youtube',
  'twitter.com': 'x', 'x.com': 'x',
  'instagram.com': 'instagram',
  'tiktok.com': 'tiktok',
  'threads.com': 'threads',
  'github.com': 'github',
  'dev.to': 'dev',
};

function extractYoutubeId(url: string): string | null {
  const patterns = [/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([^&\n?#]+)/];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function isYouTubeUrl(url: string): boolean {
  return url.includes('youtube.com') || url.includes('youtu.be');
}

export async function fetchMetadata(url: string) {
  const startTime = Date.now();

  try {
    // 1️⃣ Coba Microlink API
    const apiUrl = `https://api.microlink.io/?url=${encodeURIComponent(url)}&meta=true`;
    const response = await fetch(apiUrl, { headers: { 'User-Agent': 'Vault-App/1.0' } });

    if (!response.ok) {
      throw new Error(`Microlink API error: ${response.status}`);
    }

    const microlinkData = await response.json();
    const fetchTime = Date.now() - startTime;

    // 2️⃣ Jika Microlink gagal, coba YouTube API
    if (microlinkData.status !== 'success' || !microlinkData.data) {
      if (isYouTubeUrl(url)) {
        const videoId = extractYoutubeId(url);
        if (videoId) {
          const ytData = await getYouTubeVideoDetails(videoId);
          if (ytData?.title) {
            return { ...ytData, platform: 'youtube', status: 'full', source: 'youtube-api', debug: { fetchTime: `${fetchTime}ms` } };
          }
        }
      }
      return { success: false, error: 'Microlink failed', url, hint: 'Try manual input', status: 'partial' };
    }

    // 3️⃣ Microlink sukses
    const data = microlinkData.data;
    const hostname = new URL(url).hostname.replace('www.', '');
    const platform = PLATFORM_MAP[hostname] || hostname.split('.')[0];

    return {
      success: true, url: data.url || url,
      title: data.title || null, description: data.description || null,
      thumbnail: data.image?.url || null, logo: data.logo?.url || null,
      author: data.author || null, publisher: data.publisher || null,
      date: data.date || null, lang: data.lang || 'en', platform,
      hasImage: !!data.image?.url, hasDescription: !!data.description, hasTitle: !!data.title,
      status: 'success', timestamp: new Date().toISOString(),
      debug: { fetchTime: `${fetchTime}ms` }
    };

  } catch (error: any) {
    const fetchTime = Date.now() - startTime;
    console.error('[Fetch Metadata Error]', { message: error.message, url });

    // 4️⃣ Fallback YouTube thumbnail
    if (isYouTubeUrl(url)) {
      const videoId = extractYoutubeId(url);
      if (videoId) {
        return {
          success: true, url, platform: 'youtube',
          title: null, description: null,
          thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
          hasImage: true, hasDescription: false, hasTitle: false,
          status: 'partial', hint: 'YouTube metadata limited.',
          debug: { videoId, fallbackUsed: true, fetchTime: `${fetchTime}ms` }
        };
      }
    }

    const hostname = url ? new URL(url).hostname.replace('www.', '') : '';
    const platform = PLATFORM_MAP[hostname] || hostname.split('.')[0] || 'unknown';

    return {
      success: false, url, platform,
      error: error.message || 'Unknown error',
      hint: 'Request failed. Please fill details manually.',
      timestamp: new Date().toISOString()
    };
  }
}