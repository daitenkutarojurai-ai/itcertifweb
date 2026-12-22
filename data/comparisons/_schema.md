# Comparison files

Each `<slug>.json` here becomes `/compare/<slug>/`. Run `npm run gen-compare`, then `npm run gen-sitemap`.

```jsonc
{
  "slug": "aws-saa-vs-az-104-vs-gcp-ace",   // same as the file name; never change a published slug
  "title": "…",                             // the h1 and the page title
  "lastReviewed": "2026-12-22",             // YYYY-MM-DD, the day somebody checked the text
  "index": true,                            // false keeps the page out of search
  "lede": "…",                              // one or two sentences, also the description
  "certs": [ { "id": "aws-saa-c03", "bestFor": "…" } ],   // 2 or 3 pack ids from data/index.json
  "differences": [ "…" ],
  "picks": [ { "profile": "…", "winner": "aws-saa-c03", "why": "…" } ],
  "sources": [ { "label": "…", "url": "…" } ]             // optional, vendor pages for rules in the text
}
```

Rules:

1. Write in simple English.
2. No exam fact in the text. Status, dates, price, number of questions, time and passing score come
   from `data/exams.json`, each with its source. What is missing there shows as "Not confirmed yet".
3. No salary, pass rate or share of the job market without a linked source.
4. When an exam is over, the page gets a notice and is noindex by itself.
