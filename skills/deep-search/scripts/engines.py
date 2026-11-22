"""Query search engines that keep working when API search runs dry.

Usage: python3 engines.py "query" [--engine bing|ddg|gnews|all] [--lang vi]
Prints one result per line: engine | title | url | date
Supports operators the engine supports: site:, filetype:, "exact phrase".
"""
import argparse
import html
import re
import sys
import urllib.parse
import urllib.request

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read().decode("utf-8", "ignore")


def tag(item, name):
    m = re.search(rf"<{name}[^>]*>(.*?)</{name}>", item, re.S)
    return html.unescape(m.group(1)).strip() if m else ""


def rss(engine, url):
    for item in re.findall(r"<item>(.*?)</item>", get(url), re.S):
        yield engine, tag(item, "title"), tag(item, "link"), tag(item, "pubDate")


def bing(q, lang):
    yield from rss("bing", f"https://www.bing.com/search?format=rss&count=30&q={urllib.parse.quote(q)}&setlang={lang}")


def gnews(q, lang):
    region = "VN" if lang == "vi" else "US"
    yield from rss("gnews", f"https://news.google.com/rss/search?q={urllib.parse.quote(q)}&hl={lang}&gl={region}&ceid={region}:{lang}")


def ddg(q, lang):
    page = get(f"https://html.duckduckgo.com/html/?q={urllib.parse.quote(q)}")
    for href, title in re.findall(r'class="result__a" href="([^"]+)"[^>]*>(.*?)</a>', page, re.S):
        target = urllib.parse.parse_qs(urllib.parse.urlparse(href).query).get("uddg", [href])[0]
        yield "ddg", html.unescape(re.sub(r"<[^>]+>", "", title)), target, ""


ENGINES = {"bing": bing, "ddg": ddg, "gnews": gnews}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("query")
    ap.add_argument("--engine", default="all", choices=[*ENGINES, "all"])
    ap.add_argument("--lang", default="en")
    args = ap.parse_args()
    names = ENGINES if args.engine == "all" else [args.engine]
    for name in names:
        try:
            rows = list(ENGINES[name](args.query, args.lang))
        except Exception as e:  # one blocked engine should not stop the others
            print(f"{name} | FAILED: {e}", file=sys.stderr)
            continue
        if not rows:
            print(f"{name} | no results (blocked or rate-limited?)", file=sys.stderr)
        for row in rows:
            print(" | ".join(row))


if __name__ == "__main__":
    main()
