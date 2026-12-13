#!/usr/bin/env python3
"""Writes .pages.yml, the settings file for the editor at https://app.pagescms.org

The editor's forms are generated from content/*.json (one file per page; build.py puts those
words and photos into the pages). Run this again after adding or removing data-edit markers
in src/pages/*.html:

    python3 tools/cms.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

PAGES = [  # order + names shown in the editor
    ("index", "Home"), ("cats", "Cats page"), ("shop", "Shop page"), ("foster", "Foster"),
    ("volunteer", "Volunteer"), ("donate", "Donate"), ("events", "Events page (headings)"),
    ("about", "About"), ("resources", "Resources"), ("spay-neuter", "Spay & neuter"),
    ("fiv", "FIV"), ("contact", "Contact"),
]
KINDS = {"heading": "Heading", "label": "Small label", "text": "Text", "caption": "Photo caption",
         "item": "List item", "question": "Question", "term": "Term", "detail": "Detail",
         "name": "Name", "role": "Role", "photo": "Photo"}

q = json.dumps  # a JSON string is a valid YAML string


def label(key):
    kind, n = re.match(r"([a-z]+)(\d*)$", key).groups()
    return f"{KINDS.get(kind, kind)}{' ' + n if n else ''}"


def field(key, value, pad):
    out = [f"{pad}- name: {key}", f"{pad}  label: {q(label(key))}"]
    if isinstance(value, dict):  # photo
        out += [f"{pad}  type: object", f"{pad}  fields:",
                f"{pad}    - {{ name: image, label: Photo, type: image }}",
                f"{pad}    - {{ name: alt, label: \"Describe the photo (for screen readers)\", type: string }}"]
    elif "<" in value:
        out += [f"{pad}  type: text",
                f"{pad}  description: \"Has formatting code (the bits inside < >). Change the words, leave the code.\""]
    else:
        out += [f"{pad}  type: {'text' if len(value) > 70 else 'string'}"]
    return out


def page_entry(slug, name):
    data = json.loads((ROOT / "content" / f"{slug}.json").read_text())
    out = [f"      - name: page-{slug}", f"        label: {q(name)}", "        type: file",
           f"        path: content/{slug}.json", "        format: json", "        fields:"]
    for n, (sk, vals) in enumerate(data.items(), 1):
        title = next((v for k, v in vals.items() if k.startswith("heading") and isinstance(v, str)), None) \
            or next((v for v in vals.values() if isinstance(v, str)), "")
        title = re.sub(r"<[^>]+>", " ", title).strip()
        title = title if len(title) <= 42 else title[:40].rstrip() + "…"
        out += [f"          - name: {sk}", f"            label: {q(f'Part {n}: {title}')}",
                "            type: object", "            fields:"]
        for k, v in vals.items():
            out += field(k, v, "              ")
    return out


HEAD = """# Settings for the editor at https://app.pagescms.org  (made by tools/cms.py: edit that, not this file)
media:
  - name: photos
    label: Photos
    input: site/assets/img
    output: assets/img
    categories: [image]
    rename: safe
    maxsize: 15MB

settings:
  content:
    merge: true

content:
  - name: events
    label: Events
    icon: Calendar03
    type: file
    path: site/data/events.json
    format: json
    fields:
      - name: events
        label: Events
        description: "Add an event with the + button. Past events move to the 'previously' list on their own, so there is no need to delete them."
        type: object
        list:
          collapsible:
            collapsed: true
            summary: "{date}: {title}"
        fields:
          - { name: title, label: "Event name", type: string, required: true }
          - name: date
            label: Date
            type: date
            required: true
            options:
              format: yyyy-MM-dd
          - { name: time, label: "Time", type: string, description: "As you want it shown, e.g. 1–4 p.m." }
          - { name: where, label: "Where", type: string, description: "Venue name" }
          - { name: with, label: "Hosted with (optional)", type: string, description: "e.g. Good For Her x Streetborn" }
          - { name: body, label: "Description", type: text, description: "Leave an empty line between paragraphs." }
          - name: link
            label: "Button (optional)"
            description: "Shows a button on the event, e.g. to buy tickets. Leave both empty for no button."
            type: object
            fields:
              - { name: label, label: "Button text", type: string }
              - { name: url, label: "Link (https://...)", type: string }

  - name: pages
    label: Pages
    type: group
    items:
"""

lines = []
for slug, name in PAGES:
    lines += page_entry(slug, name)
(ROOT / ".pages.yml").write_text(HEAD + "\n".join(lines) + "\n")
print("wrote .pages.yml")
