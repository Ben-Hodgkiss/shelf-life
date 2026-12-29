---
collection: ideas
name: Ideas
key: random
backup: yes
---

What we would like the app to do next, from the Ideas page.

## Fields

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `text` | text | yes | The idea |
| `list` | one of: next, idea, done | yes | Which list it is on |
| `by` | person or blank | yes | Who added it. Blank for the ones there from the start |
| `at` | date | yes | When it was added |
| `likes` | map of yes or no | yes | Whose hearts it has, by person. `false` is a heart taken off again |
