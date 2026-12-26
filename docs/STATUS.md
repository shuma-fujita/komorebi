# 🌳 Komorebi｜現在地と4つの開発方針

> 更新：2026-12-26。現行Playが製品開発の正本。新しいチャットでは [開発ルール一式](rules/README.md) と本書を読み、必要な各リポジトリの最新 main を確認する。本書は現在地・開発方針・残課題を示す。完了工程の詳細、過去のコミットや試行錯誤はGit履歴を参照する。

## 1. 開発構成と共通の現在地

| リポジトリ | 責務 |
| --- | --- |
| [Play](https://github.com/shuma-fujita/komorebi-play) | ゲーム・操作・プレイ用UI |
| [Builder](https://github.com/shuma-fujita/komorebi-builder) | 建物・店舗・OSM編集機能の正本、編集UI・mock |
| [World](https://github.com/shuma-fujita/komorebi-world) | 共通世界設定、地図・物体生成、表示更新・Engine接続 |
| [Engine](https://github.com/shuma-fujita/komorebi-engine) | Universe / World / Graphics / Controller の汎用基盤 |
| [Logo / Devkit](https://github.com/shuma-fujita/chappy-devkit) | ロゴ管理・任意の開発支援 |

実機入口：[Play](https://shuma-fujita.github.io/komorebi-play/komorebi3d/dev.html) / [Builder](https://shuma-fujita.github.io/komorebi-builder/komorebi3d/dev.html) / [Builder mock](https://shuma-fujita.github.io/komorebi-builder/komorebi3d/mock.html)。

- **Play/Builder連携：** Builder単体起動を維持し、Playはハンマーで編集機能を任意接続する。通常Play起動時はBuilderを読み込まない。BuilderはPlayに依存しない。認証復帰・接続失敗時の通常起動への復帰を維持。選択建物・所属店舗のみ取得し、編集・差分保存・通知はBuilder、局所更新はWorldが担当する。
- **共通描画・ロゴ：** 通常マップと編集プレビューは起動主体のWorldの建物生成・座標・Registry状態を共有し、編集状態・描画リソースは独立。Registryの重複初期化を避ける。旧互換入口は削除済み。Play `2526958`、Builder `162df60` の連携修正はActions成功・ユーザー実機PASS（定量FPS未測定）。
- **描画基盤：** A=WebGL、B=Three.js。太陽・月の独立z-fail影、半透明・グローは遮蔽物から除外。位置バイアス・GPU深度補正を撤去し、near自動制御維持。補正なし版・FPS表示・World共通表示は実機PASS。
- **地表面の裏面描画：** Worldの共通地表面属性とGraphics A/Bの半透明裏面描画を接続。地表面の裏面は80%透過、表面・建物・樹木・物理状態は維持。Play `c40a4df` は地表面透過のユーザー実機PASS。天体消失は後続の共通遮蔽修正で解消。Builder `708e56a` の実機確認は未実施。
- **天体の視覚遮蔽：** 地球内部に入る仮想描画カメラでは楕円体による天体の視覚遮蔽を無効化する。地球外部の遮蔽・物理照明・通常メッシュの深度処理は維持。Engine `47d4040` / World `b4ffbc6` / Play `7652559` はユーザー実機PASS。日没後の太陽も観察できる外観を採用。地下探索の製品方針追加ではない。定量FPS・全条件の網羅は未確認。
- **店舗・ロゴ：** OSM ID・元タグを保持し、所属・階数・入口・ファサードは共通処理。Commons P154 / Registry v2、Reverse・背景色・発光（昼夜連動・局所グロー）を維持。設定の正本は World `main/komorebi3d/maps/logo-mappings.json`（v3）。Worldは取得・検証・判定・描画、Builderはロゴ紐付けの編集・保存（World Contents書き込み権限のあるPAT）を担当。コードはSHA固定、データは最新main参照。発光・特殊ファサード・タグ設定はJSON直接編集とし、Builderは既存設定を保持する。紐付け優先順位は店舗ID > brand > brand未設定時name > タグ完全一致（複数一致時はキー辞書順）。Registry移行完了まで残存PNG9枚・CORS経路を維持。SafariのPAT自動入力は実機PASS、責務分離後の実機保存・表示は未確認。

- **テナント領域の基準軸：** 最長外壁方式を廃止し、World `tenant-layout.js` で外壁方向を90°周期・許容誤差±5°でグループ化し、外壁長合計が最大のグループの長さ加重円周平均を採用する。支持が拮抗する場合は方向のまとまり、次いで代表角度で決定する。建物外形・Node間隔による面積配分・直交分割・Way優先処理は維持。World `65cf9a5` / Play `58bc591` / Builder `c06fb56` はActions成功、Play・Builder Pagesデプロイ成功、ユーザー実機PASS（2026-12-26）。端末別・全形状の網羅、定量FPS、配信ページ自身のSHAは未確認。

- **遮蔽カリング研究：** Devkitに個別メッシュFAST研究（[v15](https://shuma-fujita.github.io/chappy-devkit/graphics-research/occlusion-lab.html?v=15)）を保持。製品への試験導入はFPS低下により撤回済み。再導入は別途明示合意まで行わない。既存の性能診断・A/Bレンダラー比較は維持する。

- **World固定参照の一元管理：** Play・Builderの `dependencies.json` を正本とし、`scripts/world-pin.mjs` で固定URLを生成・検証する。初期移行はActions PASS（Builderはユーザー確認）。仮SHAによる移行テストと一時ブランチ `world-pin-update/**` の生成専用Actionsを追加。生成結果の確認後にmainへ統合する設計で、自動main更新はしない。追加後のmain ActionsはPlay・Builder全3件成功。仮SHAの一時ブランチで両リポジトリのリモート生成Actions成功、製品入口の生成SHAとmainの固定SHA維持を確認。開発ルール第8節に反映。実在する別Worldコミット `65cf9a5` への更新はPlay・Builder双方で生成差分確認、main Actions・Pagesデプロイ成功、テナント領域のユーザー実機PASS。Builderの生成前の一時コミットでは固定参照不一致チェックが失敗したが、生成後のmainは成功。一時検証・生成ブランチは残存。Engine・SP2の固定参照は維持。

## 2. 今後の4つの開発方針

番号は分類であり、優先順位・実施順序ではない。着手する方針・工程はユーザーと決める。

### ① 光・空・大気の完成度向上

**目標：** 自然で美しい昼・夕焼け・夜空と地上照明の整合、軽快な操作（60FPS目標）。

**現在地：** 軽量RGB描画・高度0m基準の事前計算LUTを採用。太陽・月・恒星・昼夜・夕焼け・自己発光、融合大気を実装済み。現行の円盤・ハロー・太陽管理パネル・夜空と環境光の下限撤去・固定色の霧無効化・B固有の色補正撤去はユーザー実機PASS。大気パネルはゲームと共通の色モデルを使用。

**残課題**
- 観測高度による空の色、月光の大気散乱、空と地物の照明の整合、定量色一致・性能検証。
- 環境光・太陽の照明色と強度・月光倍率・表示変換・円盤とハローの補正を棚卸しし、物理近似と演出を区別する。
- 背景軌跡の遮蔽、月面画像・軌跡ガイド、天の川は保留。再開は別途合意する。

**固有の制約：** 共通入力（太陽仰角・視線方向・相対方位・観測高度等）から現象を導き、時刻・場所別の色指定はしない。物理量と表示量を分離し、実測負荷に基づき最適化する。光学・照明用Worker、実行時分光積分・大気レイマーチ、高負荷HDR合成、全画面Bloom、複雑な物理照明は無断再導入しない。高度な研究は④または独立環境で行い、軽量近似・必要最小限のLUTを製品に取り込む。

参考：[太陽高度研究](https://shuma-fujita.github.io/chappy-devkit/graphics-research/physical-lighting/solar-altitude.html?v=af3d6ba) / [融合大気の外観比較](https://shuma-fujita.github.io/chappy-devkit/graphics-research/physical-lighting/sky-scene.html?v=692cdfc)。

### ② マップのシームレス化

**目標：** 2kmタイルの境界を意識せず、球面上を自由に移動できる世界。

**現在地：** Geofabrik関東PBFからEPSG:6677の2km JSONを生成。松戸0_0・上野-6_-4の最新/前回データを保持。地表・水面・河岸・島を実装済み。

**残課題**
- 少数の隣接タイルで移動に応じた先読み・生成・保持・破棄を確立する。
- 地形・道路・建物・店舗・ラベルの境界での欠落・重複・座標の連続性を確認する。
- 移動範囲を段階的に拡張する。橋の床版・橋脚、地形最適化、バッチ遅延・PBF世代ハッシュ・未組立relationも関連課題。

**固有の制約：** 起動時Overpass不使用、DEM対象外。新旧独立生成、表示中のみ生成、中断/再開・再利用、6ms生成予算、近傍優先、遠方集約、POI早期公開、生成時geometry参照共有を維持。カメラ外の描画省略とアンロードは分離し、地図・物体生成はWorldに集約する。

### ③ 世界の物理法則の整備

**目標：** 物体の種類を問わず共通の自然法則が作用する世界。

**現在地：** WGS84/ECEF・地表法線・姿勢・剛体変換を共通化。Play/Builderの球面移動・選択・編集配置を接続済み。通常地表・建物底面0m、水深1m、道路等に描画用オフセットが残る。太陽・月・時計・Universe設定・観測地点による恒星の回転を実装済み（HYG v4.1、5,070個、固定日2026-12-24 JST）。

**残課題**
- 地表・建物・付属物・影・選択・衝突・カメラ・高度・境界の整合を確認し、物理面と描画オフセットを分離する。
- 重力・慣性・運動・衝突等を共通基盤として整備する。
- 自転・公転の共通化、固定日の廃止、将来の宇宙拡張。

**固有の制約：** [設計原則](rules/design-principles.md) に従い、まず地球上の整合を優先する。Builderは天体追加対象外。

### ④ マルチコア対応の研究

**目標：** 高度な計算と快適な操作を両立できる性能基盤。

**現在地：** Web Workerを採用したSP2で物理照明・夕日・星空の外観に成果。発展研究のHDR・分光計算では時計操作・高度変更時の負荷が課題。HDR合成試験は実機5〜6FPS、負荷内訳は未計測。

**残課題**
- SP2を基準にメインスレッド・Worker・GPUの責務、計算頻度・データ転送・キャッシュ・待ち時間を実測する。
- マップ拡張・物理法則の高度化に伴う負荷と並列化の効果・コストを比較する。
- 高精度計算と快適な操作の両立を研究し、成果に応じて将来の製品正本化を検討する。

**固有の制約：** 現時点では研究。研究再開・通常PlayへのWorker再導入・製品採用は明示合意が必要。端末・A/B・操作条件別に性能を評価し、Worker使用だけで高速化を保証しない。

### 研究資産・固定参照（④ SP2）

- [研究用公開ページ](https://shuma-fujita.github.io/komorebi-play/sp2/komorebi3d/dev.html) / Play固定コミット [`3bd7f80fcbf2aaf20b7dbfff9d540c640b4d78c3`](https://github.com/shuma-fujita/komorebi-play/commit/3bd7f80fcbf2aaf20b7dbfff9d540c640b4d78c3)。
- 固定参照：Engine `341f350ca85f7cf095bdd1c725d99e82c58b5ec0`、World `f319fdbc2512d9776c73eb769e4e8f397310a3d4`、物理計算用Engine `973b8d8351a3ff8e5c430fcbdc148461e1118e31`、旧互換用Engine `396cc0a8b9ed0c19948e972df481989b8d17b975`。固定コミット・公開ページ、設定キー分離、地図/ロゴキャッシュ共用、オリジン全体のストレージ削除禁止を維持。
- 発展研究の参照：Play `679bae19f9b0a3b480b94ef3f1676cf67cb0a4ef`、World `bec5c610999375034b13c61ab9da181171d6740e`、Engine `094185e70d4bbabd8fa53cfd113ff2609288deef`。分光単一散乱・透過LUT・SH間接光・物理円盤、太陽・月・大気の物理モデルを保持。多重散乱等は未実装。物理単位の係数を軽量RGB式にそのまま移さない。

## 3. 共通の保守・未完了事項

4つの開発方針とは別に、既存機能の保守・品質確認を管理する。着手はユーザーと決め、最新コード・実機で解消状況を確認する。

### 未完了機能・保守

- **最優先の継続工程：OSM保存形式の統一（ユーザー承認済み）。** 新規nodeの位置とタグを別レコードに分けず、既存更新と共通の `komorebi3d:osm-changes:v3:<type>/<id>` を使用する。仮IDは建物間で一意、正式IDへの切替は保存・読み戻し成功後に旧キー削除。WGS84位置を正本とし、Worldが統合・所属・描画・Geofabrik反映後の解放、Builderが編集・保存・送信、Playは接続のみ。World main `6cafe29` まで基盤・保存関数・起動時統合・新規nodeの局所更新を追加。`754e97d`、`875d4ed`、`bf51a31`、`eb9c8c0` はActions成功。最新 `6cafe29` のActionsは success。次は既存要素のv3リアルタイム更新、所属なしnode・起動時重複/削除の検証、送信中の復旧情報と二重送信防止、Builder保存経路・OAuth復帰・管理パネルの接続、Play/Builderのmanifest更新、実機検証。現時点で製品の保存経路は未切替。既存GUのv1/v2データは自動移行・削除しない。ユーザーによるGU本番登録 node/14520886401 と表示修正後の実機PASS報告あり（Geofabrik吸収未確認）。固定Engine・地図原本は変更しない。

- **平面図からの新規node登録：** Builder mock `6add1a8` はActions静的・地図チェック、Pages公開、実機UX確認PASS。既存平面図操作、仮名 node A/B…、所属階のビル一覧、level初期設定、仮名非送信、未登録nodeの再読み込み時破棄を維持。製品では既存タグ編集・送信確認・OAuthを共用し、新規作成と正式IDへの局所置換を追加する。本番送信の製品開放は未実施。2026-12-25にBuilder `a1fef2d` / Play `e918429` で新規仮nodeのOAuth復帰（仮ID・位置・タグ・確認画面・所属建物）に対応。Builder `37c17a7` / Play `b666055` で新規node送信成功時のOSM要素・changesetリンクを確認画面／編集復帰後／再読込後に表示（成功ケースのみ）。新規node送信フラグは引き続き無効、Safari実機の往復確認と本番送信は未実施。
- **OSM編集（API読み取り0回化）：** World `ac721b2` のPBF変換・地図元情報保存、Builder `de95f6a` の元情報からの確認JSON/XML生成、Play `b0f3c73` のWorld共有をコード反映。確認時・送信直前のOSM GETは不要。元のOSM情報が欠ける旧地図JSONでは送信を禁止する。最新/前回地図JSONは保護のため未再生成で、再生成・Safari実機・本番送信検証は未実施（本番実送信は別途明示承認が必要）。タグ削除UI、TEST changeset source/created_by は別途確認。
- **ロゴ移行：** Registry移行完了後に残存PNG・専用ブランド処理/設定/CORS経路を廃止する。P154欠損時の白看板抑制は保留。
- **性能改善：** 影FPS最適化・診断撤去は必要時に検討する。

### 既知の不具合（現行版で再確認が必要）

- 起動時の瞬間停止、上空のちらつき、低空ズーム時のヘリ欠け。過去の報告に基づく残課題であり、現行版での再現・解消は未確認。

### 未検証事項

| 対象 | 確認内容 |
| --- | --- |
| 性能・安定性 | 新新/旧旧・切替・編集・長時間・端末/A/Bの網羅 |
| ロゴ・外観 | 壁面照明、ロゴ・入口・屋根・Reverse・東横INN青色ライン等。建物ロゴの方向別配置・テナント小窓の変更後のiPhone実機外観・A/B描画差・定量FPS |
| OSM編集 | Safariを含むOAuth個別検証、物理的な接続ファイル削除試験、本番OSM実送信（新規nodeを含む）・確定保存・Geofabrik反映。本番送信・確定保存は明示承認が必要 |
| Devkit | パネル本番確認 |

## 4. 現在の保護対象・開発上の制約

共通の開発ルールは [docs/rules/](rules/README.md) に従う。

- **保護対象：** 旧komorebiの配信・旧ソース、固定Engine参照、保護テスト、森、最新/前回地図原本、JSONログ、SP2研究資産。変更は明示承認を得る。自動切り戻し・強制pushは禁止。
- **OSM編集・保存：** 本番OSM実送信・確定保存は明示合意まで禁止。TEST/PROD分離、PKCE、HTTP409競合検知、自動再送信なし。現行製品の保存キー `komorebi3d:osm-tag-changes:v2:<type>/<id>`（v3統一へ移行開発中）、初回baseTags・累積changesを保持。旧データの自動移行・一括削除禁止。OAuth復帰は同一state・30分以内・一度限り。
- **製品固有の禁止事項：** 巨大地面メッシュの独立オブジェクト分割、公開時ゲームHTML自動上書き、移行済み旧PNG・名前識別・LOGO_BRANDSの復活は禁止。
- **Devkit：** 任意の補助ツールであり、本体に依存させない。
- **参照・配信：** 固定参照・最新main・配信SHAを区別する。
