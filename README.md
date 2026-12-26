# field-gps-quality

**Which browser GPS reading should you save?** Check the age, reported accuracy and spread of `watchPosition()` readings before recording a field site. This TypeScript library selects an actual observation and explains its decision.

[**Try the live GPS demo**](https://mush-dot-com.github.io/field-gps-quality/demo/) · [日本語](README.ja.md) · [Download v0.2.1](https://github.com/mush-dot-com/field-gps-quality/releases/tag/v0.2.1) · [CI](https://github.com/mush-dot-com/field-gps-quality/actions/workflows/ci.yml)

The demo starts with synthetic observations. Try **Moving** to see why three readings with 8 m reported accuracy can still be rejected. No account or location access required.

| Default check | What happens |
|---|---|
| Age | Ignore observations older than 15 seconds and reject future timestamps. |
| Accuracy | Require three distinct timestamps with reported accuracy of 20 m or better. |
| Stability | The three most recent qualifying readings must be within 30 m of each other. |
| Selection | Pick the smallest reported accuracy radius. Break ties in favor of the latest reading. |

[Explore all 7 BioLabeler tools / 用途別一覧](#biolabeler-tools)

## Install from GitHub Releases

ES modules with TypeScript declarations, no runtime dependencies. Use Node.js 20+ for the example. This release is distributed through GitHub.

[Open the runnable example / 実行用サンプル](examples/quickstart.mjs)

```sh
npm install https://github.com/mush-dot-com/field-gps-quality/releases/download/v0.2.1/field-gps-quality-0.2.1.tgz
```

Save as `example.mjs` and run `node example.mjs`.

```js
import { evaluateFixQuality } from "field-gps-quality";

const now = Date.now();
const readings = [12, 7, 9].map((accuracyM, i) => ({
  lat: 35 + i * 0.00001,
  lon: 138,
  measuredAtMs: now - (3 - i) * 1000,
  accuracyM,
  source: "synthetic",
}));

const result = evaluateFixQuality(readings, now);
console.log(result.status, result.selectedMeasurement?.accuracyM); // good 7
```

`nowMs` must be a finite number in milliseconds. Passing `NaN`, `Infinity`, or `-Infinity` to `evaluateFixQuality` or `validateObservation` throws a `RangeError` instead of classifying fresh observations as `stale`.

## Capture a point in a browser

In a bundled app, call `start()` from a button click on HTTPS or localhost. The default watch lasts up to 20 seconds. Stop the session when the user leaves the screen.

```js
import { createLocationCaptureSession, getBrowserGeolocation } from "field-gps-quality";

const session = createLocationCaptureSession({
  geolocation: getBrowserGeolocation(),
  clock: {
    now: Date.now,
    setTimeout: (fn, ms) => window.setTimeout(fn, ms),
    clearTimeout: id => window.clearTimeout(id),
  },
  onChange({ status, evaluation }) {
    console.log(status, evaluation.goodObservationCount);
    // Use evaluation.selectedMeasurement only when present.
  },
});
document.querySelector("#start").onclick = () => session.start();
window.addEventListener("pagehide", () => session.stop());
```

See the [working demo code](https://github.com/mush-dot-com/field-gps-quality/blob/main/demo/app.js) and [configuration defaults](https://github.com/mush-dot-com/field-gps-quality/blob/main/src/quality.ts). A session can time out with an evaluation of `collecting` if fewer than three recent readings qualify. A fallback candidate is never an automatic selection. Location errors end the watch. Restart it to retry.

Browser geolocation can use several location sources. A tight cluster can still be offset from the true location. For biodiversity surveys, keep sensitive collection coordinates out of public reports. The library runs locally. The demo hides coordinates and only requests location after an explicit click.

## Develop and contribute

```sh
git clone https://github.com/mush-dot-com/field-gps-quality.git
cd field-gps-quality
npm ci
npm run typecheck
npm test
npm run demo
```

Open http://127.0.0.1:4176/demo/ after the build. [Share a device report or contribute a test](CONTRIBUTING.md).

Part of **BioLabeler** · [MIT](LICENSE) · [Third-party notices](THIRD-PARTY-LICENSES.md)

## BioLabeler tools

Choose by task. Each demo works with sample data. Please keep real collecting sites out of public issues.

| Task / 用途 | Source / コード | Try / 体験 |
|---|---|---|
| Check browser GPS readings · GPS測位の品質判定 | **field-gps-quality** | [Demo](https://mush-dot-com.github.io/field-gps-quality/demo/) |
| Format a field label · 採集ラベルの作成 | [specimen-field-label-kit](https://github.com/mush-dot-com/specimen-field-label-kit) | [Demo](https://mush-dot-com.github.io/specimen-field-label-kit/) |
| Expand label abbreviations · 地名略語の展開 | [specimen-locality-expander](https://github.com/mush-dot-com/specimen-locality-expander) | [Demo](https://mush-dot-com.github.io/specimen-locality-expander/) |
| Look up regional rules · 国別ルールの確認 | [specimen-locale-rules-data](https://github.com/mush-dot-com/specimen-locale-rules-data) | [Demo](https://mush-dot-com.github.io/specimen-locale-rules-data/) |
| Trace a historical locality · 旧地名の照合 | [specimen-locality-kit](https://github.com/mush-dot-com/specimen-locality-kit) | [Demo](https://mush-dot-com.github.io/specimen-locality-kit/) |
| Inspect historical evidence · 旧地名の根拠資料 | [specimen-world-history-data](https://github.com/mush-dot-com/specimen-world-history-data) | [Demo](https://mush-dot-com.github.io/specimen-world-history-data/) |
| Check natural feature coverage · 山・川などの収録範囲 | [specimen-natural-places-data](https://github.com/mush-dot-com/specimen-natural-places-data) | [Demo](https://mush-dot-com.github.io/specimen-natural-places-data/) |
