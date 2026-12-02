# Contributing

Brass welcomes issues and pull requests.

## Languages

Brass supports languages written in the Latin alphabet. Support for
right-to-left scripts (Hebrew, Arabic) and scripts without capital letters
(Chinese, Japanese, Korean) is out of scope for the maintainer, but welcome as a
contribution from people who write screenplays in those languages. Fountain
recognizes character names by capital letters, so such support needs a
thought-through way to tell names apart, and tests written with real scripts.

## Before opening a change

1. Keep Fountain source portable; never add hidden proprietary document syntax.
2. Keep domain parsing independent from Obsidian UI code.
3. Prefer documented Obsidian APIs and browser-compatible runtime APIs.
4. Do not add telemetry, cloud dependencies, or screenplay-content logging.
5. Add focused tests for behavioral changes.

## Verification

```bash
npm run format:check
npm run lint
npm test
npm run build
npm run license:headers:check
```

Changed and new code files keep the Apache 2.0 license header. Use a
separate test vault for manual Obsidian checks. Do not include vault data,
private screenplays, generated `main.js`, or credentials in a contribution.

Maintainers should follow [docs/RELEASING.md](docs/RELEASING.md) rather than
creating GitHub releases or assembling release assets by hand.
