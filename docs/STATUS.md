# 🌳 Komorebi｜現在地・次の開発

> 更新：2026-12-12。新しいチャットでは [開発ルール一式](rules/README.md) と本書を読み、必要な各リポジトリの最新 main を確認する。ユーザーの指定を優先。完了工程の詳細・試行錯誤はGit履歴を参照する。

## 1. 開発構成

| リポジトリ | 責務 |
| --- | --- |
| [Play](https://github.com/shuma-fujita/komorebi-play) | ゲーム・操作・プレイ用UI |
| [Builder](https://github.com/shuma-fujita/komorebi-builder) | 建物・店舗・OSM編集機能の正本、編集UI・mock |
| [World](https://github.com/shuma-fujita/komorebi-world) | 共通世界設定、地図・物体生成、表示更新・Engine接続 |
| [Engine](https://github.com/shuma-fujita/komorebi-engine) | Universe / World / Graphics / Controller の汎用基盤 |
| [Logo / Devkit](https://github.com/shuma-fujita/chappy-devkit) | ロゴ管理・任意の開発支援 |

実機入口：[Play](https://shuma-fujita.github.io/komorebi-play/komorebi3d/dev.html) / [Builder](https://shuma-fujita.github.io/komorebi-builder/komorebi3d/dev.html) / [Builder mock](https://shuma-fujita.github.io/komorebi-builder/komorebi3d/mock.html)。

旧 komorebi はルール・引き継ぎ資料・移行漏れ調査用の旧ソースを保持する。旧配信変更・削除はしない。固定参照と最新main・配信SHAは区別する。

## 2. 現在地

### Play / Builder連携（完了）
- Builderの編集機能を `editor-plugin.js` に共通化。Builderは常時接続、Playはハンマーで任意接続・解除（接続中スピナー、編集中は非表示）。Playに編集機能をコピーしない。
- Play固有の接続・認証復帰・診断は `builder-connection.js` に集約。Play自身が起動を主導し、通常起動は外部Builderを読み込まない。認証復帰時のみ復元情報を受け取る。無効な復元情報・接続失敗は通常起動へ戻す。
- Worldからタップ対象の建物・所属店舗だけを取得。旧全件取得・自動焦点分岐は撤去。Builderが編集・差分保存・通知を担当し、ホストが汎用更新を要求、Worldが局所更新する。通常描画とA/B編集プレビューは既存描画基盤を利用。
- 接続・解除、タグ・店舗表示、プレビュー・ロゴ、保存・開放、OAuth復帰、共通化後の総合確認、Play起動責務整理はユーザー実機PASS。物理的な接続ファイル削除試験、本番OSM実送信、全端末・全構成の網羅検証は未実施。
- 2026-12-12確認時点：Play 9735640、Builder b770b43 はActions・Pages成功。World 4dc1445、Engine 601b32d はActions成功。固定参照指定ではない。実機取得SHAの個別確認とは区別する。

### 球面・描画・天体
- WGS84/ECEF・地表法線・姿勢・剛体変換を共通化。Play/Builderの球面移動・選択・編集配置は接続済み。通常地表・建物底面0m、水深1m。道路等の描画用オフセットは残る。
- A=WebGL、B=Three.js。太陽/月の独立z-fail影、半透明・グローは遮蔽物から除外。位置バイアス・GPU深度補正を撤去、near自動制御維持。補正なし版実機PASS。FPS標準60、Graphics計測・World共通表示は実機PASS。
- PlayはHYG v4.1の恒星5,070個、固定日2026-12-24 JST・観測地点による回転、大気減衰、太陽/月/時計・Universe設定、背景軌跡を導入。恒星・設定UIは実機PASS。Builderは天体追加対象外。天の川試験は撤去済み。

### 地図・店舗・ロゴ
- Geofabrik関東PBF → EPSG:6677の2km JSON（松戸0_0・上野-6_-4）、最新/前回を保持。起動時Overpassなし。バッチ状況はWorldで確認。
- 新旧独立生成、表示中のみ生成、中断/再開・再利用、6ms予算・近傍優先・遠方集約・POI早期公開、生成時geometry参照共有を維持。地表・水面・河岸・島を実装、DEM対象外。
- 店舗と建物のOSM ID・元タグを保持。所属・階数・入口・ファサードは共通処理。Commons P154 / Registry v2、横長/シンボル別Reverse・背景色・紐付け・発光設定、残存PNG9枚とCORS経路を維持。日没点灯・日の出消灯、自己発光・局所グロー（全画面Bloom撤回）。東横INN上層看板・青色ライン導入済み。

## 3. 次の開発・保留事項

Builder連携は一区切り。次の優先作業はユーザーと決める。未確認項目は最新コードで解消状況を確認してから着手する。

| 分野 | 残課題・候補 |
| --- | --- |
| 球面・物理 | 地表・建物・付属物・影・選択・衝突・カメラ・高度・境界・A/Bの総合整合/性能確認。物理面と描画オフセットの分離、重力・慣性、自転公転・固定日廃止、将来の宇宙拡張。地球優先。 |
| 天体・照明 | 恒星のみの最新構成の個別確認、背景軌跡の遮蔽、方向別散乱光→世界照明、仮環境光撤去、月光散乱、遠景・霧、月面画像・軌跡ガイド。天の川・影FPS最適化は保留、再開は別途合意。 |
| 地図 | 隣接タイルのシームレス化（先読み・保持・破棄・境界/ラベル重複）、橋の床版・橋脚、地形最適化。カメラ外描画省略とアンロードは別。 |
| 性能・安定性 | 新新/旧旧・切替・編集・長時間・端末/A/B網羅、起動時瞬間停止、必要時のみWorker等。診断撤去単独、上空ちらつき・低空ズーム時ヘリ欠けは必要時確認。 |
| ロゴ・外観 | Registry移行完了後の残存PNG・専用ブランド処理/設定/CORS経路の廃止、壁面照明、個別ロゴ・入口・屋根・Reverse・東横INN青色ライン等の確認。P154欠損時の白看板抑制は保留。 |
| OSM編集 | Safariを含むOAuth個別検証、TEST changeset source/created_by、タグ削除UI、本番実送信・確定保存・Geofabrik反映の承認と検証。 |
| その他 | バッチ遅延、PBF世代ハッシュ、未組立relation、Devkitパネル本番確認。 |

## 4. 注意事項

- [開発ルール](rules/development.md)・[設計原則](rules/design-principles.md) を優先。責務を分け、共通自然法則を基盤に、性能・保守性と拡張性を両立する。エンハンスに応じて再評価し、過度な汎用化は避ける。Devkitは任意で本体に依存させない。
- 本番OSM実送信・確定保存は明示合意まで禁止。TEST/PROD分離、PKCE、HTTP409競合検知、自動再送信なし。保存キー `komorebi3d:osm-tag-changes:v2:<type>/<id>`、初回baseTags・累積changesを保持。旧データの自動移行・一括削除禁止。OAuth復帰は同一state・30分以内・一度限り。
- 旧配信・固定Engine参照・保護テスト・森・最新/前回地図原本・JSONログを保護。巨大地面メッシュの独立オブジェクト分割、公開時ゲームHTML自動上書き、移行済み旧PNG・名前識別・LOGO_BRANDSの復活は禁止。
- STATUSは現在地と残課題を置換更新し、工程履歴を積み増さない。Actions・Pages・実機PASSの区別を維持する。
