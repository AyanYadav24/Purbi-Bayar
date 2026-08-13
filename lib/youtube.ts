export function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();

  // Already a raw video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  let url: URL;

  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\.|^m\./, "");

  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return id || null;
  }

  if (host === "youtube.com" || host === "music.youtube.com") {
    const vParam = url.searchParams.get("v");

    if (vParam) {
      return vParam;
    }

    const pathMatch = url.pathname.match(
      /^\/(embed|shorts|live)\/([a-zA-Z0-9_-]{11})/
    );

    if (pathMatch) {
      return pathMatch[2];
    }
  }

  return null;
}

export async function fetchYoutubeOEmbed(
  videoId: string
): Promise<{ title: string; author: string } | null> {
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${videoId}`
  )}&format=json`;

  const response = await fetch(oembedUrl);

  if (!response.ok) {
    return null;
  }

  const data = await response.json();

  return {
    title: typeof data.title === "string" ? data.title : "",
    author: typeof data.author_name === "string" ? data.author_name : "",
  };
}
