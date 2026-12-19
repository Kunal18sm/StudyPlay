// YouTube API helper and URL parsers

/**
 * Extracts playlist ID from various YouTube URL formats or returns the ID if already clean.
 */
export function extractPlaylistId(urlOrId) {
  if (!urlOrId) return null;
  const trimmed = urlOrId.trim();

  // If user pasted just the playlist ID (e.g., PL4cUxeGkcC9gUdyb8eA3Q2hUvN4iUv...)
  if (/^[a-zA-Z0-9_-]{12,}$/.test(trimmed) && !trimmed.includes('http')) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    const searchParams = new URLSearchParams(url.search);
    if (searchParams.has('list')) {
      return searchParams.get('list');
    }
  } catch (e) {
    const match = trimmed.match(/[?&]list=([^#&?]+)/);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
}

/**
 * Extracts 11-char YouTube video ID from watch, youtu.be, shorts, live, embed URLs, or raw ID.
 */
export function extractVideoId(urlOrId) {
  if (!urlOrId) return null;
  const trimmed = urlOrId.trim();

  // Raw 11-character video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
        return vParam;
      }

      const pathParts = url.pathname.split('/').filter(Boolean);
      if (['shorts', 'live', 'embed', 'v'].includes(pathParts[0]) && pathParts[1]) {
        const id = pathParts[1];
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
    }
  } catch (e) {
    const match = trimmed.match(/(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([a-zA-Z0-9_-]{11})/);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
}

/**
 * Parses user input as either a YouTube playlist or a single video.
 */
export function parseYouTubeInput(urlOrId) {
  const playlistId = extractPlaylistId(urlOrId);
  if (playlistId) {
    return { type: 'playlist', id: playlistId };
  }
  const videoId = extractVideoId(urlOrId);
  if (videoId) {
    return { type: 'video', id: videoId };
  }
  return null;
}

/**
 * Returns the canonical YouTube URL for either a playlist or a single video entry.
 */
export function getCourseYouTubeUrl(playlist) {
  if (!playlist) return '';
  if (playlist.isSingleVideo || String(playlist.id || '').startsWith('video_')) {
    const vidId =
      playlist.videoId ||
      playlist.videos?.[0]?.youtubeId ||
      playlist.videos?.[0]?.id ||
      String(playlist.id || '').replace(/^video_/, '');
    return vidId ? `https://www.youtube.com/watch?v=${vidId}` : '';
  }
  return playlist.id ? `https://www.youtube.com/playlist?list=${playlist.id}` : '';
}

/**
 * Parses ISO 8601 duration (e.g. PT1H23M45S, PT15M33S, PT45S) into total seconds
 */
export function parseISO8601Duration(durationStr) {
  if (!durationStr) return 0;
  const match = durationStr.match(/PT(?:(\d+)D)?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;

  const days = parseInt(match[1] || 0, 10);
  const hours = parseInt(match[2] || 0, 10);
  const minutes = parseInt(match[3] || 0, 10);
  const seconds = parseInt(match[4] || 0, 10);

  return days * 86400 + hours * 3600 + minutes * 60 + seconds;
}

/**
 * Formats seconds into human-readable string (e.g., "12h 45m" or "23m 15s")
 */
export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return '0m';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hrs > 0) {
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  }
  if (mins > 0) {
    return `${mins}m ${secs > 0 ? `${secs}s` : ''}`.trim();
  }
  return `${secs}s`;
}

/**
 * Calculates duration at different playback speeds
 */
export function getSpeedCalculations(totalSeconds) {
  return [
    { speed: '1.0x', seconds: totalSeconds, formatted: formatDuration(totalSeconds), saved: '0m' },
    {
      speed: '1.25x',
      seconds: Math.round(totalSeconds / 1.25),
      formatted: formatDuration(Math.round(totalSeconds / 1.25)),
      saved: formatDuration(totalSeconds - Math.round(totalSeconds / 1.25))
    },
    {
      speed: '1.5x',
      seconds: Math.round(totalSeconds / 1.5),
      formatted: formatDuration(Math.round(totalSeconds / 1.5)),
      saved: formatDuration(totalSeconds - Math.round(totalSeconds / 1.5))
    },
    {
      speed: '1.75x',
      seconds: Math.round(totalSeconds / 1.75),
      formatted: formatDuration(Math.round(totalSeconds / 1.75)),
      saved: formatDuration(totalSeconds - Math.round(totalSeconds / 1.75))
    },
    {
      speed: '2.0x',
      seconds: Math.round(totalSeconds / 2.0),
      formatted: formatDuration(Math.round(totalSeconds / 2.0)),
      saved: formatDuration(totalSeconds - Math.round(totalSeconds / 2.0))
    },
  ];
}

/**
 * Fetches playlist details using YouTube Data API v3 (if key provided)
 */
export async function fetchPlaylistFromApi(playlistId, apiKey) {
  const effectiveKey = (apiKey || import.meta.env.VITE_YOUTUBE_API_KEY || '').trim();
  if (!effectiveKey) {
    throw new Error('API Key missing. Please configure VITE_YOUTUBE_API_KEY in .env');
  }

  // 1. Fetch playlist metadata
  const playlistUrl = `https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&id=${playlistId}&key=${effectiveKey}`;
  const plRes = await fetch(playlistUrl);
  const plData = await plRes.json();

  if (plData.error) {
    throw new Error(plData.error.message || 'Error fetching playlist from YouTube API');
  }

  if (!plData.items || plData.items.length === 0) {
    throw new Error('Playlist not found. Make sure it is Public or Unlisted (not Private).');
  }

  const plSnippet = plData.items[0].snippet;
  const channelTitle = plSnippet.channelTitle || 'YouTube Creator';
  const playlistTitle = plSnippet.title || 'Untitled Playlist';
  const playlistThumbnail =
    plSnippet.thumbnails?.maxres?.url ||
    plSnippet.thumbnails?.high?.url ||
    plSnippet.thumbnails?.medium?.url ||
    '';

  // 2. Fetch all playlist items (up to 500 items)
  let allVideos = [];
  let nextPageToken = '';
  let pageCount = 0;

  do {
    pageCount++;
    const pageParam = nextPageToken ? `&pageToken=${nextPageToken}` : '';
    const itemsUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${playlistId}${pageParam}&key=${effectiveKey}`;

    const itemsRes = await fetch(itemsUrl);
    const itemsData = await itemsRes.json();

    if (itemsData.error) {
      throw new Error(itemsData.error.message || 'Error fetching playlist items');
    }

    if (itemsData.items) {
      allVideos.push(...itemsData.items);
    }

    nextPageToken = itemsData.nextPageToken;
  } while (nextPageToken && pageCount < 10);

  // 3. Extract video IDs to fetch duration in batches of 50
  const videoIds = allVideos
    .map((item) => item.contentDetails?.videoId || item.snippet?.resourceId?.videoId)
    .filter((id) => Boolean(id) && id !== 'private');

  const durationMap = {};

  for (let i = 0; i < videoIds.length; i += 50) {
    const chunk = videoIds.slice(i, i + 50).join(',');
    const videoDetailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet&id=${chunk}&key=${effectiveKey}`;
    try {
      const vidRes = await fetch(videoDetailsUrl);
      const vidData = await vidRes.json();
      if (vidData.items) {
        vidData.items.forEach((item) => {
          const durSeconds = parseISO8601Duration(item.contentDetails?.duration);
          durationMap[item.id] = {
            seconds: durSeconds,
            formatted: formatDuration(durSeconds),
            publishedAt: item.snippet?.publishedAt || '',
          };
        });
      }
    } catch (e) {
      console.warn('Failed to fetch duration batch:', e);
    }
  }

  // 4. Map to clean internal structure
  let totalPlaylistSeconds = 0;
  const processedVideos = allVideos
    .map((item, index) => {
      const vid = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;
      const title = item.snippet?.title;
      if (!vid || title === 'Private video' || title === 'Deleted video') {
        return null;
      }

      const durObj = durationMap[vid] || { seconds: 600, formatted: '10m', publishedAt: '' };
      totalPlaylistSeconds += durObj.seconds;

      const thumb =
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        item.snippet?.thumbnails?.default?.url ||
        `https://img.youtube.com/vi/${vid}/mqdefault.jpg`;

      const uploadDate = durObj.publishedAt || item.snippet?.publishedAt || item.contentDetails?.videoPublishedAt || '';

      return {
        id: vid,
        position: index + 1,
        title: title || `Video #${index + 1}`,
        description: item.snippet?.description || '',
        thumbnail: thumb,
        durationSeconds: durObj.seconds,
        durationFormatted: durObj.formatted,
        publishedAt: uploadDate,
        watched: false,
        watchedAt: null,
        notes: '',
      };
    })
    .filter(Boolean);

  // Sort chronologically by upload date so the oldest video (Lecture 1) is at the top
  processedVideos.sort((a, b) => {
    if (a.publishedAt && b.publishedAt) {
      const timeA = new Date(a.publishedAt).getTime();
      const timeB = new Date(b.publishedAt).getTime();
      if (!isNaN(timeA) && !isNaN(timeB)) {
        return timeA - timeB;
      }
    }
    return 0;
  });

  // Re-assign 1-based sequential position numbers based on chronological study order
  processedVideos.forEach((v, idx) => {
    v.position = idx + 1;
  });

  return {
    id: playlistId,
    title: playlistTitle,
    channel: channelTitle,
    thumbnail: playlistThumbnail || (processedVideos[0] ? processedVideos[0].thumbnail : ''),
    totalVideos: processedVideos.length,
    totalSeconds: totalPlaylistSeconds,
    totalDurationFormatted: formatDuration(totalPlaylistSeconds),
    videos: processedVideos,
  };
}

/**
 * Fetches a single YouTube video via YouTube Data API v3 and wraps it as a 1-video course.
 */
export async function fetchSingleVideoFromApi(videoId, apiKey) {
  const effectiveKey = (apiKey || import.meta.env.VITE_YOUTUBE_API_KEY || '').trim();
  if (!effectiveKey) {
    throw new Error('API Key missing. Please configure VITE_YOUTUBE_API_KEY in .env');
  }

  const videoUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${videoId}&key=${effectiveKey}`;
  const res = await fetch(videoUrl);
  const data = await res.json();

  if (data.error) {
    throw new Error(data.error.message || 'Error fetching video from YouTube API');
  }

  if (!data.items || data.items.length === 0) {
    throw new Error('Video not found. Make sure it is Public or Unlisted (not Private).');
  }

  const item = data.items[0];
  const snippet = item.snippet || {};
  const durSeconds = parseISO8601Duration(item.contentDetails?.duration);
  const durFormatted = formatDuration(durSeconds);
  const title = snippet.title || 'Untitled Video';
  const channelTitle = snippet.channelTitle || 'YouTube Creator';
  const thumb =
    snippet.thumbnails?.maxres?.url ||
    snippet.thumbnails?.high?.url ||
    snippet.thumbnails?.medium?.url ||
    snippet.thumbnails?.default?.url ||
    `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;

  const videoEntry = {
    id: videoId,
    youtubeId: videoId,
    position: 1,
    title,
    description: snippet.description || '',
    thumbnail: thumb,
    durationSeconds: durSeconds,
    durationFormatted: durFormatted,
    publishedAt: snippet.publishedAt || '',
    watched: false,
    watchedAt: null,
    notes: '',
  };

  return {
    id: `video_${videoId}`,
    isSingleVideo: true,
    videoId,
    title,
    channel: channelTitle,
    thumbnail: thumb,
    totalVideos: 1,
    totalSeconds: durSeconds,
    totalDurationFormatted: durFormatted,
    videos: [videoEntry],
  };
}

/**
 * Public Fallback: Tries public Invidious instances
 */
export async function fetchPlaylistPublicFallback(playlistId) {
  const publicInstances = [
    'https://invidious.nerdvpn.de',
    'https://inv.tux.pizza',
    'https://vid.priv.au',
  ];

  for (const instance of publicInstances) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const url = `${instance}/api/v1/playlists/${playlistId}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (data.videos && Array.isArray(data.videos)) {
          let totalSeconds = 0;
          const videos = data.videos.map((v, i) => {
            const sec = v.lengthSeconds || 600;
            totalSeconds += sec;
            return {
              id: v.videoId,
              position: i + 1,
              title: v.title || `Video #${i + 1}`,
              description: v.description || '',
              thumbnail: v.videoThumbnails?.[0]?.url || `https://img.youtube.com/vi/${v.videoId}/mqdefault.jpg`,
              durationSeconds: sec,
              durationFormatted: formatDuration(sec),
              publishedAt: '',
              watched: false,
              watchedAt: null,
              notes: '',
            };
          });

          return {
            id: playlistId,
            title: data.title || 'YouTube Playlist',
            channel: data.author || 'YouTube Channel',
            thumbnail: videos[0]?.thumbnail || '',
            totalVideos: videos.length,
            totalSeconds: totalSeconds,
            totalDurationFormatted: formatDuration(totalSeconds),
            videos: videos,
          };
        }
      }
    } catch (e) {
      // Continue to next mirror
    }
  }

  throw new Error('RATE_LIMITED');
}

/**
 * Instant Custom Course Creator: No API Key needed!
 */
export function createManualPlaylist({ title, totalVideos, avgMinutesPerVideo, targetDays, category, playlistUrl }) {
  const vidCount = Math.max(1, parseInt(totalVideos) || 10);
  const avgSec = Math.max(60, (parseInt(avgMinutesPerVideo) || 20) * 60);
  const totalSec = vidCount * avgSec;
  const plId = extractPlaylistId(playlistUrl) || `custom_${Date.now()}`;

  const videos = Array.from({ length: vidCount }, (_, i) => ({
    id: `lecture_${plId}_${i + 1}`,
    youtubeId: '',
    position: i + 1,
    title: `${title} - Lecture ${i + 1}`,
    durationSeconds: avgSec,
    durationFormatted: formatDuration(avgSec),
    thumbnail: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800',
    watched: false,
    watchedAt: null,
    notes: '',
  }));

  return {
    id: plId,
    title: title || 'My Course',
    channel: 'Self Study / YouTube',
    category: category || '',
    thumbnail: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800',
    totalVideos: vidCount,
    totalSeconds: totalSec,
    totalDurationFormatted: formatDuration(totalSec),
    targetDays: Number(targetDays) || 30,
    videos,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Syncs an existing playlist with the latest videos on YouTube.
 * Preserves user's progress (watched status, watchedAt, and personal notes).
 */
export async function syncPlaylistWithYouTube(existingPlaylist, apiKey) {
  if (!existingPlaylist || !existingPlaylist.id) {
    throw new Error('Playlist data is missing or invalid.');
  }

  if (existingPlaylist.id.startsWith('custom_')) {
    throw new Error('Custom courses cannot be synced with YouTube.');
  }

  // Handle single video sync
  if (existingPlaylist.isSingleVideo || existingPlaylist.id.startsWith('video_')) {
    const vidId =
      existingPlaylist.videoId ||
      existingPlaylist.videos?.[0]?.youtubeId ||
      existingPlaylist.videos?.[0]?.id ||
      existingPlaylist.id.replace(/^video_/, '');

    const freshVideoCourse = await fetchSingleVideoFromApi(vidId, apiKey);
    const oldVid = existingPlaylist.videos?.[0] || {};
    const mergedVideo = {
      ...freshVideoCourse.videos[0],
      watched: Boolean(oldVid.watched),
      watchedAt: oldVid.watchedAt || null,
      notes: oldVid.notes || '',
    };

    return {
      updatedPlaylist: {
        ...existingPlaylist,
        title: freshVideoCourse.title,
        channel: freshVideoCourse.channel,
        thumbnail: freshVideoCourse.thumbnail,
        totalVideos: 1,
        totalSeconds: freshVideoCourse.totalSeconds,
        totalDurationFormatted: freshVideoCourse.totalDurationFormatted,
        videos: [mergedVideo],
        updatedAt: new Date().toISOString(),
        lastSyncedAt: new Date().toISOString(),
      },
      newVideosAdded: 0,
      diffCount: 0,
      totalVideos: 1,
    };
  }

  // 1. Fetch fresh data from YouTube API (or fallback mirror)
  let freshData;
  try {
    freshData = await fetchPlaylistFromApi(existingPlaylist.id, apiKey);
  } catch (err) {
    try {
      freshData = await fetchPlaylistPublicFallback(existingPlaylist.id);
    } catch {
      throw err;
    }
  }

  if (!freshData || !freshData.videos || freshData.videos.length === 0) {
    throw new Error('No videos returned from YouTube for this playlist.');
  }

  // 2. Map existing video progress by video ID or position/youtubeId
  const progressMap = new Map();
  (existingPlaylist.videos || []).forEach((v) => {
    const key = v.id || v.youtubeId;
    const progressObj = {
      watched: Boolean(v.watched),
      watchedAt: v.watchedAt || null,
      notes: v.notes || '',
    };
    if (key) progressMap.set(key, progressObj);
    if (v.youtubeId) progressMap.set(v.youtubeId, progressObj);
  });

  // 3. Merge videos while preserving user progress
  let newVideosAdded = 0;
  const mergedVideos = freshData.videos.map((vid, idx) => {
    const existing = progressMap.get(vid.id) || (vid.youtubeId ? progressMap.get(vid.youtubeId) : null);
    if (existing) {
      return {
        ...vid,
        position: idx + 1,
        watched: existing.watched,
        watchedAt: existing.watchedAt,
        notes: existing.notes,
      };
    } else {
      newVideosAdded++;
      return {
        ...vid,
        position: idx + 1,
        watched: false,
        watchedAt: null,
        notes: '',
      };
    }
  });

  const previousCount = existingPlaylist.videos?.length || 0;
  const newCount = mergedVideos.length;
  const diffCount = newCount - previousCount;

  const updatedPlaylist = {
    ...existingPlaylist,
    title: freshData.title || existingPlaylist.title,
    channel: freshData.channel || existingPlaylist.channel,
    thumbnail: freshData.thumbnail || existingPlaylist.thumbnail,
    totalVideos: newCount,
    totalSeconds: freshData.totalSeconds,
    totalDurationFormatted: freshData.totalDurationFormatted,
    videos: mergedVideos,
    updatedAt: new Date().toISOString(),
    lastSyncedAt: new Date().toISOString(),
  };

  return {
    updatedPlaylist,
    newVideosAdded,
    diffCount,
    totalVideos: newCount,
  };
}

/**
 * Built-in Curated Demo Playlists
 */
export const DEMO_PLAYLISTS = [
  {
    id: 'PLu0W_9lII9agq5TrH9XLIKQvv0iaF2X3w',
    title: 'Sigma Web Development Course (HTML, CSS, JS, React)',
    channel: 'CodeWithHarry',
    category: '',
    thumbnail: 'https://images.unsplash.com/photo-1593720213428-28a5b9e94613?w=800&auto=format&fit=crop&q=60',
    totalVideos: 30,
    totalSeconds: 30 * 18 * 60,
    totalDurationFormatted: '9h 0m',
    targetDays: 30,
    videos: Array.from({ length: 30 }, (_, i) => ({
      id: `demo_webdev_${i + 1}`,
      youtubeId: i === 0 ? 'tVzUXW6siu0' : 'kJEsTjH5mVg',
      position: i + 1,
      title: i === 0 ? 'Introduction to Web Dev, HTML & Tools' : i === 1 ? 'HTML Basics, Tags, Elements & Boilerplate' : i === 2 ? 'CSS Selectors, Box Model & Flexbox' : `Lecture ${i + 1}: Frontend & React Fundamentals Part ${i + 1}`,
      durationSeconds: (15 + (i % 12)) * 60,
      durationFormatted: `${15 + (i % 12)}m`,
      thumbnail: `https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=500&auto=format&fit=crop&q=60`,
      watched: i < 5,
      watchedAt: i < 5 ? new Date(Date.now() - (5 - i) * 86400000).toISOString() : null,
      notes: i === 0 ? 'HTML forms, meta tags, and Chrome DevTools setup.' : '',
    })),
  },
  {
    id: 'PLfqMhTWNBTe0b2nM6JHVCnFa64j46Uu03',
    title: 'Complete C++ & DSA Course for Placements',
    channel: 'Apna College',
    category: '',
    thumbnail: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800&auto=format&fit=crop&q=60',
    totalVideos: 40,
    totalSeconds: 40 * 25 * 60,
    totalDurationFormatted: '16h 40m',
    targetDays: 45,
    videos: Array.from({ length: 40 }, (_, i) => ({
      id: `demo_dsa_${i + 1}`,
      youtubeId: 'z9bZufPHFLU',
      position: i + 1,
      title: i === 0 ? 'C++ Setup, Variables & Data Types' : i === 1 ? 'Loops, Conditionals & Patterns' : i === 2 ? 'Functions & Bit Manipulation' : `Lecture ${i + 1}: Data Structures & Algorithms Topic ${i + 1}`,
      durationSeconds: (20 + (i % 15)) * 60,
      durationFormatted: `${20 + (i % 15)}m`,
      thumbnail: `https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=500&auto=format&fit=crop&q=60`,
      watched: i < 8,
      watchedAt: i < 8 ? new Date(Date.now() - (8 - i) * 86400000).toISOString() : null,
      notes: '',
    })),
  },
  {
    id: 'PL-osiE80TeTt2d9bfVy4422744PEFLgkZ',
    title: 'Python Complete Masterclass & Projects',
    channel: 'Corey Schafer',
    category: '',
    thumbnail: 'https://images.unsplash.com/photo-1526379095098-d400fd0bf935?w=800&auto=format&fit=crop&q=60',
    totalVideos: 25,
    totalSeconds: 25 * 22 * 60,
    totalDurationFormatted: '9h 10m',
    targetDays: 25,
    videos: Array.from({ length: 25 }, (_, i) => ({
      id: `demo_py_${i + 1}`,
      youtubeId: 'YYXdXT2l-Gg',
      position: i + 1,
      title: `Python Tutorial ${i + 1}: Core Concepts, OOP & Automation`,
      durationSeconds: (18 + (i % 10)) * 60,
      durationFormatted: `${18 + (i % 10)}m`,
      thumbnail: `https://images.unsplash.com/photo-1526379095098-d400fd0bf935?w=500&auto=format&fit=crop&q=60`,
      watched: false,
      watchedAt: null,
      notes: '',
    })),
  }
];
