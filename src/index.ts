import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { getChannelInfo, getRecentVideos } from "./youtube-api.js";
import { getTranscript, getTranscriptsForVideos } from "./transcript.js";
import { parseVideoId, formatTimestamp, formatDuration } from "./utils.js";

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
const SUPADATA_API_KEY = process.env.SUPADATA_API_KEY;

const server = new McpServer({
  name: "youtube-summary",
  version: "1.0.0",
});

function youtubeKeyError() {
  return {
    content: [
      {
        type: "text" as const,
        text: "YouTube API key is not configured. Set the YOUTUBE_API_KEY environment variable.",
      },
    ],
    isError: true,
  };
}

// Tool 1: Get channel info and recent videos
server.tool(
  "get_channel_videos",
  "Get information about a YouTube channel and its recent videos. Accepts a channel URL (e.g. https://youtube.com/@handle), a handle (e.g. @handle), or a channel ID (e.g. UCxxxxxx).",
  {
    channel: z
      .string()
      .describe(
        "YouTube channel URL, handle (e.g. @mkbhd), or channel ID (e.g. UCBcRF18a7Qf58cCRy5xuWwQ)"
      ),
    maxResults: z
      .number()
      .min(1)
      .max(50)
      .default(10)
      .describe("Maximum number of recent videos to return (1-50, default 10)"),
  },
  async ({ channel, maxResults }) => {
    if (!YOUTUBE_API_KEY) return youtubeKeyError();

    try {
      const channelInfo = await getChannelInfo(channel, YOUTUBE_API_KEY);
      const videos = await getRecentVideos(
        channelInfo.id,
        maxResults,
        YOUTUBE_API_KEY
      );

      const lines = [
        `Channel: ${channelInfo.title}`,
        `Channel ID: ${channelInfo.id}`,
        `Description: ${channelInfo.description}`,
        `Subscribers: ${channelInfo.subscriberCount}`,
        `Total Videos: ${channelInfo.videoCount}`,
        "",
        `Recent Videos (${videos.length}):`,
        ...videos.map(
          (v, i) =>
            `${i + 1}. [${v.id}] ${v.title} (published: ${v.publishedAt})`
        ),
      ];

      return { content: [{ type: "text", text: lines.join("\n") }] };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Tool 2: Get transcript for a single video
server.tool(
  "get_video_transcript",
  "Get the transcript (captions/subtitles) for a specific YouTube video. Accepts a video URL or video ID. Returns the full transcript text with timestamps. Not all videos have transcripts available.",
  {
    videoId: z
      .string()
      .describe(
        "YouTube video URL (e.g. https://youtube.com/watch?v=xxx) or video ID (e.g. dQw4w9WgXcQ)"
      ),
    lang: z
      .string()
      .optional()
      .describe(
        "Language code for the transcript (e.g. 'en', 'es'). If not specified, returns the default transcript."
      ),
  },
  async ({ videoId: videoInput, lang }) => {
    let videoId: string;
    try {
      videoId = parseVideoId(videoInput);
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: error instanceof Error ? error.message : String(error),
          },
        ],
        isError: true,
      };
    }

    const result = await getTranscript(videoId, lang, SUPADATA_API_KEY);

    if (!result.success) {
      return {
        content: [{ type: "text" as const, text: result.reason }],
        isError: true,
      };
    }

    const lastSegment = result.segments[result.segments.length - 1];
    const totalDuration = lastSegment
      ? lastSegment.offset + lastSegment.duration
      : 0;

    const lines = [
      `Transcript for video ${videoId}:`,
      "",
      ...result.segments.map(
        (s) => `[${formatTimestamp(s.offset)}] ${s.text}`
      ),
      "",
      `Total segments: ${result.segments.length}`,
      `Total duration: ${formatDuration(totalDuration)}`,
    ];

    return { content: [{ type: "text", text: lines.join("\n") }] };
  }
);

// Tool 3: Get transcripts for recent videos from a channel
server.tool(
  "get_channel_transcripts",
  "Get transcripts for recent videos from a YouTube channel. Fetches the channel's recent videos and retrieves the transcript for each. Videos without available transcripts are noted but do not cause failure. Returns all available transcript text for analysis and summarization.",
  {
    channel: z
      .string()
      .describe(
        "YouTube channel URL, handle (e.g. @mkbhd), or channel ID"
      ),
    maxVideos: z
      .number()
      .min(1)
      .max(10)
      .default(5)
      .describe(
        "Maximum number of recent videos to fetch transcripts for (1-10, default 5). Each transcript can be long, so keep this reasonable."
      ),
    lang: z
      .string()
      .optional()
      .describe(
        "Preferred language code for transcripts (e.g. 'en'). Falls back to default if not available."
      ),
  },
  async ({ channel, maxVideos, lang }) => {
    if (!YOUTUBE_API_KEY) return youtubeKeyError();

    try {
      const channelInfo = await getChannelInfo(channel, YOUTUBE_API_KEY);
      const videos = await getRecentVideos(
        channelInfo.id,
        maxVideos,
        YOUTUBE_API_KEY
      );

      if (videos.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: `Channel "${channelInfo.title}" has no videos.`,
            },
          ],
        };
      }

      const transcriptResults = await getTranscriptsForVideos(
        videos,
        lang,
        SUPADATA_API_KEY
      );

      const successCount = transcriptResults.filter(
        (r) => r.result.success
      ).length;

      const sections: string[] = [
        `Channel: ${channelInfo.title}`,
        `Transcripts for ${successCount}/${transcriptResults.length} recent videos:`,
      ];

      for (const { video, result } of transcriptResults) {
        sections.push("");
        sections.push("========================================");
        sections.push(`Video: ${video.title}`);
        sections.push(`Video ID: ${video.id}`);
        sections.push(`Published: ${video.publishedAt}`);

        if (result.success) {
          sections.push("Transcript:");
          for (const s of result.segments) {
            sections.push(`[${formatTimestamp(s.offset)}] ${s.text}`);
          }
        } else {
          sections.push(`Transcript: [NOT AVAILABLE - ${result.reason}]`);
        }
      }

      sections.push("========================================");

      return { content: [{ type: "text", text: sections.join("\n") }] };
    } catch (error) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Error: ${error instanceof Error ? error.message : String(error)}`,
          },
        ],
        isError: true,
      };
    }
  }
);

// Start the server
const transport = new StdioServerTransport();
await server.connect(transport);
