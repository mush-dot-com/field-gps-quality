# field-gps-quality — Rights and dependencies

Original code and original documentation © 2026 BioLabeler contributors, [MIT](./LICENSE).
Keep the copyright and permission notice when redistributing copies or substantial portions.
External content is excluded from this grant. Attribution and upstream conditions travel with any data exports.

## Third-party packages used for development

The following are locked versions, not embedded libraries. The package ships no node_modules. Preserve each upstream license and applicable notices if redistributing development tools separately.

| Package | Version | License |
|---|---|---|
| [typescript](https://www.npmjs.com/package/typescript/v/5.9.3) | 5.9.3 | Apache-2.0 |
| [@types/node](https://www.npmjs.com/package/@types/node/v/22.20.8) | 22.20.8 | MIT |
| [undici-types](https://www.npmjs.com/package/undici-types/v/6.21.0) | 6.21.0 | MIT |

## BioLabeler packages

No sibling dependencies.

## 2. 実行基盤・標準技術（非同梱）

| 技術・API | ライセンス / 規格 | 用途 |
|---|---|---|
| Node.js（検証環境 `v26.15.1`） | **MIT** | テスト実行（`node:test`, `node:assert`）・ローカルデモ配信（`node:http`, `node:fs`） |
| ECMAScript 2022 | ECMA-262 標準 | コア処理（`src/`） |
| W3C Geolocation API | W3C 規格 | ブラウザ実測位アダプター（`watchPosition` / `clearWatch`） |

## 3. 外部データ・設計参考

- **同梱外部データ**: **なし**（デモ・テストは架空観測値のみ）
- **設計参考（コード・データ非同梱）**: QField（測位品質 UI 設計の参考）、GPSTest（報告精度と実誤差の分離概念の参考）。いずれもソースコードのコピーは行っていません。
