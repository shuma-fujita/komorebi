# 🌳 Komorebi 3D｜現在地・次の開発

> 更新：2026-12-07。正本はGitHub main。最初に [docs/rules/](rules/README.md) を全て読み、必要な最新コードを確認する。過去の経緯はGit履歴を参照。

## 1. 現在の開発状況

### 起動時操作レスポンス（P1〜P5）
- 高速化実装・採否判断終了。P5-D実機6項目PASS（6928151、Actions成功47760810232、配信c4bba433511acc4c5061）：生成中のヘリ操作、建物・道路・地面、ロゴ、ラベル、自動選択・タップ、旧地図完走。
- 採用：Registry到着集約・同一revision再解析省略、建物照合索引、準備分割、反映時ラベル二重更新撤去、画像加工分散、P154画素処理、対象建物のみ差し替え、建物・ラベルID索引と探索候補除外。
- P5-C②正式採用：ラベル平均1.58→0.78/0.84ms（加重平均0.81ms、約49%短縮）、最大29→23ms。生成19.162→20.854/22.511秒、全体時間への因果は未確定。
- 不採用・復元済み：P4-D④-B、P5-A① MessageChannel、P5-B②静的描画記述子キャッシュ、P5-C① SVG再利用。P5-A②③は再開しない。追加高速化なし。
- 最終完走（15:17〜15:18）：新7772要素・362916頂点・16.233秒、旧7684要素・317628頂点・25.327秒。初回10ms、最大105ms、100ms超2回（地面登録102ms、準備41ms＋Registry55ms）。表示条件が異なり従来計測と直接比較しない。両地図終了後5秒までログ取得。
- 計測整理版432d2c0、Actions成功47763213474。通常出力を簡潔化し、?profile=detail で詳細出力。内部集計・停止分析・ハッシュ・JSON診断維持。**整理後のPages実配信・Safari簡易確認（起動・操作・通常/詳細ログ）が残る。** A/B同時安定性は別タスク。

## 2. 未完了の開発タスク
ユーザーの希望を優先し、以下を勝手に全て着手しない。

### 新旧マップ世代管理・生成制御（新計画）
- Step 1：松戸0_0・上野-6_-4のGeofabrik生成と一括公開対応。実データのバッチ検証待ち。
- Step 2：最新・前回世代の自動管理を実装。初回2タイル公開と次の異なるPBF世代での繰り上げ検証待ち。Step 3：参照先変更、Step 4：旧OSM廃止・保護ルール整理、Step 5：表示中の地図のみ生成・不要な未完了生成の中断・完了済み再利用を実装（Safari確認待ち）、Step 6：Worker並列化、Step 7：総合検証。
- 旧OSMは置き換え確認まで保持。固定Engineは変更しない。

### A/B同時表示の安定性
- 独立タスク・未着手。新旧地図完走済みだが同時描画の継続安定性は未確認。端末・表示条件別に切り分ける。高速化計画の完了条件外。

### 簡易地形（Simple Terrain）
- Step 1 Geofabrik B/C・Pages成功、合成テストPASS。関東の未組立relation3件（松戸影響未特定）。元形状・タグ・ID保持。
- Step 2 単色地表・固定優先順位、Step 3 水面和集合と陸地差分・垂直河岸・島・境界は実装済み。5m版実機PASS後、深さ一律1mに変更（当該仕様の個別確認未記録）。Step 4 橋の床版・橋脚、Step 5 最適化・共通化が残る。標高DEM対象外。

### OSM本番登録
- Step 1〜5完了。Step 6 本番実送信・確定保存・Geofabrik反映検証は明示合意まで禁止。
- OAuth復帰：同一state・30分以内の一度限りのsessionStorage復元。自機/カメラ・編集中要素/タグ行・対象ビル形状/所属店舗を保存し地図非依存で編集・プレビューを先行復元。基本保存失敗なら遷移中止、形状追加保存失敗なら基本復元維持。通常リロードは復元しない。Safari実機未確認。
- TEST changeset任意source・created_by=Komorebi Builderの送信確認、タグ削除UIは未完了。削除UIは操作・安全対策合意まで保留。
- タイル名追従、タグ保存/開放直後の3D・タグ行・施設一覧、再読込保持、Geofabrik反映、localStorage店舗名検索を必要時確認。

### 地図の自動更新・配信
- Geofabrik関東PBF→松戸2km JSON→コミット・Pages公開（A→B→C）。Aは毎日10:17 JST指定。起動遅延の根因未特定。最新バッチはActionsで確認。
- 旧2km索引と本体の不整合を再調査（11/22時点559枚対84枚）。保護・公開サイズを考慮。配信index・本体・端末キャッシュ一致を必要時確認。

### 描画・店舗外観・UI
- 個別未確認：KFC・吉野家・みずほのWikidata除外、日高屋・まねきねこ・楽天モバイルの旧専用PNG撤去（楽天はbrand:wikidata不足）、自動ドア道路優先（星乃珈琲の壁面番号不一致）、編集プレビュー非同期ロゴ、屋根着色、SVG直接Reverse補正、P154比率、鳥貴族東口、画像形式別対応。総合外観PASSを個別・全端末・A/B網羅PASSと混同しない。
- P154欠損時の白看板抑制は保留（起動回帰で撤回）。任意QIDの比率・タイムアウト、上空ちらつき・低空ズーム時ヘリ欠け・FPSは必要時確認。道路高さ変更は原則避ける。
- Devkitパネルはmock実機PASS、dev実機未記録。旧ブランド定義整理・未移行PNGは最新コードを確認して進める。

### 隣接タイルのシームレス化
- 中央2kmタイル0_0表示、連続移動未実装。先読み距離・保持数・読み込み/破棄・境界要素/ラベル重複排除を設計。カメラ外描画省略とアンロードは別。
- 近距離優先・段階生成・移動時再優先化・POI早期公開・遠方バッチ集約（Step 5-G）は実装済み。繰り返さない。

## 3. 現行仕様
- ゲーム：[dev.html](../komorebi3d/dev.html)、森／松戸、ヘリ、A=WebGL、B=Three.js。UIはbuild-ui.mjsと共通部品、4枠・6種類のパネル。mockは3Dなし・ストレージ読み取り専用。
- 地図：map-loader.js、旧/新Geofabrik静的JSONを独立取得、起動時Overpassなし。map-builder.js / map-labels.js / map-occupants.js、6ms生成予算・rAF+setTimeout維持。自動選択200m・探索80ms/安定120ms、タップ距離制限なし。
- OSM：TEST/PROD別認証キー・Client ID、OAuth/PKCE共通。version競合HTTP409、確認差分のみ適用、未変更タグ保持、自動再送信なし、送信中操作制御。
- 保存：osm-pending-changes.js、komorebi3d:osm-tag-changes:v2:<type>/<id>（1要素1キー）。{type,id,osmVersion,changes,baseTags}、null=未送信・正整数=本番成功。連続編集は最初のbaseTagsと累積changes保持。旧v2移行/削除なし、旧baseTags:null対応。店舗名changes→baseTags。新地図へ一度重畳、本番version以上/手動タグ一致で自動開放。手動保存・開放維持。
- 建物/店舗は別要素。同名別ID保持、同一店舗ID先着。内包・最小建物優先、外周1m以内は曖昧でない時のみ警告付き補完。levelは0始まり、明示height/階数優先、欠損は店舗level推定、1階4m・推定上限180m。末尾セミコロン描画時のみ許容、元タグ保持。
- ロゴ：Commons P154優先、失敗時Registry、共通非同期キューと建物差し替え。店舗個別→brand→明示name→brandなし同名name。QID除外・overrideは最新コード参照。移行済みPNG/名前識別/LOGO_BRANDS復活禁止。
- Registry JSON v2 logos/stores、horizontal/symbol別reversed:boolean・背景色。旧v1読取互換、旧none/full変換、bottom・新旧混在・衝突はエラー。画像SVG/PNG/WebP/JPEG/AVIF、metadata旧形式互換。Reverse共通maps/logo-color-reverse.js。Picker v2 postMessage、PAT明示保存、iframe sandbox=allow-scripts、CORS画像取得。v2移行・Reverse操作・Picker内Reverse・保存は実機PASS済み。
- 専用ファサード：ファミマ・すき家・セブン・ミニストップ、Commons実RGB・照明非依存。ミニストップ黄色#F9DA49、黄白青白赤白帯。通常壁とロゴ背景を非重複分割、屋根は最上階着色と同期。部分ラブホテル最上階ピンク。
- 明示level優先、省略は同一way/別要素の明示1階建てのみ、競合補完なし、地下描画なし。1階のみガラス・自動ドア、連続階統合、遮蔽抑制。entrance-wall-selection.jsで共通道路評価・代表面選択（近接歩行者専用道路、主要道路優先を含む）。閾値はコード参照。
- 松戸カメラnearは高度連動、far=2200m。編集前/ドラフトのA/Bビルプレビュー、編集前固定・編集後タグ変更で再生成。固定Engine不変。

## 4. 保護対象
- 固定Engine参照 56bb2bc2743f5a4441fa28783becf4e6fa6fbc4e、固定Engineテスト、森、地図原本、OAuth/PKCE、地図JSONログ。
- 本番OSM実送信禁止（Step 6合意まで）、旧v1キー自動移行・一括削除・ストレージ全消去禁止。
- 巨大地面メッシュ分割/変更は対象外。公開時のゲームHTML自動再生成・上書き禁止。Devkitは任意、本体依存禁止。
- 書き込み許可・検証区分・テスト方針・mock先行・開発情報更新は [開発ルール](rules/development.md) に従う。完了済み経緯はGit履歴、現行仕様・未完了事項のみここへ残す。
