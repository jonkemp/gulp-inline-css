# Working on gulp-inline-css

The transform in `index.js` clones options for each Vinyl file. Preserve explicit URLs and derive the fallback from each file path. Test two input directories in the same stream when changing relative stylesheet resolution.

Null files pass through, streams raise PluginError, and successful buffered files are pushed after inline-css resolves. Check error propagation as well as HTML output.

## Verification

Use Node 24 for local checks. From the repository root, run `npm ci`, then `npm run lint` and `npm test`. Lint can rewrite `index.js`, so inspect the diff afterward.

Mocha covers the stream in `test/main.js` and email behavior in `test/email-cases.js`. Compare `test/fixtures/` against `test/expected/` before accepting serialization changes. See `docs/dependency-maintenance.md` for upgrade context.

## Coverage

- Run `npm run coverage:gate` for a fresh suite and both line checks. Use `npm run test:coverage-gate` after changing the Git comparison or scoring rules.
- Keep the published runtime inventory in sync with c8 and the gate. Review uncovered changes in `coverage/gate.json` and add behavior tests before considering a floor change. See [Coverage](README.md#coverage).
