# seo-tools

[![CI](https://github.com/sunderbharathi/seo-tools/actions/workflows/ci.yml/badge.svg)](https://github.com/sunderbharathi/seo-tools/actions/workflows/ci.yml)

Free SEO tools that run in your browser. No sign-up, no server, and your files are never uploaded.

**Live demo:** https://sunderbharathi.github.io/seo-tools/

| Tool | Question it answers |
|---|---|
| [Did Google hit me?](tools/did-google-hit-me/) | Does my traffic drop line up with a Google ranking update? |
| [AI opt-out calculator](tools/ai-optout-calculator/) | What might I lose by opting out of AI Overviews and AI Mode? |

## Demo

`npm run demo` runs the first tool on a made-up site (`examples/sample-daily.csv`):

```
March 2026 core update (2026-03-27): LIKELY
  Daily clicks from 2026-03-27 to 2026-04-22 were 30% below what the 28 days before would predict. Your normal weekly swing is about 5%.
  - No data for the same weeks last year, so season is not ruled out.
```

To use the pages on your own machine:

```
git clone https://github.com/sunderbharathi/seo-tools
cd seo-tools
python -m http.server 8321
```

Then open http://localhost:8321 and drop in your Search Console export.

## How "Did Google hit me?" decides

- Compares daily clicks during and 14 days after each update with the same weekdays in the 28 days before.
- **likely**: a drop of at least 10% and at least twice your normal weekly swing.
- **possible**: a drop larger than your normal weekly swing.
- **unlikely**: smaller than that.
- **inconclusive**: under 100 baseline clicks, under 7 days of data, or missing or empty days.
- One step down if traffic was already falling, or the same weeks fell last year.
- Update dates come from the official [Google Search Status Dashboard](https://status.search.google.com/), refreshed weekly (`data/google-updates.json`).

## How the opt-out calculator decides

`net = AI impressions x share that would return as normal clicks - clicks you get from AI features now`

You set both rates as a low to high range. The defaults are placeholders, not research findings. If the whole range is below zero it says opting out likely costs clicks; if it straddles zero it says inconclusive.

## Limits

- A matching date is not proof that Google caused a drop.
- Not yet validated against a wide set of real exports. Reports of wrong verdicts are very welcome (with made-up data that reproduces them).
- The opt-out calculator accepts any per-page CSV with a page column and an Impressions column; if Google's export uses other headings, please open an issue.
- Export headings are expected in English.

## Licence

MIT
