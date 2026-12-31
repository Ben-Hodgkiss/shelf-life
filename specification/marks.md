---
collection: marks
name: Marks
key: recipe ID
backup: yes
---

What the household has said about a recipe. It is kept apart from the recipe, so scanning or tagging again never overwrites it. A recipe nobody has marked has no document.

## Fields

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `fav` | who and when or nothing | no | Set if it is a favourite |
| `shortlist` | who and when or nothing | no | Set if it is on the shortlist, for planning what to cook. The app stops at 10 |
| `hide` | who and when or nothing | no | Set if it is "not for us", which leaves it out of every search |
| `add` | list of text | no | Tags we have added |
| `drop` | list of text | no | Tags Claude chose that we have taken off |

A recipe that is "not for us" is never a favourite or on the shortlist.

## who and when

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `by` | person or blank | yes | Who did it |
| `at` | date | yes | When. The newest come first on the Favourites page |
