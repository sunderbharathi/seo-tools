# Contributing

Thanks for helping.

1. Open an issue first for anything larger than a small fix.
2. No dependencies and no build step: plain HTML and JavaScript modules.
3. Run `node --test` before a pull request. New logic needs a test.
4. Never attach a real Search Console export or log file to an issue or commit. Make up sample data.
5. Verdicts must stay honest: if the data cannot support an answer, say "inconclusive".
6. A new tool goes in `tools/<name>/` with its logic in `core.js` (testable) and its page in `app.js`.
