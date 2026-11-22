---
name: deep-search
description: Find a specific thing on the web that the first searches miss, such as an official decision, a full name list, a PDF appendix, a dataset, a deadline, a number, a person's record or a deleted page. Use it before ever saying "not online", "not published" or "not found", and whenever news coverage gives only summaries of a primary document.
---

# Deep search

Summaries and snippets are not the source. Keep going until you hold the primary document or have worked through the ladder below.

## Endurance
- A find-the-document task gets up to about 40 tool calls or 30 minutes. It is not exploration, so the 5-8 call budget in AGENTS.md does not apply.
- Every ~10 calls, write one progress line: what you know, the current hypothesis, the next rung.
- Say "not found" only after trying every rung that fits, and list the rungs you tried with what each returned. Name who holds the document (office, journal, organiser) so the user can ask.
- A blocked source is a reason to switch source, not to stop. Never try to defeat a CAPTCHA or an explicit bot block (e.g. Reddit); move to the next rung.

## Hypothesis first
Before searching more, write down who must have published the primary version and in what form. Example: "news covers 99 honourees without names, so the full list is an appendix to the city's award decision, so it sits on the city's document server". Search for that document, not for the topic.

## The ladder
1. API search with several phrasings: `ketch search "q"`, then `--multi`. Use the document's own words (in Vietnamese: "danh sách", "quyết định", "phụ lục", "số ... /QĐ-"), exact quotes, the year, and both languages.
2. Read whole pages, not snippets. Save each promising article to a file and grep it; do not trim it first.
   ```bash
   mkdir -p /tmp/ds && cd /tmp/ds
   UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
   curl -sL -A "$UA" "$URL" -o a1.html     # or: ketch scrape "$URL" > a1.md
   grep -oiE '(Quyết định|Số:?)[^<]{0,80}|/QĐ-[A-Z]+|[^"]+\.(pdf|docx?|xlsx?)' a1.html | sort -u
   ```
   Look for document numbers, dates, issuing office and attachment links.
3. Search operators on engines that keep them: `python3 scripts/engines.py 'site:example.gov.vn "6305"' --lang vi` (Bing RSS, DuckDuckGo HTML, Google News RSS). Use `site:`, `filetype:pdf` and the exact number. `site:` results also teach you a server's file naming.
4. The site's own index: `/sitemap.xml` (often sharded by month), RSS feeds, the site search (read the form in the HTML to get the parameter name), and JSON endpoints called from the page's JS (grep for `/api/`).
5. Probe the URL pattern. Once you know how the server names files (e.g. `.../VanBan/<y>/<m>/<d>/QD-<n>-<y>.pdf`), check nearby numbers and dates. Keep the range small and pause between requests:
   ```bash
   for n in 6303 6304 6305 6306; do for d in 17 18 19; do
     u="https://host/path/2026/11/$d/QD-$n-2026.pdf"
     [ "$(curl -s -o /dev/null -w '%{http_code}' -m 15 "$u")" = 200 ] && echo "$u"
   done; sleep 0.3; done
   ```
6. Archives: `http://web.archive.org/cdx/search/cdx?url=host/path/*&output=text&fl=original,timestamp,statuscode&limit=500`, and archive.today. On HTTP 429, wait and narrow the prefix.
7. JS-rendered pages: `ketch scrape` with the browser backend (`ketch browser`), or read the API call the page makes.
8. Other holders: the issuer's sub-units, mirrors (legal databases, university pages that repost their own winners), the organiser's social pages.

## Verify before reporting
- Download the primary file into the project (e.g. `~/personal/`) and extract it with code (`pdftotext -layout`), not by eye.
- Check completeness mechanically: expected count, sequential numbering, no empty fields.
- Cross-check 2-3 entries against independent reports.
- Record the URL, issuer, number and date in the project's NOTES.md, plus one line on how it was found.

Worked example (2026-11-23): Hanoi's 99 thủ khoa list. Ladder 1 gave only summaries. Rung 2 found "Quyết định số 6305/QĐ-UBND ngày 17/11/2026" inside an article. Rung 3 (`site:datafiles.hanoi.gov.vn`) showed the naming `gov-hni/6244/VanBan/2026/11/17/QD-6302-2026.pdf`. Rung 5 found `.../2026/11/18/QD-6305-2026.pdf`. pdftotext gave 99 numbered entries.
