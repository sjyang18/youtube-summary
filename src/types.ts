export interface ChannelInfo {
  id: string;
  title: string;
  description: string;
  subscriberCount: string;
  videoCount: string;
  thumbnailUrl: string;
}

export interface VideoInfo {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
  thumbnailUrl: string;
}

export interface TranscriptSegment {
  text: string;
  offset: number;
  duration: number;
}

export type TranscriptResult =
  | { success: true; segments: TranscriptSegment[] }
  | { success: false; reason: string };

export interface VideoTranscriptResult {
  video: VideoInfo;
  result: TranscriptResult;
}

export interface ChannelIdentifier {
  type: "id" | "handle" | "username";
  value: string;
}
