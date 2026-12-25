#!/usr/bin/env -S uv run --quiet --script
# /// script
# dependencies = ["playwright==1.66.0"]
# ///
"""Pictures of a page at desktop and phone width, plus what is measurably broken on it.

shoot http://localhost:8000/today page.html ...
shoot http://localhost:8000/login http://localhost:8000/today --do "p.fill('[name=username]','an'); p.fill('[name=password]','x'); p.keyboard.press('Enter')"

--do runs on the first page before any picture, once per width. p is the Playwright page.
"""
import argparse, re, tempfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import Error, sync_playwright

SIZES = {1440: 900, 390: 844}
PART = 1700  # taller pages become several pictures, so the text stays readable
FAULTS = Path(__file__).resolve().with_name("faults.js").read_text()
SCROLL_DOWN_AND_UP = """async () => {
  for (let y = 0; y < document.body.scrollHeight; y += innerHeight) {
    scrollTo(0, y)
    await new Promise((done) => setTimeout(done, 60))
  }
  scrollTo(0, 0)
}"""


def open_page(p, url, do):
    try:
        p.goto(url)
    except Error as e:
        raise SystemExit(f"Cannot open {url}: {e.message.splitlines()[0]}")
    exec(do, {"p": p})
    p.wait_for_timeout(600)
    p.evaluate(SCROLL_DOWN_AND_UP)  # some pictures only load when they come into view
    p.wait_for_timeout(300)


def take_pictures(p, width, file):
    tall = p.evaluate("document.documentElement.scrollHeight")
    for i, y in enumerate(range(0, min(tall, 5 * PART), PART), 1):
        path = f"{file}-part{i}.png" if tall > PART else f"{file}.png"
        p.screenshot(path=path, full_page=True, clip={"x": 0, "y": y, "width": width, "height": min(PART, tall - y)})
        print(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pages", nargs="+")
    parser.add_argument("--do", default="")
    args = parser.parse_args()
    urls = [page if "://" in page else Path(page).resolve().as_uri() for page in args.pages]
    host = urlparse(urls[0]).netloc
    out = tempfile.mkdtemp(prefix="shoot-", dir="/var/tmp")
    faults = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width, height in SIZES.items():
            phone = width < 500
            p = browser.new_page(viewport={"width": width, "height": height}, is_mobile=phone, has_touch=phone)
            p.on("pageerror", lambda e: faults.append(f"{width} wide, script error: {str(e).splitlines()[0]}"))
            p.on("response", lambda r: r.status >= 400 and urlparse(r.url).netloc == host and faults.append(f"{width} wide, {r.status} from {r.url[:100]}"))
            for n, url in enumerate(urls, 1):
                open_page(p, url, args.do if n == 1 else "")
                name = re.sub(r"\W+", "-", Path(urlparse(url).path).name.removesuffix(".html")).strip("-") or "home"
                take_pictures(p, width, f"{out}/{n}-{name}-{width}")
                found = p.evaluate(FAULTS, width)
                faults += [f"{width} wide, {name}: {fault}" for fault in found[:8]]
                if len(found) > 8:
                    faults.append(f"{width} wide, {name}: and {len(found) - 8} other faults")
        browser.close()
    print("\n".join(dict.fromkeys(faults)) or "Nothing sticks out, is cut off or is missing at either width.")
    print("Now read the pictures. This only finds what can be measured. A bar fixed to the screen shows once, in the first part.")


main()
