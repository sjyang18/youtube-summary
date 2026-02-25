import type {
  TranscriptResult,
  VideoInfo,
  VideoTranscriptResult,
} from "./types.js";

const SUPADATA_BASE = "https://api.supadata.ai/v1/youtube/transcript";

const MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [2000, 5000, 10000];

function isTransientError(status: number): boolean {
  return status >= 500 || status === 429;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getTranscript(
  videoId: string,
  lang?: string,
  apiKey?: string
): Promise<TranscriptResult> {
  if (!apiKey) {
    return {
      success: false,
      reason:
        "Supadata API key is not configured. Set the SUPADATA_API_KEY environment variable.",
    };
  }

  const params = new URLSearchParams({ videoId });
  if (lang) params.set("lang", lang);
  const url = `${SUPADATA_BASE}?${params}`;

  let lastError = "";

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (attempt > 0) {
      const delay = RETRY_DELAYS_MS[attempt - 1];
      console.error(
        `Retry ${attempt}/${MAX_RETRIES} for video '${videoId}' after ${delay}ms...`
      );
      await sleep(delay);
    }

    try {
      const resp = await fetch(url, {
        headers: { "x-api-key": apiKey },
      });

      // Definitive failures — do not retry
      if (resp.status === 206) {
        return {
          success: false,
          reason: `No transcript available for video '${videoId}'.`,
        };
      }

      if (resp.status === 404) {
        return {
          success: false,
          reason: `Video '${videoId}' not found or inaccessible.`,
        };
      }

      // Transient failures — retry
      if (!resp.ok) {
        const body = await resp.text();
        lastError = `Supadata API error (${resp.status}): ${body}`;
        if (isTransientError(resp.status)) {
          continue;
        }
        return { success: false, reason: lastError };
      }

      const data = await resp.json();
      const content = data.content;

      if (!Array.isArray(content) || content.length === 0) {
        return {
          success: false,
          reason: `No transcript segments returned for video '${videoId}'.`,
        };
      }

      // Supadata returns offset/duration in milliseconds, convert to seconds
      return {
        success: true,
        segments: content.map((s: any) => ({
          text: s.text ?? "",
          offset: (s.offset ?? 0) / 1000,
          duration: (s.duration ?? 0) / 1000,
        })),
      };
    } catch (error) {
      lastError =
        error instanceof Error
          ? error.message
          : "Unknown error fetching transcript";
      // Network errors are transient — retry
      continue;
    }
  }

  return {
    success: false,
    reason: `Failed after ${MAX_RETRIES} retries: ${lastError}`,
  };
}

export async function getTranscriptsForVideos(
  videos: VideoInfo[],
  lang?: string,
  apiKey?: string
): Promise<VideoTranscriptResult[]> {
  const results = await Promise.allSettled(
    videos.map((video) => getTranscript(video.id, lang, apiKey))
  );

  return videos.map((video, i) => {
    const result = results[i];
    if (result.status === "fulfilled") {
      return { video, result: result.value };
    }
    return {
      video,
      result: {
        success: false as const,
        reason:
          result.reason instanceof Error
            ? result.reason.message
            : "Unexpected error",
      },
    };
  });
}
