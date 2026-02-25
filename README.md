# YouTube Summary MCP Server

A local MCP (Model Context Protocol) server that fetches YouTube channel videos and transcripts, enabling Claude to summarize YouTube content.

## Prerequisites

- Node.js 18+
- [YouTube Data API v3 key](https://console.cloud.google.com/) (free, 10,000 quota units/day)
- [Supadata API key](https://supadata.ai/) (free tier: 100 transcripts/month)

## Setup

```bash
# Install dependencies
npm install

# Build
npm run build
```

## Register with Claude Code

```bash
claude mcp add-json youtube-summary '{
  "type": "stdio",
  "command": "node",
  "args": ["/path/to/youtube-summary/dist/index.js"],
  "env": {
    "YOUTUBE_API_KEY": "your-youtube-api-key",
    "SUPADATA_API_KEY": "your-supadata-api-key"
  }
}'
```

Then restart Claude Code.

## Tools

### `get_channel_videos`

List a channel's recent videos with metadata.

- **Input:** channel URL/handle/ID, maxResults (1-50)
- **Output:** channel info + video list with IDs, titles, publish dates

### `get_video_transcript`

Get the transcript for a single video.

- **Input:** video URL or ID, optional language code
- **Output:** timestamped transcript text

### `get_channel_transcripts`

Get transcripts for a channel's recent videos. This is the primary tool for summarization.

- **Input:** channel URL/handle/ID, maxVideos (1-10), optional language code
- **Output:** channel info + transcripts for each video (skips unavailable ones)

## Usage

Once registered, ask Claude:

- "Summarize the recent content from @channelname"
- "What topics does this channel cover? https://youtube.com/@handle"
- "Get the transcript for https://youtube.com/watch?v=xxx"

## API Keys

### YouTube Data API v3

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create/select a project
3. Enable **YouTube Data API v3** under APIs & Services > Library
4. Create an API key under APIs & Services > Credentials

### Supadata

1. Sign up at [supadata.ai](https://supadata.ai/) (free, no credit card)
2. Copy your API key from the dashboard
