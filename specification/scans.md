---
collection: scans
name: Scan log
key: random
backup: no
---

How each scan went, for fixing problems later. Counts, page numbers and errors only. Never pictures, titles or ingredients.

There are two kinds. `mode` is `page` for one recipe photographed from its card, which only has the fields up to `secs`. The rest are from "Add recipes from a book".

## Fields

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `at` | date | yes | When it started |
| `ver` | text | yes | Date of the log's layout, from `js/services/scan-log.js` |
| `dev` | text | yes | Kind of device, such as `iOS 18.7` |
| `mode` | text or blank | yes | `index`, `cards`, `hand` or `page`. Blank if nothing was read |
| `book` | text or blank | yes | ID of the book. Blank if nothing was read |
| `model` | text or blank | yes | The Claude model that read it |
| `photos` | number | yes | Photos added |
| `outcome` | text | yes | `open`, `saved` or `discarded`. For a page, `read` or the error |
| `secs` | number | no | For a page, how long reading took |
| `videos` | list of video | no | Each film added |
| `pics` | pictures | no | What happened to the pictures before reading |
| `read` | reading | no | How reading went |
| `index` | index check | no | What was made of the page numbers. Empty if it was not an index |
| `recipes` | recipe counts | no | What was found, and what was done with it |

## video

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `mb` | number | yes | Size of the file |
| `type` | text or blank | yes | Kind of file, such as `video/quicktime` |
| `tries` | list of text | no | Errors before it opened |
| `took` | number | no | Seconds to find the pages |
| `way` | text or blank | no | Which way of opening it worked. Blank if none did |
| `secs` | number | no | Length |
| `w` | number | no | Width |
| `h` | number | no | Height |
| `samples` | number | no | Frames looked at |
| `still` | number | no | Still moments found |
| `pages` | number | no | Pages kept |

## pictures

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `found` | number | yes | Added, or taken from films |
| `removed` | number | yes | Taken out by hand |
| `removedSoft` | number | yes | Of those, how many had been marked as soft or blurry |
| `moved` | number | yes | Moved by hand |
| `soft` | number | yes | Marked as soft |
| `blurry` | number | yes | Marked as blurry |

## reading

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `sent` | number | yes | Pictures sent to Claude |
| `ok` | number | yes | Pictures read |
| `failed` | map of number | yes | How many failed, by error |
| `secs` | number | yes | How long it took |

## index check

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `pages` | list of number | no | Page numbers read |
| `missing` | list of number | no | Page numbers that look missing |
| `unnumbered` | number | no | Pictures with no page number |
| `workedOut` | number | no | Page numbers worked out from the pages either side |
| `notes` | number | no | Warnings shown |
| `order` | text | no | How the pages were put in order |
| `second` | second look or nothing | no | Set if a film was looked at again for missing pages |

## second look

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `stretches` | number | yes | Parts of the film looked at again |
| `sent` | number | yes | Extra pictures read |
| `found` | number | yes | Missing pages found |

## recipe counts

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `found` | number | no | Recipes read |
| `flagged` | number | no | How many needed checking |
| `why` | map of number | no | How many, by reason |
| `removed` | number | no | Taken out by hand |
| `cleared` | number | no | Marked as fine |
| `edited` | number | no | Changed by hand |
| `pagesChosen` | number | no | Page clashes settled |
| `saved` | number | no | Saved |
| `savedFlagged` | number | no | Saved while still needing a look |
