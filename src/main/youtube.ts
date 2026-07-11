export interface AmbientVideo {
  videoId: string;
  title: string;
}

const SEARCH_ENDPOINT = "https://www.googleapis.com/youtube/v3/search";

async function search(apiKey: string, query: string, maxResults: number): Promise<AmbientVideo[]> {
  const url = new URL(SEARCH_ENDPOINT);
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("videoEmbeddable", "true");
  url.searchParams.set("videoDuration", "long");
  url.searchParams.set("safeSearch", "none");
  url.searchParams.set("maxResults", String(maxResults));
  url.searchParams.set("q", query);
  url.searchParams.set("key", apiKey);

  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`YouTube API error ${res.status}: ${body.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    items?: Array<{ id: { videoId: string }; snippet: { title: string } }>;
  };
  return (data.items ?? []).map((item) => ({
    videoId: item.id.videoId,
    title: item.snippet.title,
  }));
}

export async function searchAmbientVideo(
  apiKey: string,
  query: string,
): Promise<AmbientVideo | null> {
  const results = await search(apiKey, query, 3);
  return results[0] ?? null;
}

export async function validateYoutubeKey(apiKey: string): Promise<string | null> {
  try {
    await search(apiKey, "nature ambience", 1);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}
