import type { ChannelIdentifier } from "./types.js";

export function parseChannelIdentifier(input: string): ChannelIdentifier {
  const trimmed = input.trim();

  // Try parsing as URL
  try {
    const url = new URL(trimmed);
    if (url.hostname === "www.youtube.com" || url.hostname === "youtube.com") {
      const path = url.pathname;

      // /channel/UCxxxxxx
      const channelMatch = path.match(/^\/channel\/(UC[\w-]+)/);
      if (channelMatch) {
        return { type: "id", value: channelMatch[1] };
      }

      // /@handle
      const handleMatch = path.match(/^\/@([\w.-]+)/);
      if (handleMatch) {
        return { type: "handle", value: `@${handleMatch[1]}` };
      }

      // /c/customname
      const customMatch = path.match(/^\/c\/([\w.-]+)/);
      if (customMatch) {
        return { type: "handle", value: `@${customMatch[1]}` };
      }

      // /user/username
      const userMatch = path.match(/^\/user\/([\w.-]+)/);
      if (userMatch) {
        return { type: "username", value: userMatch[1] };
      }
    }
  } catch {
    // Not a URL, continue to other checks
  }

  // Bare channel ID
  if (/^UC[\w-]{22}$/.test(trimmed)) {
    return { type: "id", value: trimmed };
  }

  // Bare handle (with or without @)
  if (trimmed.startsWith("@")) {
    return { type: "handle", value: trimmed };
  }

  // Assume it's a handle if nothing else matched
  return { type: "handle", value: `@${trimmed}` };
}

export function parseVideoId(input: string): string {
  const trimmed = input.trim();

  // Try parsing as URL
  try {
    const url = new URL(trimmed);
    if (url.hostname === "www.youtube.com" || url.hostname === "youtube.com") {
      // /watch?v=videoId
      const v = url.searchParams.get("v");
      if (v) return v;

      // /shorts/videoId
      const shortsMatch = url.pathname.match(/^\/shorts\/([\w-]+)/);
      if (shortsMatch) return shortsMatch[1];

      // /embed/videoId
      const embedMatch = url.pathname.match(/^\/embed\/([\w-]+)/);
      if (embedMatch) return embedMatch[1];
    }

    // youtu.be/videoId
    if (url.hostname === "youtu.be") {
      return url.pathname.slice(1);
    }
  } catch {
    // Not a URL
  }

  // Bare video ID (typically 11 chars, but can vary)
  if (/^[\w-]{10,12}$/.test(trimmed)) {
    return trimmed;
  }

  throw new Error(
    `'${input}' does not appear to be a valid YouTube video URL or ID.`
  );
}

export function formatTimestamp(offsetSeconds: number): string {
  const totalSeconds = Math.floor(offsetSeconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function formatDuration(totalSeconds: number): string {
  const total = Math.floor(totalSeconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);
  return parts.join(" ");
}
