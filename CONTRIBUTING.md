# Help test field-gps-quality

[Open an issue](https://github.com/mush-dot-com/field-gps-quality/issues/new) in English or Japanese. No code required.

1. Try the synthetic samples in the [demo](https://mush-dot-com.github.io/field-gps-quality/demo/).
2. Describe what you expected and what you saw. Include browser, OS, library version, status and good sample count.
3. Remove coordinates, timestamps, device identifiers and inferences about sensitive sites. Use invented points for reproductions.

For code changes, add a small deterministic test in `tests/gps-quality.test.ts`. Run `npm ci`, `npm run typecheck` and `npm test`. Explain any change in which points are selected.

日本語での報告も歓迎します。端末・ブラウザの種類、期待した結果、実際の状態と良好観測数を教えてください。実際の座標・時刻・採集地・端末識別子は載せないでください。
