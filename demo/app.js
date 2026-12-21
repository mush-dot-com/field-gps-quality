import {
  createLocationCaptureSession,
  DEFAULT_QUALITY_CONFIG,
  evaluateFixQuality,
  getBrowserGeolocation,
} from "../dist/index.js";

const summary = document.getElementById("summary");
const out = document.getElementById("out");
let session = null;


const ja = (new URLSearchParams(location.search).get("lang") || navigator.language).startsWith("ja");
if (ja) {
  document.documentElement.lang = "ja";
  document.querySelectorAll("[data-ja]").forEach(el => el.textContent = el.dataset.ja);
  document.querySelector("#language").textContent = "English";
  document.querySelector("#language").href = "?lang=en";
}
const messages = {
  good: ["Candidate selected from three stable readings.", "安定した3点から最良の実測点を選びました。"],
  collecting: ["Waiting for more recent readings.", "新しい観測を待っています。"],
  stale: ["This reading is older than 15 seconds.", "15秒より古い観測です。"],
  low_accuracy: ["The reported accuracy exceeds 20 m.", "報告精度が20 mを超えています。"],
  unstable: ["The three readings are more than 30 m apart at their widest.", "3点の最大距離が30 mを超えています。"],
  timeout: ["Time limit reached. No point selected. Try again.", "時間切れです。自動採用せず停止しました。"],
  permission_denied: ["Location permission denied.", "位置情報の使用が拒否されました。"],
  stopped: ["Location check stopped.", "測位を停止しました。"],
  position_unavailable: ["Location unavailable. Try again.", "位置を取得できません。再試行してください。"],
  no_fix: ["Waiting for the first reading.", "最初の観測を待っています。"]
};
function showEvaluation(label, evaluation, extraState = null) {
  const status = extraState && !extraState.watching ? extraState.status : evaluation.status;
  const origin = extraState ? (ja ? "実測位" : "Device") : (ja ? "架空" : "Sample");
  summary.textContent = origin + " · " + status + " · " + evaluation.goodObservationCount + "/" + DEFAULT_QUALITY_CONFIG.requiredGoodSamples;
  document.querySelector("#why").textContent = messages[status]?.[ja ? 1 : 0] ?? status;
  out.textContent = JSON.stringify({
    ...extraState, status, quality: evaluation.status,
    accuracyM: evaluation.selectedMeasurement?.accuracyM ?? null,
    valid: evaluation.validObservationCount, fresh: evaluation.freshObservationCount,
    good: evaluation.goodObservationCount, spreadM: evaluation.maxSpreadM,
    reasons: evaluation.reasonCodes, warnings: evaluation.warnings
  }, null, 2);
  const buttons = document.querySelectorAll("#examples button");
  buttons.forEach(el => el.setAttribute("aria-pressed", String(!extraState && el.id === label)));
}

function stopSession() {
  if (session) session.stop();
  session = null;
}

document.getElementById("btn-syn-good").addEventListener("click", () => {
  stopSession();
  const now = Date.now();
  showEvaluation(
    "btn-syn-good",
    evaluateFixQuality(
      [
        { lat: 35.05001, lon: 138.05001, accuracyM: 12, measuredAtMs: now - 5000, source: "synthetic" },
        { lat: 35.05003, lon: 138.05002, accuracyM: 7, measuredAtMs: now - 3000, source: "synthetic" },
        { lat: 35.05002, lon: 138.05004, accuracyM: 9, measuredAtMs: now - 1000, source: "synthetic" },
      ],
      now,
    ),
  );
});

document.getElementById("btn-syn-collecting").addEventListener("click", () => {
  stopSession();
  const now = Date.now();
  showEvaluation(
    "btn-syn-collecting",
    evaluateFixQuality(
      [{ lat: 35.05, lon: 138.05, accuracyM: 8, measuredAtMs: now - 1000, source: "synthetic" }],
      now,
    ),
  );
});

document.getElementById("btn-syn-stale").addEventListener("click", () => {
  stopSession();
  const now = Date.now();
  showEvaluation(
    "btn-syn-stale",
    evaluateFixQuality(
      [{ lat: 35.05, lon: 138.05, accuracyM: 5, measuredAtMs: now - 20_000, source: "synthetic" }],
      now,
    ),
  );
});

document.getElementById("btn-syn-weak").addEventListener("click", () => {
  stopSession();
  const now = Date.now();
  showEvaluation(
    "btn-syn-weak",
    evaluateFixQuality(
      [{ lat: 35.05, lon: 138.05, accuracyM: 45, measuredAtMs: now - 1500, source: "synthetic" }],
      now,
    ),
  );
});

document.getElementById("btn-syn-moving").addEventListener("click", () => {
  stopSession();
  const now = Date.now();
  showEvaluation(
    "btn-syn-moving",
    evaluateFixQuality(
      [
        { lat: 35.05, lon: 138.05, accuracyM: 8, measuredAtMs: now - 3000, source: "synthetic" },
        { lat: 35.0503, lon: 138.05, accuracyM: 8, measuredAtMs: now - 2000, source: "synthetic" },
        { lat: 35.0506, lon: 138.05, accuracyM: 8, measuredAtMs: now - 1000, source: "synthetic" },
      ],
      now,
    ),
  );
});

document.getElementById("btn-real-start").addEventListener("click", () => {
  stopSession();
  session = createLocationCaptureSession({
    geolocation: getBrowserGeolocation(),
    clock: {
      now: () => Date.now(),
      setTimeout: (cb, ms) => window.setTimeout(cb, ms),
      clearTimeout: (h) => window.clearTimeout(h),
    },
    onChange: (state) =>
      showEvaluation(`実測位: ${state.status}`, state.evaluation, {
        status: state.status,
        watching: state.watching,
      }),
  });
  session.start();
});

document.getElementById("btn-stop").addEventListener("click", stopSession);
window.addEventListener("pagehide", stopSession);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopSession();
});

document.getElementById("btn-syn-good").click();
