# field-gps-quality

野外調査で採集地点を記録するためのTypeScriptライブラリです。ブラウザの位置情報から、時刻・報告精度・点のばらつきを確認して、条件を満たす実測点を1件選びます。実行時の外部依存はありません。

[デモを試す](https://mush-dot-com.github.io/field-gps-quality/demo/?lang=ja) · [実行用サンプル](examples/quickstart.mjs) · [全7件の用途別一覧](README.md#biolabeler-tools) · [英語版と実装例](README.md) · [配布ファイル](https://github.com/mush-dot-com/field-gps-quality/releases/tag/v0.2.1)

まず「移動中」を押してください。3点すべての報告精度が8 mでも、点同士が離れているため自動採用されません。架空の例は位置情報の許可なしで試せます。

## インストール

```sh
npm install https://github.com/mush-dot-com/field-gps-quality/releases/download/v0.2.1/field-gps-quality-0.2.1.tgz
```

[実行できる最小例](README.md#install-from-github-releases)は Node.js 20 以上で動作します。実機測位には HTTPS または localhost と端末の許可が必要です。

## 既定の判定条件

- 15秒以内、報告精度20 m以内で時刻が異なる観測を集め、直近3点の最大距離が30 m以内か確認します。
- 条件を満たせば報告精度が最良の点を選び、同率では最新の点を採用します。座標の平均は取りません。
- 監視時間は最大20秒です。時間切れで良好な点が2件しかなければ自動採用しません。取得エラーが起きた場合は再度開始してください。
- `evaluateFixQuality` および `validateObservation` の参照時刻 `nowMs` は有限の数値（ミリ秒）である必要があります。`NaN`・`Infinity`・`-Infinity` を渡すと、`stale` として誤判定せず `RangeError` を送出します。
- 報告精度は実際の誤差の保証ではありません。ブラウザは衛星以外の情報も利用する場合があります。

実機では良好3件で自動停止した例と、2件で時間切れになった例を確認しました。デモは座標を表示・送信しません。報告時には採集地や座標を含めないでください。

[開発手順](README.md#develop-and-contribute) · [不具合の報告・参加方法](CONTRIBUTING.md) · [MIT](LICENSE)
