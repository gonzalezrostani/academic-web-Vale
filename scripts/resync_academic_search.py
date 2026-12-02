#!/usr/bin/env python3
"""Regenerate static/site/js/search-data.js from the seven portfolio pages.

Run with Python 3 and beautifulsoup4 after editing their content/_index.md files.
Hugo serves the checked-in index and does not require Python to build the site.
"""

import json
from pathlib import Path

from bs4 import BeautifulSoup


ROOT = Path(__file__).resolve().parents[1]
PAGES = {
    "/award/": "Awards and Grants",
    "/research/": "Research areas",
    "/news/": "News & Events",
    "/resources/": "Research Toolkit",
    "/courses/": "Teaching and mentorship",
    "/publications/": "Publications & papers",
    "/": "Home",
}


def text(element):
    return " ".join(element.stripped_strings) if element else ""


def content(route):
    source = ROOT / "content" / route.strip("/") / "_index.md"
    markup = source.read_text(encoding="utf-8")
    first, _, body = markup.partition("\n")
    if first.strip() in ("---", "+++"):
        _, closing, markup = body.partition("\n" + first.strip() + "\n")
        if not closing:
            raise ValueError(f"Unclosed front matter in {source}")
    soup = BeautifulSoup(markup, "html.parser")
    for element in soup.select("script, style, template"):
        element.decompose()
    if soup.h1 is None:
        raise ValueError(f"Missing page heading in {source}")
    return soup


def page_records(route, page_name):
    soup = content(route)
    records = []
    seen = set()

    def add(title, body, anchor="", kind=None, meta="", detail="", heading_only="", collapsed=None, page=False):
        title = " ".join(title.split())
        if not title or (title, anchor) in seen:
            return
        seen.add((title, anchor))
        url = route + ("#" + anchor if anchor else "")
        record = {"title": title, "text": body, "url": url, "page": page_name, "kind": kind or page_name}
        if meta:
            record["meta"] = meta
        if detail:
            record["detail"] = route + "#" + detail
            if collapsed is None:
                record["headingOnly"] = heading_only
            else:
                record["collapsedText"] = collapsed
        if page:
            record["isPage"] = True
        records.append(record)

    def section(element, kind=None):
        heading = element.select_one("h1,h2,h3,h4") or element.select_one("summary")
        if heading:
            anchor = element.get("id") or heading.get("id") or element.get("aria-labelledby", "")
            add(text(heading), text(element), anchor, kind)

    description = text(soup) if route == "/" else text(soup.select_one(".page-head p"))
    add(page_name, description, meta=text(soup.h1), page=True)

    if route == "/publications/":
        for row in soup.select(".rp-paper"):
            title = text(row.h3)
            citation = text(row.select_one(".rp-citation"))
            topics = text(row.select_one(".rp-topics"))
            abstract = row.select_one(".rp-abstract[id]")
            add(title, text(row), row["id"], "Paper", citation,
                detail=abstract["id"] if abstract else "", heading_only=citation + " " + topics)
            for resumen in row.select(".rp-abstract[lang=es][id]"):
                add(title + " — Resumen", text(resumen), resumen["id"], "Resumen", citation)
    elif route == "/research/":
        for area in soup.select(".rp-area"):
            section(area, "Research area")
        writing = soup.select_one("#research-public-writing")
        if writing:
            section(writing, "Public writing")
            for essay in writing.select(".rp-writing li"):
                add(text(essay.a), text(essay), essay.get("id", writing["id"]), "Essay", text(essay.span))
    elif route == "/news/":
        for event in soup.select(".news-event"):
            meta = text(event.select_one(".news-date")) + " · " + text(event.select_one(".news-kind"))
            add(text(event.select_one(".news-event-text")), text(event), event["id"], "News", meta)
    elif route in ("/award/", "/courses/", "/resources/"):
        for row in soup.select("article"):
            heading = row.select_one("h2,h3")
            if not heading:
                continue
            kind = {"/award/": "Award", "/courses/": "Teaching", "/resources/": "Resource"}[route]
            classes = row.get("class", [])
            if "cl-award-grant" in classes:
                kind = "Grant"
            elif "cl-course-card" in classes:
                kind = "Course"
            body = text(row)
            meta = text(row.select_one(".cl-award-meta,.cl-card-meta,.cl-tool-meta"))
            panel = row.select_one("details[id]")
            if panel:
                # Search concealed terms but only open the panel if the summary did not match.
                for child in list(panel.contents):
                    if child.name != "summary":
                        child.extract()
            add(text(heading), body, row.get("id") or heading["id"], kind, meta,
                detail=panel["id"] if panel else "", collapsed=text(row))
        for extra in soup.select("#teaching-philosophy,#teaching-guest-lectures"):
            section(extra)
    else:
        for heading in soup.select("#biography h3[id]"):
            paragraphs = []
            for sibling in heading.find_next_siblings():
                if sibling.name in ("h2", "h3"):
                    break
                paragraphs.append(text(sibling))
            add(text(heading), " ".join(paragraphs), heading["id"], "Biography")
        for block in soup.select("section[id],article[id],details[id]"):
            section(block)
        for link in soup.select("a[href]"):
            label = (link.get("aria-label") or link.get("title") or text(link)).strip().lower()
            if "curriculum vitae" in label or label == "cv":
                records.append({"title": "Curriculum vitae (CV)", "text": "González-Rostani CV curriculum vitae",
                                "page": page_name, "kind": "CV", "url": link["href"]})
                break
    return records


def main():
    records = [record for route, name in PAGES.items() for record in page_records(route, name)]
    data = json.dumps(records, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    target = ROOT / "static/site/js/search-data.js"
    target.write_text("window.VGR_SEARCH_INDEX=" + data + ";\n", encoding="utf-8")
    print(f"Indexed {len(records)} entries from {len(PAGES)} pages.")


if __name__ == "__main__":
    main()
