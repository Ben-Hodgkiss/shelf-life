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

## birthday

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `day` | number | yes | Day of the month |
| `month` | number | yes | Month, with January as 1 |
| `words` | text | yes | What the stamp says |
| `hint` | text | no | What the search box suggests. Left out, it is birthday cake |
