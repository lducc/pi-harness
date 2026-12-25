"""Print the title and the spoken words of a YouTube video as JSON."""
import json, subprocess, sys, tempfile
from pathlib import Path

url = sys.argv[1]
yt = ["uvx", "yt-dlp", "--no-warnings", "--skip-download"]
info = json.loads(subprocess.run([*yt, "--dump-json", url], stdout=subprocess.PIPE, check=True).stdout)
manual, auto = info.get("subtitles") or {}, info.get("automatic_captions") or {}

# "-orig" is what was said. The other automatic tracks are translations, and YouTube soon answers 429 for them.
# A dubbed video has one "-orig" per dub, so the language of the video comes first.
spoken = sorted((k for k in auto if k.endswith("-orig")), key=lambda k: k[:2] != (info.get("language") or "en")[:2])
tracks = [k for k in manual if k.startswith("en")] + spoken + [k for k in manual if k != "live_chat"]
if not tracks:
    sys.exit(f"No captions: {info['title']}")

with tempfile.TemporaryDirectory() as tmp:
    kind = "--write-subs" if tracks[0] in manual else "--write-auto-subs"
    subprocess.run([*yt, "-q", kind, "--sub-langs", tracks[0], "--sub-format", "json3", "-o", f"{tmp}/a", url], check=True)
    events = json.loads(next(Path(tmp).glob("*.json3")).read_text())["events"]

words = " ".join("".join(seg.get("utf8", "") for seg in e.get("segs", [])) for e in events).split()
print(json.dumps({"title": info["title"], "language": tracks[0], "transcript": " ".join(words)}, ensure_ascii=False, indent=2))
