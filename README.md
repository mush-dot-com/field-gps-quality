# field-gps-quality

**Which browser GPS reading should you save?** Check the age, reported accuracy and spread of `watchPosition()` readings before recording a field site. This TypeScript library selects an actual observation and explains its decision.

[**Try the live GPS demo**](https://mush-dot-com.github.io/field-gps-quality/demo/) · [日本語](README.ja.md) · [Download v0.2.0](https://github.com/mush-dot-com/field-gps-quality/releases/tag/v0.2.0) · [CI](https://github.com/mush-dot-com/field-gps-quality/actions/workflows/ci.yml)

The demo starts with synthetic observations. Try **Moving** to see why three readings with 8 m reported accuracy can still be rejected. No account or location access required.

| Default check | What happens |
|---|---|
| Age | Ignore observations older than 15 seconds and reject future timestamps. |
| Accuracy | Require three distinct timestamps with reported accuracy of 20 m or better. |
| Stability | The three most recent qualifying readings must be within 30 m of each other. |
| Selection | Pick the smallest reported accuracy radius. Break ties in favor of the latest reading. |

## Install from GitHub Releases

ES modules with TypeScript declarations, no runtime dependencies. Use Node.js 20+ for the example. This release is distributed through GitHub.

```sh
npm install https://github.com/mush-dot-com/field-gps-quality/releases/download/v0.2.0/field-gps-quality-0.2.0.tgz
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

See the [working demo code](demo/app.js) and [configuration defaults](src/quality.ts). A session can time out with an evaluation of `collecting` if fewer than three recent readings qualify. A fallback candidate is never an automatic selection. Location errors end the watch. Restart it to retry.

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
