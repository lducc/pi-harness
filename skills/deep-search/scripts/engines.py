"""Search engines that still answer when the API searches run dry.

python3 engines.py "query" [--engine bing|ddg|gnews] [--lang vi]

Prints one result per line: engine | title | url | date. site:, filetype: and "exact phrase" work where the engine knows them.
"""
import argparse, html, re, sys
from urllib.parse import parse_qs, quote, urlparse
from urllib.request import Request, urlopen

BROWSER = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"


def get(url):
    with urlopen(Request(url, headers={"User-Agent": BROWSER}), timeout=20) as page:
        return page.read().decode("utf-8", "ignore")


def rss(url):
    def field(item, name):
        found = re.search(rf"<{name}[^>]*>(.*?)</{name}>", item, re.S)
        return html.unescape(found.group(1)).strip() if found else ""

    items = re.findall(r"<item>(.*?)</item>", get(url), re.S)
    return [(field(item, "title"), field(item, "link"), field(item, "pubDate")) for item in items]


def bing(query, lang):
    return rss(f"https://www.bing.com/search?format=rss&count=30&q={quote(query)}&setlang={lang}")


def gnews(query, lang):
    region = "VN" if lang == "vi" else "US"
    return rss(f"https://news.google.com/rss/search?q={quote(query)}&hl={lang}&gl={region}&ceid={region}:{lang}")


def ddg(query, _lang):
    page = get(f"https://html.duckduckgo.com/html/?q={quote(query)}")
    rows = []
    for link, title in re.findall(r'class="result__a" href="([^"]+)"[^>]*>(.*?)</a>', page, re.S):
        target = parse_qs(urlparse(link).query).get("uddg", [link])[0]
        rows.append((html.unescape(re.sub(r"<[^>]+>", "", title)), target, ""))
    return rows


ENGINES = {"bing": bing, "ddg": ddg, "gnews": gnews}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("query")
    parser.add_argument("--engine", choices=ENGINES)
    parser.add_argument("--lang", default="en")
    args = parser.parse_args()
    for name in [args.engine] if args.engine else ENGINES:
        try:
            rows = ENGINES[name](args.query, args.lang)
        except OSError as e:  # one blocked engine should not stop the others
            print(f"{name} | FAILED: {e}", file=sys.stderr)
            continue
        if not rows:
            print(f"{name} | no results, maybe blocked or limited", file=sys.stderr)
        for row in rows:
            print(name, *row, sep=" | ")


main()
