import { google } from "googleapis";
import type { ChannelInfo, VideoInfo } from "./types.js";
import { parseChannelIdentifier } from "./utils.js";

export async function getChannelInfo(
  input: string,
  apiKey: string
): Promise<ChannelInfo> {
  const youtube = google.youtube({ version: "v3", auth: apiKey });
  const parsed = parseChannelIdentifier(input);

  const params: Record<string, string | string[]> = {
    part: ["snippet", "statistics"],
  };

  if (parsed.type === "id") {
    params.id = [parsed.value];
  } else if (parsed.type === "handle") {
    params.forHandle = parsed.value;
  } else {
    params.forUsername = parsed.value;
  }

  const response = await youtube.channels.list(params as any);
  const items = response.data.items;

  if (!items || items.length === 0) {
    // If handle lookup failed, try as username
    if (parsed.type === "handle") {
      const retryParams: Record<string, string | string[]> = {
        part: ["snippet", "statistics"],
        forUsername: parsed.value.replace(/^@/, ""),
      };
      const retryResponse = await youtube.channels.list(retryParams as any);
      const retryItems = retryResponse.data.items;
      if (retryItems && retryItems.length > 0) {
        return extractChannelInfo(retryItems[0]);
      }
    }
    throw new Error(
      `Could not find a YouTube channel for '${input}'. Please provide a valid channel URL, handle (@name), or channel ID (UCxxxxxx).`
    );
  }

  return extractChannelInfo(items[0]);
}

function extractChannelInfo(channel: any): ChannelInfo {
  return {
    id: channel.id!,
    title: channel.snippet?.title ?? "",
    description: channel.snippet?.description ?? "",
    subscriberCount: channel.statistics?.hiddenSubscriberCount
      ? "hidden"
      : channel.statistics?.subscriberCount ?? "0",
    videoCount: channel.statistics?.videoCount ?? "0",
    thumbnailUrl: channel.snippet?.thumbnails?.default?.url ?? "",
  };
}

export async function getRecentVideos(
  channelId: string,
  maxResults: number,
  apiKey: string
): Promise<VideoInfo[]> {
  const youtube = google.youtube({ version: "v3", auth: apiKey });

  const response = await youtube.search.list({
    part: ["snippet"],
    channelId,
    order: "date",
    type: ["video"],
    maxResults,
  } as any);

  const items = response.data.items;
  if (!items || items.length === 0) {
    return [];
  }

  return items.map((item: any) => ({
    id: item.id?.videoId ?? "",
    title: item.snippet?.title ?? "",
    description: item.snippet?.description ?? "",
    publishedAt: item.snippet?.publishedAt ?? "",
    thumbnailUrl: item.snippet?.thumbnails?.default?.url ?? "",
  }));
}
