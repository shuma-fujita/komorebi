# 🌳 Komorebi｜現在地・次の開発

> 更新：2026-12-12。新しいチャットでは [開発ルール一式](rules/README.md) を読み、本書と各リポジトリの最新 main を確認する。ユーザーの希望する作業を優先する。過去の経緯・試行錯誤はGit履歴へ。

## 1. 現在の開発構成

| リポジトリ | 責務 |
| --- | --- |
| [Play](https://github.com/shuma-fujita/komorebi-play) | ゲーム・操作・プレイ用UI |
| [Builder](https://github.com/shuma-fujita/komorebi-builder) | 地図・建物・店舗編集、編集UI・mock |
| [World](https://github.com/shuma-fujita/komorebi-world) | Komorebi共通の世界設定、地図・物体生成、共通表示・Engine接続 |
| [Engine](https://github.com/shuma-fujita/komorebi-engine) | Universe / World / Graphics / Controller の汎用基盤 |
| [Logo / Devkit](https://github.com/shuma-fujita/chappy-devkit) | ロゴ管理・任意の開発支援 |

- 旧 komorebi はルール・引き継ぎ資料の所在であり、旧ソースは移行漏れ調査用に保持する。削除・旧配信変更はしない。新規実装は分離後の各リポジトリで行う。
- Engine / World の固定参照は利用側の最新ソースで確認する。mainの最新SHAと実際の参照・配信SHAは区別する。
- [設計原則](rules/design-principles.md)：共通の自然法則・座標・描画契約を基盤にし、物体別の補正を増やさない。汎用性と実機性能を両立する。WorldリポジトリとWorld Engineは別の責務。
- 実機入口：[Play](https://shuma-fujita.github.io/komorebi-play/komorebi3d/dev.html) / [Builder](https://shuma-fujita.github.io/komorebi-builder/komorebi3d/dev.html) / [Builder mock](https://shuma-fujita.github.io/komorebi-builder/komorebi3d/mock.html)。

## 2. 現在の開発状況

### 最新基準（2026-12-11）
- 4リポジトリ移行・Engineの4分割・共通World接続済み。Builderの旧map-builder.js / building-placement.jsは削除済み。
- FPS：標準60FPSの方針。計測はGraphics Engine、共通の控えめな左端表示はWorld、Play・Builderで利用。旧実行ステータスのFPS表示は廃止。mock承認後の本番反映についてユーザー実機PASS。
- 最新FPS関連mainとActions（確認時点。将来の固定参照指定ではない）：

| 対象 | main | Actions |
| --- | --- | --- |
| Engine | c6b5e89 | [成功](https://github.com/shuma-fujita/komorebi-engine/actions/runs/48717806088) |
| World | 2e0981b | [成功](https://github.com/shuma-fujita/komorebi-world/actions/runs/48717850890) |
| Play | f393ba0 | [統合・Pages成功](https://github.com/shuma-fujita/komorebi-play/actions/runs/48717920415) |
| Builder | e0b2b36 | [チェック成功](https://github.com/shuma-fujita/komorebi-builder/actions/runs/48717986634) / [Pages成功](https://github.com/shuma-fujita/komorebi-builder/actions/runs/48717985316) |

- 移行後のPNG復旧・回帰7項目、影修正5項目、地表高さ修正はユーザー実機PASS。個別機能・端末・長時間・全A/B構成の網羅PASSではない。Pages成功と端末で取得した配信SHAの確認も別。

### PlayへのBuilder編集機能の任意接続（開発中）
- 編集機能の正本はBuilder。Playのみ任意接続・解除する。Worldは汎用の世界情報・表示更新を担当し、Builderの読み込み・着脱管理・編集コードの移動やコピーは行わない。Engine変更なし。
- Step 1〜3：Builder内のタップ、編集UI、プレビューの独立化と統合接続口を実装（Builder 1c1c61c、Actions・Pages成功、ユーザー実機PASS）。編集中・ホスト読み込み中の解除拒否あり。Play接続・通信中の完全な着脱安全性は未検証。
- Step 4：Worldの描画済み地図ビュー情報取得APIを追加（World 262f85c、Actions成功）。建物・ラベル取得は既存APIを使用。描画座標とチャート座標の区別を保持する。Playの固定参照は未更新。
- Builder球面化：共通カメラ・建物選択・タグ座標整合（World 6891cfb / Builder da13603、Actions・Pages成功、ユーザー実機PASS）。共通球面移動へ接続（Builder c437653、Actions・Pages成功、ユーザー実機PASS）。
- Worldの汎用更新：既存の局所建物再生成・メッシュ範囲除去を外部公開（World 49793ac、Actions成功）。Builderが管理する保存・差分・通知は移動しない。Playが更新を要求し、Worldが物体を更新する。既存Builderの差分反映は維持。Builderの重複3関数削除・World参照統一（Builder 754cfa5、Actions・Pages成功、ユーザー実機PASS）。Worldの既存建物の局所更新APIを追加（World 2b346f9、Actions成功）。店舗・施設の属性更新と所属建物の局所再生成を追加（World 551065b、Actions未確認）。Builder/Play接続は未完了。
- 残り：汎用表示更新とプレビュー接続、OAuth復帰・通信中の解除保護を整理し、Playで任意接続・解除、総合実機確認を行う。通常PlayはBuilderを読み込まない。UI変更はmock先行。本番OSM実送信は未承認。

### 球面化・描画
- WGS84楕円体、ECEF、局所座標・地表法線・姿勢・剛体変換を共通基盤に実装。Universeは天体定数、World Engineは空間計算、Graphicsは任意回転・カメラup、Worldリポジトリは地図と物体の接続を担当。
- OSM地表は曲率に沿わせ、建物・付属物・Builder編集プレビューは共通配置経路を利用。地面は単一メッシュを維持。通常地面と建物底面は0m、水深1m。道路等には描画用高さオフセットが残る。
- Play松戸のECEF移動・地表相対姿勢・カメラ接続済み。Builderの動的移動も共通経路へ接続済み（ユーザー実機PASS）。新規重力・慣性、総合整合検証は未完了。
- A=WebGL、B=Three.js。太陽/月の独立した共通シャドウボリューム（z-fail）、不透明面を遮蔽物とし半透明・グロー等は除外。位置バイアス・GPU深度補正・専用診断は撤去し、near自動制御を維持。補正なし版実機PASS。診断撤去単独の実機確認は未記録。

### 天体・照明
- Playの実観測恒星5,070個（HYG v4.1、6等級以下）、固定日2026-12-24 JSTの恒星時・観測地点による回転、共通大気減衰、A/B描画を導入。Universeタブ（軌跡一括、太陽ハロー、月光増幅、恒星の明るさ、設定保存）はユーザー実機PASS（Play 730b7c2 / World e26864c / Engine 42f5557）。端末・全構成の網羅確認とは区別する。Builderは天体機能追加の対象外。
- 天の川はGaia集約光テクスチャとHYG暗い恒星114,555個のGPU点描画を検証したが、帯状構造の品質が不足したため保留。恒星5,070個を採用し、今回の天の川検証専用コード・データ・UI・Actionsを削除（Play 3d673d4 / World 2dda744 / Engine 601b32d）。最新構成のActions・Pages・実機確認は別途確認する。将来再挑戦する際はGit履歴を参照。
- 太陽・月・時計連動、月の反射照明、簡易大気散乱、共通大気モデル、A/B背景・天体描画を導入済み。旧基準は固定日の近似軌道であり、厳密な自転・公転モデルではない。
- 天体軌跡は前面SVGではなく背景描画へ移行済み（ビル・ヘリ・地面による遮蔽の個別実機確認は未記録）。
- 方向別散乱光の世界照明への接続・旧仮環境光の撤去、月光大気散乱は残課題。時刻別の個別補正・本格GIは採用しない。

### 地図・生成・店舗
- Geofabrik関東PBFからEPSG:6677の2km JSON（松戸0_0・上野-6_-4）、最新/前回世代を保持し公開する構成。起動時Overpassなし。最新バッチ・時刻・世代はWorldのActionsとコードで確認。
- 新旧独立生成・表示中のみ生成・中断/再開・完了済み再利用、6ms予算・近傍優先、遠方集約・POI早期公開を維持。同一geometryの生成時CPU参照共有を採用し、編集は独立。旧実測で共有頂点約48%削減、GPU/RAM実測とは別。
- 簡易地形は地表・水面・河岸・島まで実装。標高DEMは対象外。
- ロゴはCommons P154とRegistryの共通経路、QID除外・overrideはコード参照。Registry v2・横長/シンボル別Reverse・背景色・紐付け・発光設定を利用。従来PNG9枚はWorldに残しCORS経路も維持。
- 発光看板は日没点灯・日の出消灯、共通自己発光・局所グローを採用。全画面Bloom試験は撤回済み。東横INNの上層看板・外周青色発光ラインは導入済み（30cm・4方向配置変更後の個別確認は未記録）。
- 店舗と建物は別OSM要素として扱い、元タグ・IDを保持。階数・所属・入口面・ファサードは共通処理を優先し、詳細値はコードを参照。
- BuilderのOSM編集はTEST/PROD認証分離、OAuth/PKCE、差分・version競合検証、未送信データ保存・重畳の仕組みを導入済み。本番実送信は未承認。

## 3. 次に取り組むタスク

1. **恒星のみの構成の確認**：最新Actions・Pages・実機で確認する。天の川および影のFPS最適化は保留し、再開は別途合意する。
2. **Builderの球面移動**：Playの共通経路に接続済み、自動テスト・Pages・ユーザー実機PASS。総合検証は次項。
3. **球面化の総合検証**：地表・建物・付属物・影・選択・衝突・カメラ・高度・編集プレビューの座標整合、A/B、性能、境界。道路等の描画オフセットと物理面の分離・縮小も必要に応じ検討する。

現在の優先作業はPlayへのBuilder編集機能の任意接続（上記Step 4以降）。その他は再開候補の順序。ユーザーの指定を優先し、一括着手しない。

## 4. 今後の候補・保留事項

| 分野 | 残課題 |
| --- | --- |
| 天体・物理 | 固定日廃止、自転・公転と時計の接続、地表法線方向の重力・慣性、将来の宇宙拡張。地球優先・性能重視。 |
| 大気・照明 | 方向別散乱光→世界照明、旧仮環境光撤去、月光散乱、遠景・霧、月面観測画像、軌跡ガイド整理。夜間視認性を確保。 |
| 地図 | 隣接タイルのシームレス化（先読み・保持・破棄・境界/ラベル重複排除）、橋の床版・橋脚、地形最適化。カメラ外描画省略とアンロードは別。 |
| 性能・安定性 | 新新/旧旧・切替・編集・長時間の網羅確認、起動時瞬間停止の原因、必要時のみ追加最適化・Worker検討。 |
| ロゴ・外観 | Registry移行完了後に残存PNG9枚・専用ブランド処理・設定・専用CORS経路を一括廃止。壁面照明は未実装。個別ロゴ・入口・屋根・Reverse・発光ライン等は必要時に確認。P154欠損時の白看板抑制は保留。 |
| OSM編集 | OAuth復帰のSafari確認、TEST changeset source/created_by確認、タグ削除UIの安全設計、本番実送信・確定保存・Geofabrik反映の承認と検証。 |
| その他 | バッチ起動遅延、PBF世代ハッシュ、未組立relationの影響、Devkitパネル本番確認、上空ちらつき・低空ズーム時のヘリ欠けは必要時に調査。 |

旧工程の詳細は分離前の記録。未確認項目は分離後の最新コードで実装・解消状況を確認してから着手する。完了済み工程を繰り返さない。

## 5. 保護対象・注意事項

- 旧リポジトリ・旧配信、重要なGit履歴、固定Engine参照・保護テスト、森、Geofabrik最新/前回地図原本・JSONログ、OAuth/PKCEを無断変更しない。責務上必要なEngine改修は具体的範囲を承認後に行える。
- 本番OSM実送信・確定保存は明示合意まで禁止。TEST/PROD認証分離、確認済み差分のみ適用、HTTP409競合検知、自動再送信なしを維持。
- 保存キー `komorebi3d:osm-tag-changes:v2:<type>/<id>` の既存データを保護。初回baseTagsと累積changesを保持し、旧データの自動移行・一括削除・全ストレージ消去をしない。OAuth復帰は同一state・30分以内・一度限りの復元契約を維持。
- 巨大地面メッシュの独立オブジェクト分割は禁止（承認済み内部細分化・曲面化は可）。公開時のゲームHTML自動再生成・上書き禁止。
- 移行済み旧PNG・名前識別・LOGO_BRANDSを復活させない。Devkitは任意、本体に依存関係を作らない。
- 書き込み許可・mock先行・自動テスト・検証区分・報告形式は [開発ルール](rules/development.md) に従う。STATUS更新はルール変更とは別。実機PASS後・方針変更後・チャット移行前に現在地と残課題を更新し、履歴を積み増さない。
