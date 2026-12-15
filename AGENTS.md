# AGENTS.md

Instructions for AI agents using or changing [seo-tools](https://github.com/sunderbharathi/seo-tools). People: start with README.md.

Browser SEO tools. Logic for each tool is in tools/<name>/core.js as plain ES module functions.

## Commands

```
npm test
```
```
node scripts/demo.mjs
```
```
node scripts/link-plan.mjs <built-site-folder> <https://site>
```

## Rules

- Import from core.js: parseDaily/analyse (did-google-hit-me), parsePages/estimate (ai-optout-calculator), analyseLog (ai-crawler-ratio), parseRows/quickWins, findOverlaps, parsePageDays/impact.
- Verdicts are estimates. Report "inconclusive" as it is; never upgrade it. The opt-out rates are assumptions the user sets.
- No dependencies. Add a test for any change and run the tests before saying it is done.
- Never commit secrets, real user exports, logs or personal data.
