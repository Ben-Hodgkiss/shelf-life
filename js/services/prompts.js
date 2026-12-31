// What Claude is asked to do: read each kind of picture, choose tags and suggest meals.
import { state } from '../lib/state.js';
import { bookById } from '../lib/library.js';
import { tagGroups, tagOf } from '../lib/tags.js';

export const cardPrompt = (
  b,
  n,
) => `These images show one recipe from a home cook's own collection ("${b}"), ${n > 1 ? 'photographed as several sides or pages' : 'photographed on one page'}. Some images may be overlapping top and bottom halves of the same page. It may be a printed recipe card or handwritten.
Copy it out for their private recipe collection. Reply with only a JSON array holding one object per recipe shown, normally one:
[{"title":"","serves":"","time":"","ingredients":["200g chicken thighs"],"key":["chicken"],"steps":["..."],"by":"","tips":"","check":""}]
- "ingredients": each line as written, with its quantity. Where a card gives columns for different numbers of people, use the 2 person column and set serves to "2".
- "key": plain names of the main ingredients for searching, without quantities, salt, pepper, oil or water.
- "steps": the method in order, one string per step.
- "by": who created or adapted it, if written. "tips": any hints, tips or notes, kept out of "steps". Look on both pages if two are shown.
- "check": if the method uses a main ingredient that is missing from the ingredients list, or a quantity looks wrong, say so in one short sentence, else "". Never fix it yourself. If the images are clearly sides of two different recipes, "check" is "These sides look like different recipes".
- Never guess. Put [?] for any word or number you can't read, and "" or [] for anything not shown.
- If there is no recipe, reply [].`;

// One recipe, named, from a photo of its page in a book
export const pagePrompt = (b, title, page, n) =>
  `${n > 1 ? `These images show ${n} photos` : 'These images show one photo'} of a page or pages in a cookbook the person owns, "${b}". Some images may be overlapping parts of the same photo. The index lists the recipe they want as "${title}"${page ? ` on page ${page}` : ''}. The title on the page may be worded differently.
Copy that recipe out for their private recipe collection, ignoring any other recipe that shows. Reply with only JSON:
{"title":"","same":true,"serves":"","time":"","ingredients":["200g chicken thighs"],"key":["chicken"],"steps":["..."],"tips":"","check":""}
- "title": as printed on the page. "same": false if this is clearly a different recipe from "${title}", else true. If theirs is not there, copy out the main recipe that is.
- "ingredients": each line as written, with its quantity, in order. Put a sub-heading such as "For the sauce" on a line of its own, ending with a colon.
- "key": plain names of the main ingredients for searching, without quantities, salt, pepper, oil or water.
- "steps": the method in order, one string per step.
- "serves" and "time": as printed, such as "4" and "35 minutes". "tips": any tips or notes for this recipe. Leave out nutrition figures and introductions.
- "check": if part of the recipe is cut off or missing, or a quantity looks wrong, say so in one short sentence, else "". Never fix it yourself.
- Never guess. Put [?] for any word or number you can't read, and "" or [] for anything not shown.
- If there is no recipe, reply {"ingredients":[],"steps":[]}.`;

export const indexPrompt = (
  b,
) => `These images are overlapping sections of one picture from the index or contents of the cookbook "${b}", in order: top left, top right, bottom left, bottom right (or top then bottom if there are two). It may show one page or two facing pages. Read each page down its columns in turn, and don't count anything twice where sections overlap.
Reply with only JSON: {"recipes":[["Aubergine, turnip & barley bake","196",["aubergine"],"197"]],"refs":[["carrot",["15","31","32"]]],"first":["Mini lighthouse quiches"],"last":"lime","pages":["260","261"],"kind":"index","from":"aubergine","to":"lime"}
"recipes": one entry for each recipe: [title, page of the recipe, [ingredients], other page if two are given or ""].
- Recipes often sit indented under an ingredient heading. Use that heading as an ingredient. List a recipe once, merging the ingredients from every heading it appears under, and add main ingredients named in its title.
- Headings carry on: indented lines at the top of a column or page still belong to the last heading of the column or page before it. Add that heading to those recipes too. This is easy to miss, so check the top of every column.
- "first": titles of any indented recipes at the very start of this picture whose heading is on an earlier picture, else []. "last": the ingredient heading still running at the very end of this picture, else "".
- "pages": the page numbers printed at the edge of the index pages themselves (not the numbers in the entries), left page then right page. One item for each page shown, with "" for a page whose own number is not printed or not visible. Never work one out.
- "kind": "index" if entries run in alphabetical order, else "contents". "from" and "to": the first and last main headings or entries shown.
- Turn inverted entries round: "fritters, lantern" is "Lantern fritters", and "feta cheese, Harbour wall bowl 132" is "Harbour wall bowl" with feta as an ingredient.
- If the index says bold or italic numbers are photos, the plain number is the recipe page and the bold one is the other page.
"refs": ingredient headings that have page numbers of their own but no recipe name, such as "carrot 15, 31-2". Write ranges out in full: "31","32".
- Skip "see also" lines and general topics such as freezing, leftovers, dressings, sauces, marinades or calorie counting.
- Every recipe must be a line you can see, with its page number. Don't combine words from two lines into a new title.
- Never guess. Use "" for a page you can't read. If there are no recipes, reply {"recipes":[],"refs":[],"first":[],"last":"","pages":[],"kind":"","from":"","to":""}.`;

export const tagPrompt = (book, recipes) =>
  `Choose tags for recipes in a household recipe finder in the UK. They are from "${book.full}"${book.theme && book.theme !== 'General' ? ` (${book.theme})` : ''}. You only have each title and the ingredients its index lists.
Use only these tags, spelt exactly:
${Object.entries(tagGroups)
  .map(([group, tags]) => `${group}: ${tags.join(', ')}`)
  .join('\n')}
- Cuisine: one that fits well, two at most. Leave it out if you are not sure.
- Dish: what someone would call it. A fish pie is "Pie or pastry", not "Bake".
- Sides: something eaten with a meal, such as potatoes, vegetables, plain rice, bread or bhajis. Not a salad, or a dish that is a meal itself.
- Main ingredient: the meat, fish, eggs, tofu or pulses it is built around. Sausage, bacon, ham and chorizo are Pork.
- Cooked in: only if the title or the book says so.
- Diet: only if the title or the book says so. Never work it out from the ingredients.
Recipes:
${recipes.map((r, i) => `${i + 1}. ${r.t}${r.i?.length ? ` (${r.i.join(', ')})` : ''}`).join('\n')}
Reply with only JSON, with every number once: {"1":["Thai","Curry","Chicken"],"2":[]}`;

const asLine = (r, i) =>
  `${i + 1}. ${r.t} (${bookById(r.book).full}; tags: ${r.shown.join(', ') || 'none'}; known ingredients: ${r.i.join(', ') || 'not listed'})`;

// Picking from what a search found, which ideaList() has put in order
export function ideasPrompt(recipes, mood) {
  const { chips, choices } = state,
    want = [
      chips.length && 'want to use up: ' + chips.join(', '),
      choices.length && 'fancy: ' + choices.map(tagOf).join(', '),
    ]
      .filter(Boolean)
      .join('. They ');
  return `Two people at home ${want}. ${mood ? 'They also said: ' + mood + '. ' : ''}UK kitchen.
Recipes from their own cookbooks that match, numbered. The order says nothing about which is best:
${recipes.map(asLine).join('\n') || 'none'}
Pick up to 3 that suit best, using only the numbers above, and suggest 1 or 2 simple ideas of your own not from the books. You only know the titles, tags and listed ingredients, so don't claim details of a recipe. A tag such as Soup can be relied on, even when the title does not say so.
Reply with only JSON: {"picks":[{"n":1,"why":"one short sentence"}],"own":[{"title":"","how":"one or two sentences"}]}`;
}
