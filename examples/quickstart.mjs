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
