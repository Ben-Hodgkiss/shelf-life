---
collection: books
name: Books
key: book ID
backup: yes
---

One document for each book on the shelf. The ID never changes, even if the title does. Books added in the app get a random one. The first ones have readable ones, such as `gousto`.

## Fields

| Field | Type | Needed | What it is |
| --- | --- | --- | --- |
| `full` | text | yes | The title |
| `short` | text | yes | The name on the spine, up to 24 characters |
| `order` | number | yes | Its place on the shelf, lowest first |
| `theme` | text | yes | Type of cooking, such as Air fryer |
| `color` | text | yes | Colour of the spine, such as `#0b6a45` |
| `light` | yes or no | yes | Whether the spine is pale, so needs dark writing |
| `done` | yes or no | yes | Whether every recipe has been added, which hides it from the scanning list |
| `series` | text or blank | no | Groups books in lists. Blank is no series. Left out, it is worked out from the title |
| `whole` | yes or no | no | Whether pictures are of whole recipes instead of an index. Left out, only `gousto` and `family` are |
| `hand` | yes or no | no | Whether it is handwritten, so is read by a stronger model. Only matters if `whole`. Left out, all but `gousto` are |
| `todo` | text or blank | no | A note to ourselves, which shows under Needs a look |
