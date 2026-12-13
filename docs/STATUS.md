# 🌳 Komorebi｜現在地・次の開発

> 更新：2026-12-13（World CI・固定参照整理完了・Play実機PASS）。新しいチャットでは [開発ルール一式](rules/README.md) と本書を読み、必要な各リポジトリの最新 main を確認する。ユーザーの指定を優先。完了工程の詳細・試行錯誤はGit履歴を参照する。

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
- 連携完了時点の確認はPlay 9735640、Builder b770b43、World 4dc1445、Engine 601b32d。現在のmainとは区別。Builder最新main 9bb379f のActionsは失敗（run 48952048283、今回原因未調査・Builder変更なし）。

### 球面・描画・天体
- WGS84/ECEF・地表法線・姿勢・剛体変換を共通化。Play/Builderの球面移動・選択・編集配置は接続済み。通常地表・建物底面0m、水深1m。道路等の描画用オフセットは残る。
- A=WebGL、B=Three.js。太陽/月の独立z-fail影、半透明・グローは遮蔽物から除外。位置バイアス・GPU深度補正を撤去、near自動制御維持。補正なし版実機PASS。FPS標準60、Graphics計測・World共通表示は実機PASS。
- PlayはHYG v4.1の恒星5,070個、固定日2026-12-24 JST・観測地点による回転、大気減衰、太陽/月/時計・Universe設定、背景軌跡を導入。恒星・設定UIは実機PASS。Builderは天体追加対象外。天の川試験は撤去済み。

### 光学・照明（現在はSP1ベースの軽量製品開発フェーズ）

**2026-12-13 ユーザー合意・現在の最優先方針：SP1の軽さと自然な昼を維持しながら、SP2の夕焼け・夜空にどこまで近づけられるかを追求する。** 現在はSP2派生の高精度物理照明を完成させるフェーズではない。

- SP1から物理照明を導入してSP2に到達した。SP2自体は夕日・夜空の外観に成果があったが、SP2からさらに発展させる開発では、HDR・人間視点・分光計算等の複雑化と時計操作・高度変更時の負荷が問題になり、その製品開発経路を断念した。
- 現在はSP1ベースの派生開発。Git履歴を巻き戻したわけではなく、最新Engine・Worldと研究資産を保持したままSP1相当の軽量描画経路を復元し、SP2の優れた外観を必要な部分だけ軽量化して取り込む。
- **通常Playの光学・照明にWeb Worker（分光Workerを含む）、実行時の分光積分・大気レイマーチ、高負荷なHDR合成・全画面Bloom、複雑な物理照明パイプラインを再導入しない。** これらを用いた高精度化・負荷対策はSP2派生で既に試した研究フェーズであり、現在の課題への既定の解決策ではない。再導入・方針転換には別途ユーザーの明示合意が必要。
- 追加研究は禁止しない。必要ならDevkit・独立研究環境・オフライン計算でSP2やその後の分光モデルを利用・拡張し、比較・誤差検証を行う。製品に持ち込むのは軽量な連続近似式、必要最小限の事前計算LUT等の成果のみ。Devkitを実行時依存にしない。
- 物理量と表示量を分離し、太陽仰角・視線方向・観測高度など共通の自然法則の入力を使う。時刻・場所別の色指定や場当たり的な補正はしない。精度や物理機能の追加そのものを目標にせず、外観・軽さ・保守性を評価する。SP1相当の操作感・60FPS目標を優先し、重くなる候補は研究側に留める。
- 新しいチャットではまず既存研究・PASS済み実装を確認し、同じ高負荷方式を最初から作り直さない。太陽で成功した「研究環境で比較・検証 → 軽量化 → 製品接続 → 実機確認」の流れを大気・夜空にも適用する。

#### 経緯と研究成果

- SP1は簡易RGB大気散乱・照明、SP2は分光単一散乱・透過LUT・SH間接光・物理円盤を導入。HDR合成試験は実機5〜6FPSとなり撤退。地平線LUT改善も後に撤回。人間視点研究では固定露出・高輝度圧縮に変更し、360〜830nm・24分割を採用した。
- 物理研究の最終比較版：Play `679bae19f9b0a3b480b94ef3f1676cf67cb0a4ef`、World `bec5c610999375034b13c61ab9da181171d6740e`、Engine `094185e70d4bbabd8fa53cfd113ff2609288deef`。露出0.1、圧縮0.75。各Actions成功。Devkitで外観に違和感なしとの報告はあったが、後の比較ではSP1の正午・性能、SP2の夕日・夜をユーザーが評価。時計操作・高度変更時に物理計算が重い。視点回転単独はWorker要求キーに含まれず、負荷の内訳は未計測。
- 研究資産：太陽5772K・3.828e26 W、月Lambert反射、Rayleigh/HG散乱、Beer–Lambert透過、オゾン吸収48点、CIE積分360〜830nm・24分割、地表反射・間接光。単一散乱近似であり多重散乱等は未実装。これらは軽量RGB近似式の導出・検証に利用する。物理単位の係数を旧RGB式へそのまま移さない。

#### セーブポイント（ユーザー指定・Play基準）

| ポイント | Playコミット（復帰元） | 戻す条件 |
| --- | --- | --- |
| SP1：最終撤退地点（物理照明導入前） | [`26ed9102b77b72705b7edbd9620b2c7dbb5cc0c4`](https://github.com/shuma-fujita/komorebi-play/commit/26ed9102b77b72705b7edbd9620b2c7dbb5cc0c4) | 物理照明の開発全体がうまくいかず、今回の取り組みを諦めて旧太陽・旧照明まで戻す場合 |
| SP2：開発再挑戦地点（物理照明・高速描画版） | [`3bd7f80fcbf2aaf20b7dbfff9d540c640b4d78c3`](https://github.com/shuma-fujita/komorebi-play/commit/3bd7f80fcbf2aaf20b7dbfff9d540c640b4d78c3) | 人間視点等の追加開発で再び重くなる・外観が悪化するなど失敗したが、現在の綺麗な夕日・星空・高速な物理照明を維持してやり直したい場合 |

各Playコミットの固定参照（実コード・CI確認済み）：

| ポイント | Engine固定参照 | World固定参照 |
| --- | --- | --- |
| SP1 | `fe419c0d335e7fcef3e1081b00791a3157576d4c` | `d7cb3b726f5f0ec63a8962fd5b58d5c595494ba0` |
| SP2 | `341f350ca85f7cf095bdd1c725d99e82c58b5ec0` | `f319fdbc2512d9776c73eb769e4e8f397310a3d4` |

SP2のWorld物理計算用Engine固定参照 `973b8d8351a3ff8e5c430fcbdc148461e1118e31`、旧互換用Engine参照 `396cc0a8b9ed0c19948e972df481989b8d17b975` も保持。SP1にも旧互換用参照がある。復帰時は対象時点の依存関係・CI・配信を確認し、ユーザーの承認を得て履歴を保持する切り戻しコミットを作る。自動切り戻し、強制push、バックアップブランチ・HTMLの追加はしない。セーブポイントは今後のSTATUS更新でも維持する。


比較用Pagesは維持する：[SP1](https://shuma-fujita.github.io/komorebi-play/sp1/komorebi3d/dev.html) / [SP2](https://shuma-fujita.github.io/komorebi-play/sp2/komorebi3d/dev.html)。両者の固定コミットは変更しない。設定キーを分離し地図・ロゴキャッシュは共用する。

#### 現在地と次の工程

- Play `7463202` までにSP1相当の旧RGB照明を復元し、通常起動の分光Worker・HDRを無効化。旧霧・月光設定を維持。
- 太陽研究：Devkit [太陽高度研究](https://shuma-fujita.github.io/chappy-devkit/graphics-research/physical-lighting/solar-altitude.html?v=af3d6ba) の実機比較により、太陽円盤はSP2の440〜680nm・24分割と旧表示変換（露出0.003）を採用。最終分光研究は保持。128×64元格子・符号付きRGB Float32・補間後クリップ、96KiB。ユーザー提供JSONの13,082条件（薄明9,955）の最大表示誤差0.00000959/255、真空基準最大Y誤差0.0000027%。これは元LUT再現精度であり物理精度・製品性能の保証ではない。
- Engine `f28063822632001cb73503cccaefbdb52595138f`、World `bf3c19cbcedfb4e5172f6df94cafa5c70c04f443`、Play `7615427005bd81bc9bfd2beaeef056686d0d1d8e`：太陽LUTを固定データとして内蔵し、A/Bの旧太陽円盤・ハローへ接続。球面LUTに楕円体正規化座標を対応させ、地平線下の中心は接線方向にクランプし既存の画素遮蔽を維持。ハロー形状・倍率を維持し相対Y平方根で減衰（暫定表示近似）。物理描画分岐、空・建物照明・月・星の数式は保持。Devkit実行時依存なし。
- Engine・World・Play最終Actions成功（Play run 49090199183）。Play `7615427` の太陽接続についてユーザー実機PASS「いい感じ！」。端末別・A/B別・定量FPS・個別条件の網羅確認、配信SHAの独立検証は未実施。太陽LUTと軽量経路を維持する。

- 太陽管理パネル：Play `f9f9758bf7c1050fd1834f55d590c61f12fd2aa7`（固定Engine `50da336b0d6eaa83c680c817e9144906cb5b878a`、固定World `e4c929418d33b1dd25c006a2e6d050cf6e4d88fd`）。Universe Engineパネルに独立した太陽タブを追加。角度・観測高度を基準に共通LUTでプレビューし、同期ONはゲームの太陽位置・カメラ高度、OFFはプレビューのみ自由操作。ハローの明るさ・広がりはゲームと共通設定・保存（初期値1.0×・4.2×）。背景・部分遮蔽のプレビューは近似。ユーザー実機PASS、Engine・Play Actions成功。World CIのAPI記述順検査を公開APIの存在検査に改め、既存の動作検証を維持。World `a02287328a0b3b150f005e677c43be5ee37e8114` のActions成功（run 49097576234）。Playの全通常JS・CIのWorld固定参照を同SHAに統一し、Play `5c6ad9cbf2aa2a48ef8fab56ebf6397aa8b51962` のActions成功（run 49097834354）、ユーザー実機PASS。Engine固定参照は変更なし。端末・A/B別の網羅検証、定量FPS、配信SHA独立検証は未実施。
- 次工程：SP1の軽量な空を基準にSP2の方向別薄明散乱・夕焼けを研究し、簡潔なRGB近似式または小規模LUTに落とす。次に局所空輝度に応じた恒星の出現、月光を改善する。太陽・ハロー・太陽パネルのPASS済み機能は維持し、各工程で昼・夕方・夜と操作感をSP1/SP2比較する。通常Playでの高負荷な物理計算への逆戻りはしない。

### 地図・店舗・ロゴ
- Geofabrik関東PBF → EPSG:6677の2km JSON（松戸0_0・上野-6_-4）、最新/前回を保持。起動時Overpassなし。バッチ状況はWorldで確認。
- 新旧独立生成、表示中のみ生成、中断/再開・再利用、6ms予算・近傍優先・遠方集約・POI早期公開、生成時geometry参照共有を維持。地表・水面・河岸・島を実装、DEM対象外。
- 店舗と建物のOSM ID・元タグを保持。所属・階数・入口・ファサードは共通処理。Commons P154 / Registry v2、横長/シンボル別Reverse・背景色・紐付け・発光設定、残存PNG9枚とCORS経路を維持。日没点灯・日の出消灯、自己発光・局所グロー（全画面Bloom撤回）。東横INN上層看板・青色ライン導入済み。

## 3. 次の開発・保留事項

Builder連携は一区切り。太陽・太陽パネルは実機PASS。World CI・固定参照整理は完了。現在の最優先はSP1の軽さを維持しながらSP2の夕焼け・夜空へ近づける軽量モデル改善。その他は保留。未確認項目は最新コードで解消状況を確認してから着手する。

| 分野 | 残課題・候補 |
| --- | --- |
| 球面・物理 | 地表・建物・付属物・影・選択・衝突・カメラ・高度・境界・A/Bの総合整合/性能確認。物理面と描画オフセットの分離、重力・慣性、自転公転・固定日廃止、将来の宇宙拡張。地球優先。 |
| 天体・照明 | 上記の軽量照明・太陽・夕焼け・夜空の改善を優先。背景軌跡の遮蔽、遠景・霧、月面画像・軌跡ガイドは保留。天の川・影FPS最適化は保留、再開は別途合意。 |
| 地図 | 隣接タイルのシームレス化（先読み・保持・破棄・境界/ラベル重複）、橋の床版・橋脚、地形最適化。カメラ外描画省略とアンロードは別。 |
| 性能・安定性 | 新新/旧旧・切替・編集・長時間・端末/A/B網羅、起動時瞬間停止。光学・照明のWorker再導入は現フェーズ対象外（上記方針参照）。診断撤去単独、上空ちらつき・低空ズーム時ヘリ欠けは必要時確認。 |
| ロゴ・外観 | Registry移行完了後の残存PNG・専用ブランド処理/設定/CORS経路の廃止、壁面照明、個別ロゴ・入口・屋根・Reverse・東横INN青色ライン等の確認。P154欠損時の白看板抑制は保留。 |
| OSM編集 | Safariを含むOAuth個別検証、TEST changeset source/created_by、タグ削除UI、本番実送信・確定保存・Geofabrik反映の承認と検証。 |
| その他 | バッチ遅延、PBF世代ハッシュ、未組立relation、Devkitパネル本番確認。 |

## 4. 注意事項

- [開発ルール](rules/development.md)・[設計原則](rules/design-principles.md) を優先。責務を分け、共通自然法則を基盤に、性能・保守性と拡張性を両立する。エンハンスに応じて再評価し、過度な汎用化は避ける。Devkitは任意で本体に依存させない。
- 本番OSM実送信・確定保存は明示合意まで禁止。TEST/PROD分離、PKCE、HTTP409競合検知、自動再送信なし。保存キー `komorebi3d:osm-tag-changes:v2:<type>/<id>`、初回baseTags・累積changesを保持。旧データの自動移行・一括削除禁止。OAuth復帰は同一state・30分以内・一度限り。
- 旧配信・固定Engine参照・保護テスト・森・最新/前回地図原本・JSONログを保護。巨大地面メッシュの独立オブジェクト分割、公開時ゲームHTML自動上書き、移行済み旧PNG・名前識別・LOGO_BRANDSの復活は禁止。
- STATUSは現在地と残課題を置換更新し、工程履歴を積み増さない。Actions・Pages・稼働PASS・実機外観/操作/性能PASSの区別を維持する。
