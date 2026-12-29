---
collection: settings
name: Settings
key: name
backup: yes
---

Odds and ends. Each document is a different thing, so each has its own table.

## birthdays

For the stamp and the hint in the search box. The real ones must never be in this repo.

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `list` | list of birthday | yes | One for each person or pet |

## tags

A copy of the fixed list of tags. The app does not read it. The list it uses is in `js/lib/tags.js`.

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `groups` | map of list of text | yes | Each group, such as Cuisine, and its tags |

## birthday

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `day` | number | yes | Day of the month |
| `month` | number | yes | Month, with January as 1 |
| `words` | text | yes | What the stamp says |
| `hint` | text | no | What the search box suggests. Left out, it is birthday cake |
