---
name: youtube-transcript
description: Fetch the transcript and title of a YouTube video as JSON. Use when the user provides a YouTube URL and you need the spoken content (captions) for analysis, summarization, quoting, or search.
---

# YouTube transcript

```bash
python3 ~/.pi/agent/skills/youtube-transcript/fetch_transcript.py "<youtube_url>"
```

It prints `title`, `language` and `transcript` as JSON. It takes English captions made by a person when there are any, else the automatic captions in the language that is spoken, so a Vietnamese video comes back in Vietnamese. There are no timestamps.

It runs `yt-dlp` through `uvx`. When YouTube changes something and it stops working, run `uvx yt-dlp@latest --version` once.

To find a video, or list a channel: `uvx yt-dlp --flat-playlist --print '%(id)s %(duration_string)s %(title)s' 'ytsearch5:WORDS'`, or the channel address in place of `ytsearch5:WORDS`.
