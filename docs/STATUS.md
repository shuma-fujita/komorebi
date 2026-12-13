# 🌳 Komorebi｜現在地・次の開発

> 更新：2026-12-13（HDR互換合成切り戻し・セーブポイント確定）。新しいチャットでは [開発ルール一式](rules/README.md) と本書を読み、必要な各リポジトリの最新 main を確認する。ユーザーの指定を優先。完了工程の詳細・試行錯誤はGit履歴を参照する。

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

### 物理照明（実機で夕日・星空・軽さの復帰確認、昼の暗さは残課題）

**方針：現象は実装対象ではなく検証対象。** 共通の発光・伝播・散乱・吸収・反射の法則を基盤に、映像美とリアルタイム性能を両立する。物理世界と観測者の知覚を分離し、人間視点の変換を既存の描画経路内に組み込む方向で検討する。60FPSを目標とし、正常な恒星・夕日・発光表現を劣化させない。恒久ルール本文の変更は別途承認。

#### セーブポイント（ユーザー指定・Play基準）

| ポイント | Playコミット（復帰元） | 戻す条件 |
| --- | --- | --- |
| SP1：物理照明導入前 | [`26ed9102b77b72705b7edbd9620b2c7dbb5cc0c4`](https://github.com/shuma-fujita/komorebi-play/commit/26ed9102b77b72705b7edbd9620b2c7dbb5cc0c4) | 物理照明の開発全体がうまくいかず、今回の取り組みを諦めて旧太陽・旧照明まで戻す場合 |
| SP2：物理照明・高速描画版 | [`3bd7f80fcbf2aaf20b7dbfff9d540c640b4d78c3`](https://github.com/shuma-fujita/komorebi-play/commit/3bd7f80fcbf2aaf20b7dbfff9d540c640b4d78c3) | 人間視点等の追加開発で再び重くなる・外観が悪化するなど失敗したが、現在の綺麗な夕日・星空・高速な物理照明を維持してやり直したい場合 |

各Playコミットの固定参照（実コード・CI確認済み）：

| ポイント | Engine固定参照 | World固定参照 |
| --- | --- | --- |
| SP1 | `fe419c0d335e7fcef3e1081b00791a3157576d4c` | `d7cb3b726f5f0ec63a8962fd5b58d5c595494ba0` |
| SP2 | `341f350ca85f7cf095bdd1c725d99e82c58b5ec0` | `f319fdbc2512d9776c73eb769e4e8f397310a3d4` |

SP2のWorld物理計算用Engine固定参照 `973b8d8351a3ff8e5c430fcbdc148461e1118e31`、旧互換用Engine参照 `396cc0a8b9ed0c19948e972df481989b8d17b975` も保持。SP1にも旧互換用参照がある。復帰時は対象時点の依存関係・CI・配信を確認し、ユーザーの承認を得て履歴を保持する切り戻しコミットを作る。自動切り戻し、強制push、バックアップブランチ・HTMLの追加はしない。セーブポイントは今後のSTATUS更新でも維持する。

#### 現在のmain・検証（SP2）

| 対象 | 最新main | 検証 |
| --- | --- | --- |
| Engine | `63d8ccf69de6f46bad80f949d98bb412dbb28b60` | [Actions成功](https://github.com/shuma-fujita/komorebi-engine/actions/runs/49043087363) |
| World | `bfabe8cb70a88ffe04fd64c91872b22491fa4f23` | [Actions成功](https://github.com/shuma-fujita/komorebi-world/actions/runs/49043093564) |
| Play | `3bd7f80fcbf2aaf20b7dbfff9d540c640b4d78c3` | [Actions・Pages成功（再実行）](https://github.com/shuma-fujita/komorebi-play/actions/runs/49043100306) |

実機入口：[切り戻し版](https://shuma-fujita.github.io/komorebi-play/komorebi3d/dev.html?v=3bd7f80)。通常起動（hdr=1なし）。ユーザーは2026-12-13に夕日・星空の美しさと軽さの復帰を確認。昼間の暗さは残る。全条件・全端末のPASSではない。

HDR観測モデル研究ではiPhoneのEXT_float_blend非対応が判明。RGBA32Fのシェーダー合成・共有深度/ステンシル等はDevkitの検証で成立したが、製品組込後は5〜6FPS、昼の星、夜の過度な明るさ・モノクロ化、東横INNの青いライン・看板の白飛びが発生。製品の互換合成を切り戻した。研究成果はGit履歴とDevkitに残す。HDRオプションの旧実装は残るが通常起動では無効。

#### 実装済みの構成（Step 1〜6）

- Universe：固定日2026-12-24 JST、地球自転と太陽・月の位置、慣性恒星座標、天体固有物性。太陽は等方黒体放射（5772K、3.828e26 W）、月はLambert近似（拡散反射率0.18、幾何アルベド約0.12）。地球晴天大気は分子・エアロゾル・オゾンの密度/光学特性。
- World Engine：逆二乗伝播、波長別Beer–Lambert透過、Rayleigh/HG単一散乱、球面大気柱密度LUT、キャッシュ散乱、Lambert反射・地表反射・半球積分。地球の幾何遮蔽と受光位置別の遮蔽を共通化。球面近似の大気・一様地表（反射率0.2）、有限精度・単一散乱・多重反射なし。屈折・多重散乱・日月食等は未実装。
- Graphics：CIE近似（440〜680nm、24帯域）→線形RGB、分光透過LUT、物理空放射輝度テクスチャ、9係数SH間接光、A/Bの物理入力API、太陽/月円盤の放射輝度・視線別透過、恒星の物理空合成・透過。恒星透過は太陽スペクトル基準の近似。恒星のコントラストは暫定表示近似。円盤の表示拡大は維持、物理モードの人工太陽ハローは無効。暫定共通露出0.003、旧skyDisplayRgbの表示変換が残る。
- Komorebi World：`physical-environment.js` でEngineを接続、`physical-sky-worker.js` で計算、`physical-render-controller.js` で最新要求を集約（高度25m刻み、1件処理中、前回完全フレーム保持）。`celestial-clock.js` で旧照明から時計・月姿勢を分離。物理モードは旧照明を通常適用しない。障害復帰と互換ビュー用に旧経路は残す。完全削除は実機検証後。
- Play：物理照明有効、森/松戸共通。月光倍率は物理反射後・直接光/散乱/地表反射への分岐前に適用（1=物理基準、UI既定100000、最大200000）、月円盤自体と物性は変えない。恒星表示倍率も維持。星は昼間も存在し、背景光と視覚特性により見え方が決まる。昼だから星を消す処理は追加しない。
- 起動障害はCDNのWorker直接起動で発生（計算0・反映0、undefined、旧照明復帰）。Play同一オリジンの `physical-worker-host.js` から固定Worldモジュールを動的importする構成で実機稼働確認。診断v3bでWorker段階・計算/反映回数・時刻/高度・エラー・エネルギー数値を表示。静的import検査の誤検出と診断波長端点の丸め誤差は修正済み。


#### 次の開発

- 最優先：既存の高速描画経路に人間視点の明るさ変換を組み込む設計を検討する。後段の全画面HDR測光・合成を前提にしない。まず昼の暗さを解消し、夕日・星空・夜間の発光色・FPSを維持する。物理定数や正常な描画機能を理由なく変更しない。
- 過去の単位・Lambert・観測者モデル・GPU合成の研究結果はGit履歴とDevkitから必要に応じ再利用する。光量基準の不整合、露出、色変換等は未解決。研究の成功と製品採用を区別する。
- Web Workerは維持。時刻・25m刻みのカメラ高度・月光倍率・観測基準地点の変更、初回起動・マップ/Renderer再生成で物理計算。通常の水平移動で観測緯度経度は更新しない。計算終了後は待機し、前回の完全な計算結果で描画を続ける。時計操作時のカクつき改善は保留。
- 小工程で実機の外観・操作・性能を確認。A/B、昼・薄明・夜、高度、時計追従、長時間、Android/PC等の検証は未完了。現時点では次の設計の検討段階で、コード変更は未承認。

### 地図・店舗・ロゴ
- Geofabrik関東PBF → EPSG:6677の2km JSON（松戸0_0・上野-6_-4）、最新/前回を保持。起動時Overpassなし。バッチ状況はWorldで確認。
- 新旧独立生成、表示中のみ生成、中断/再開・再利用、6ms予算・近傍優先・遠方集約・POI早期公開、生成時geometry参照共有を維持。地表・水面・河岸・島を実装、DEM対象外。
- 店舗と建物のOSM ID・元タグを保持。所属・階数・入口・ファサードは共通処理。Commons P154 / Registry v2、横長/シンボル別Reverse・背景色・紐付け・発光設定、残存PNG9枚とCORS経路を維持。日没点灯・日の出消灯、自己発光・局所グロー（全画面Bloom撤回）。東横INN上層看板・青色ライン導入済み。

## 3. 次の開発・保留事項

Builder連携は一区切り。最優先は上記のSP2を基準とした人間視点の描画内組み込み・昼間の暗さの解消。その他は保留。未確認項目は最新コードで解消状況を確認してから着手する。

| 分野 | 残課題・候補 |
| --- | --- |
| 球面・物理 | 地表・建物・付属物・影・選択・衝突・カメラ・高度・境界・A/Bの総合整合/性能確認。物理面と描画オフセットの分離、重力・慣性、自転公転・固定日廃止、将来の宇宙拡張。地球優先。 |
| 天体・照明 | 上記の物理照明・観測モデルを優先。背景軌跡の遮蔽、遠景・霧、月面画像・軌跡ガイドは保留。天の川・影FPS最適化は保留、再開は別途合意。 |
| 地図 | 隣接タイルのシームレス化（先読み・保持・破棄・境界/ラベル重複）、橋の床版・橋脚、地形最適化。カメラ外描画省略とアンロードは別。 |
| 性能・安定性 | 新新/旧旧・切替・編集・長時間・端末/A/B網羅、起動時瞬間停止、必要時のみWorker等。診断撤去単独、上空ちらつき・低空ズーム時ヘリ欠けは必要時確認。 |
| ロゴ・外観 | Registry移行完了後の残存PNG・専用ブランド処理/設定/CORS経路の廃止、壁面照明、個別ロゴ・入口・屋根・Reverse・東横INN青色ライン等の確認。P154欠損時の白看板抑制は保留。 |
| OSM編集 | Safariを含むOAuth個別検証、TEST changeset source/created_by、タグ削除UI、本番実送信・確定保存・Geofabrik反映の承認と検証。 |
| その他 | バッチ遅延、PBF世代ハッシュ、未組立relation、Devkitパネル本番確認。 |

## 4. 注意事項

- [開発ルール](rules/development.md)・[設計原則](rules/design-principles.md) を優先。責務を分け、共通自然法則を基盤に、性能・保守性と拡張性を両立する。エンハンスに応じて再評価し、過度な汎用化は避ける。Devkitは任意で本体に依存させない。
- 本番OSM実送信・確定保存は明示合意まで禁止。TEST/PROD分離、PKCE、HTTP409競合検知、自動再送信なし。保存キー `komorebi3d:osm-tag-changes:v2:<type>/<id>`、初回baseTags・累積changesを保持。旧データの自動移行・一括削除禁止。OAuth復帰は同一state・30分以内・一度限り。
- 旧配信・固定Engine参照・保護テスト・森・最新/前回地図原本・JSONログを保護。巨大地面メッシュの独立オブジェクト分割、公開時ゲームHTML自動上書き、移行済み旧PNG・名前識別・LOGO_BRANDSの復活は禁止。
- STATUSは現在地と残課題を置換更新し、工程履歴を積み増さない。Actions・Pages・稼働PASS・実機外観/操作/性能PASSの区別を維持する。
