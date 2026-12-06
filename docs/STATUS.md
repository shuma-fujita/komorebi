# 🌳 Komorebi 3D｜現在地・次の開発

> 更新：2026-12-04。次のチャットへの引き継ぎ資料。正本は GitHub main、恒久ルールは [docs/rules/](rules/README.md)。過去の実装経緯はGit履歴を参照。

## 1. 今後の開発タスク

### 簡易地形対応（Simple Terrain）
- Step 1: Geofabrik B/C・Pages成功（2026-12-06）、合成テスト2件PASS。旧フィルタ比+80要素、+89,049 bytes（3.18%）、生成1335秒。関東全域の未組立relation3件（松戸影響未特定）。元形状・タグ・IDを保持、描画側でクリップ。
- Step 2: 地表の単色・固定優先順位描画を実装。wayとrelationの穴対応、描画時のみタイル境界クリップ、中心線は描画しない。Actions成功・ユーザー実機PASS。Step 3: 水面の和集合と陸地差分、垂直河岸、島・タイル境界対応を実装。既存道路・建物・物理維持。5m版はActions成功・ユーザー実機PASS。ユーザー希望で深さを3mから一律1mに再調整、1m版のActions・実機確認待ち。Step 4: 橋の床版・橋脚。Step 5: 最適化・共通化。各Stepで実機確認し、標高DEMは対象外。

ユーザーの最新の希望を優先し、以下を勝手にすべて着手しない。

### OSM本番登録
- 2026-12-06 OSMタグ編集後のログイン復帰失敗対策：OAuth直前の一時保存エラーを握りつぶす不具合を修正。自機位置・編集タグ行・OSM要素をsessionStorageへ先行保存し、対象ビル形状の追加保存失敗時にも基本復元を維持。保存自体が失敗した場合はOAuth遷移を中止して画面と未保存タグを保護。建物紐付けは編集開始時の対象ビルを優先。テストに編集後レビューからのOAuth遷移と保存エラー回帰を追加。Safari実機確認待ち。
- 2026-12-06 OAuth編集復帰を地図非依存へ：sessionStorageに選択ビルのOSM形状・高さ・対象ビルに所属する店舗タグと編集中OSM要素を容量上限付きで保存。OAuth state照合後、地図ダウンロードを待たず編集画面とA/Bビルプレビューを先行生成し、通常地図は裏で段階構築。同じラベル管理を継続利用し地図生成完了で編集中データを消さない。ロゴ画像/GPUメッシュ/無関係な店舗/2km地図は保存せず従来の取得・描画共通処理を使用。通常リロードは復元しない。Actions/Pages/Safari実機検証が必要。
- 2026-12-06 OAuth復帰時の編集画面再表示を改善：地図全件生成を待たず、編集中の建物と店舗ラベルが公開されたバッチごとに復元を再試行。編集画面が開く前に通常マップをA/B比較表示しない。編集中の店舗→建物紐付けはログイン直前のカメラ視線ではなく、編集開始時の確定した対象を使用。Safari実機確認待ち。
- 2026-12-06 本番/テストOSM OAuth 復帰時に、30分以内の同一stateのコールバックだけでsessionStorageから自機位置・飛行高度・向き・カメラとビル編集画面/未保存タグ行/表示データ/確認画面を一度きり復元。通常リロードは復元せず、利用後データ削除。OSM本番実送信・固定Engine・地図原本・localStorage仕様に変更なし。Actions/Pages/Safari実機検証が必要。
- Step 1〜5完了。Step 6（本番実送信・確定保存・Geofabrik反映検証）が残る。明示合意まで本番実送信は禁止。
- TESTのchangeset任意source、created_by=Komorebi Builderの送信確認は未完了。タグ削除UIは操作方法・安全対策の合意まで保留。

### 地図の自動更新・配信
- Geofabrik関東PBF → 松戸2km JSON → コミット・Pages公開（A→B→C）。Aは毎日10:17 JST指定。11/24に全工程とPages成功を確認したが起動遅延の根因は未特定。
- 配信中のindex・タイル本体・端末キャッシュの一致は必要時に確認する。
- 旧2km索引とJSON本体の整合性を再調査する（11/22時点で索引559枚、本体84枚）。データ保護・公開サイズを踏まえて補完または索引修正を提案する。

### 描画・店舗外観・UI
- 2026-12-06 KFC（Q524757）の個別Reverse設定を撤去しWikidataロゴ表示除外に追加。OSM店舗情報・建物とLogo Registry経路を維持。Actions/Pages/Safari実機確認待ち。
- 2026-12-06 吉野家（Q776272）をWikidataロゴ表示除外リストに追加。OSMの店舗情報・建物とLogo Registry経路を維持。Actions/Pages/Safari実機確認待ち。
- 2026-12-06 日高屋の専用PNG・識別・看板描画・登録を撤去。共通描画テストは磯丸水産とテスト専用の共通描画設定に差し替え、既存の検証条件を維持。P154/Logo Registry共通経路を維持しIgnore設定は変更しない。Actions/Pages/Safari実機確認待ち。
- 2026-12-06 カラオケまねきねこの専用PNG・識別・看板描画・登録を撤去。P154/Logo Registry共通経路を維持しIgnore設定は変更しない。Actions/Pages/Safari実機確認待ち。
- 2026-12-06 楽天モバイルの専用PNG・識別・看板描画・登録を撤去。P154/Logo Registry共通経路を維持。現行松戸OSMにbrand:wikidataがないため紐付けまでロゴ非表示。Actions/Pages/Safari実機確認待ち。
- 2026-12-06 みずほ銀行（Q2882956）をWikidataロゴ表示除外リストに追加。OSMの店舗情報・建物とLogo Registry経由の処理は維持。Actions/Pages/Safari実機確認待ち。
- 2026-12-06 みずほ銀行のQID別Reverse指定と旧null PNGキーを削除。P154共通処理・他社設定は維持。Actions/Pages/Safari実機確認待ち。
- 2026-12-06 自動ドア選択に近接する歩行者専用道路（道路端2m以内）、主要道路（primary/secondary/tertiary/trunk、道路端4.5m以内）の順で優先を追加。既存の遮蔽・壁幅・中央壁面選択・ロゴ配置は維持。店舗別分岐なし。7店舗の簡易比較は6件一致、星乃珈琲店は実機報告と壁面番号の不一致が残るが新旧同じ壁面を選択。Actions/Pages/Safari実機確認待ち。
- 2026-12-06 建物階数と店舗levelによる推定階数の高さを共通の1階4m・上限180mへ統一。明示height優先を維持し、編集プレビューと高さ不明時の店舗階境界も共通定数を使用。ユーザー実機PASS（4m統一）。Actions/Pagesの再確認待ち。
- 2026-12-06 建物・店舗同一wayのlevel省略時は建物全体を描画候補にし、別要素は明示1階建ての場合のみ補完。別施設がある場合の補完は抑制し、明示level・不正値の扱いは維持。OSM原本は変更しない。ユーザー実機PASS、Actions成功確認済み。
- 2026-12-06 ビル編集プレビューのP154・Logo Registry後読み込み対応：通常マップの候補判定・画像取得・壁/屋根の差し替え処理を対象ビル単独の描画ワールドから再利用。左右で取得済み画像を共有し、編集前は固定、編集後は全タグ変更で再生成。対象ビル以外のロゴはプレビューから要求せず、Registry遅延到着は対象店舗と一致した場合だけ再評価。固定Engine・地図原本・OSM送信・localStorage不変。Actions/Pages/Safari実機で検証する。
- 2026-12-06 最上階の店舗外壁が着色される場合に、元の屋根三角形を省略して同じ背景色の屋根面をファサードへ移管。PNG・P154・Registryの画像から採用した背景色も屋根に共通適用（ロード後更新）。最上階が無塗装なら既存屋根、部分ラブホテル最上階はピンク。A/B・ビル編集プレビュー共通、固定Engine/地図原本は変更なし。実機検証待ち。
- 2026-12-06 SVG直接Reverseで、主役色の背景とのコントラストが不足する黒・暗い無彩色だけ白へ補正。色付きアクセントと明るい背景で読みやすい黒は維持。個社対応なし。静的検証後もPages・Safari実機A/Bは未確認。
- 2026-12-05 P154ロゴ横つぶれ修正：Commons画像の比率を記録するmap-facade-texturesのmodule URLを看板形状・A/B描画で一本化。透明余白の可視領域を切り取る場合も図柄の縦横比を維持するUV配置へ変更。画像原本・固定Engine・OSM・看板配置ルールは不変。Actions・Pages・Safari実機（P154 A/B）は区別して確認する。
- 2026-12-05 ユーザー実機PASS：reversed:booleanに変更したLogo Registryの操作。
- ユーザー実機PASS：ロゴ紐付けJSON v2移行後の既存ロゴ表示は確認済み。
- 2026-12-05 ロゴ表示設定を `reversed: boolean` に統一：KomorebiのJSON v2、検証・GitHub保存・編集画面・Registry画像識別子・A/B看板判定・共通Reverse画像処理・P154のQID別Override、DevkitシミュレーターとPicker v2通知まで置換。既存「やきとりセンター」はhorizontal/symbolとも `reversed:false` に移行、背景色 `#E6BD35` 等は維持。旧 `reverse:"none"/"full"` は保存済みv2の読み込み時のみbooleanへ変換、廃止済みbottom値と新旧キー混在はエラー。新規通知・保存はboolのみ。DevkitはCI成功、Komorebi側の最新Actions・Pages反映・今回のSafari実機は別途確認。
- 2026-12-05 ビル編集iframe内Reverse修正：iframeは `sandbox="allow-scripts"` を維持しつつ、Devkitの設定付きPickerでロゴ画像を `crossOrigin="anonymous"` 指定してから読み込むよう変更。opaque origin下でCanvasがtaintされReverseが止まる経路を解消。Komorebi側のiframe URLと参照モジュールのバージョンも更新。Devkit Actions・Komorebi Actions（9c91c5a3）ともPASS。ユーザーがKomorebiビル編集iframe内のReverse動作をSafari実機PASS（2026-12-05）。その後、やきとりセンターのGitHub設定保存はユーザーSafari実機PASS（2026-12-05）。3D A/B看板表示は未確認。
- 2026-12-04 ロゴ表示の共通化：Devkitのmock/productシミュレーターはユーザーSafari実機PASS。Reverse色変換とロゴ層/背景分離アルゴリズムをKomorebi `maps/logo-color-reverse.js`へ一元化し、Devkitは同モジュールを参照。ビル編集はiframe `?view=picker&editor=1` を使用して、セキュアなpostMessage v2でhorizontal/symbol別Reverse・背景色を受け、Komorebiのlogo-mappings.json v2へPAT明示保存。従来Picker v1、iframe sandbox、元画像・Registryファイルは維持。Registry候補は設定範囲ごとに独立した画像識別子を使い、A/B看板で同じ設定を適用。P154優先ルール・旧P154看板描画・ブランド専用ファサードは変更なし。KomorebiのCI PASS後もPages実配信とSafari実機（ビル編集Picker・A/B）は未確認。SVGベクター直接Reverseによる高画質化は別工程。
- P154通常Reverseは `maps/logo-color-reverse.js` の単一共通実装を使用。Logo Registryのmock・product参照画面はReverse Bottom削除後もユーザーSafari実機PASS済み。2026-12-04：Reverse Bottomの共通関数・テスト・JSON v2の許可値・Devkit Logo Labの処理を全て撤去。JSON v2の旧 `reverse:"bottom"` は黙って別モードに変換せず明示的な設定エラーとする（公開設定に使用例なし）。旧v1の読み取り互換は維持。通常Reverseの画素ロジックは不変。Registry由来ロゴのreverse/背景色はビル編集PickerからJSON v2へ保存してA/B看板描画へ接続済み（Safari実機未確認）。P154優先の既存ロゴ描画方式や専用ファサードの自動色処理は現状維持。
- 2026-12-04：コメダ（Q11302679）のP154専用ノイズ除去 `cleanupKomedaLogo`・ファイル別補正辞書と背景色固定 `#422212` を削除。三井住友銀行（Q2660418）のReverse Bottom設定と描画時の適用を削除。両社は当面P154の通常画像・自動背景判定へ戻る。公式画像のRegistry登録やP154との優先順位変更は別工程で未実施。
- 2026-12-04 ロゴ紐付けをversion 2の `logos`（名前1か所＋match）/ `stores` に移行。GitHub保存もv2を出力。旧v1は読み取り時にv2へ変換し、既存の店別優先・brandなしのnameフォールバック・P154併存を維持。背景色とreverseは今回は未適用。衝突する旧brand/name別ドメインは黙って移行せずエラーとする。旧/新のmodule URL二重登録を修正しRegistryを単一参照化。テスト・ビルド・Pagesデプロイ成功（549b04d）。v2移行のSafari実機確認待ち。
- ユーザー報告：RIZAPの通常壁ちらつき、セブンの専用帯ちらつき解消をSafari実機でPASS。今回のv2移行については別途実機確認が必要。
- 固有ファサードのカラー帯を白背景への重ね描きから、共通の非重複壁面パネルへ変更。看板画像とも同じ平面で領域を分割。RIZAPの共通壁面除外は維持し、セブン等のSafari実機・A/Bは未検証。
- WikiとLogo Registryの候補登録を共通キューへ一本化。個別metadata到着時は公開済み建物へ直ちに登録し、未公開の建物は当該バッチ公開時に登録。地図全体の完了待ちを廃止し、既存候補の上書きも防止。A/B・Safari実機未確認。
- 2026-12-04 共通壁面除外へ統合：PNG・Wiki・Registryで `paintLogoBuilding` → `imageWallExclusions` を共通利用。非同期ロゴ成功時は対象ビルの通常壁シェルを共通規則で再生成し、重複壁を除去。各テナントのロゴUV/看板メッシュは個別保持。既存PNGは将来Registryへ移行して撤去する入力アダプター。Safari/A・B実機検証待ち。
- Logo Registryのmetadata.jsonをhorizontal/symbolキーの情報（ext、width、height、source）へ簡素化する移行に対応。旧配列形式と旧indexは引き続き読み込み可能。画像パス安全性・P154優先・非同期ロゴ描画は維持。公開・実機確認待ち。
- Logo RegistryのAVIF登録・公開・3D描画の形式許可を追加。既存のSVG/PNG/WebP/JPEG・P154優先と非同期描画を維持し、実機確認待ち。
- Devkit登録のJPG/JPEGロゴを共通P154優先の非同期描画で受け付ける拡張を実装。旧形式の扱いは維持し実機確認待ち。
- Devkit外部ロゴをP154優先の共通非同期描画へ接続。ユーザーからA/B実機PASS報告あり。ブランド共通をbrand未設定の同名name店舗にも適用する不足を修正、東口の実機再確認待ち。旧PNGは維持。
- Commonsロゴの汎用QID経路、専用ファサード、照明非依存の共通描画を維持しながら、必要に応じて未確認ブランド・A/B描画を確認する。旧ブランド定義の整理は最新コードを確認して進める。
- P154欠損時の白看板抑制は保留（以前の事前判定変更は起動回帰で撤回）。任意QIDの画像比率取得・タイムアウト耐性も必要に応じて確認する。
- 上空の道路・地面のチラつき：near追加調整後の上空、低空・ズーム時のヘリ欠け、FPSは実機未確認。道路高さの変更は原則避ける。
- 地図・編集：A/Bのタイルファイル名追従、タグ保存・開放直後の3D／タグ行／入居施設一覧、再読み込み後の保持、Geofabrik反映待ち、localStorage店舗名表示・検索を必要に応じて確認する。
- Chappy Devkitパネルはmock実機PASS、dev反映済み。devの実機確認は未記録。
- 全ブランド・全端末・A/B網羅、性能改善量は未確認。必要な範囲を個別に検証する。

### 隣接タイルのシームレス化
- 現在は選択した中央2kmタイル0_0を表示。連続移動は未実装。
- 先読み距離、同時保持数、読み込み・破棄条件、境界のOSM要素／ラベル重複排除を設計する。
- カメラ外の描画省略とタイルデータのアンロードは別問題。必要な計測を先行する。
- 近距離優先・段階生成・移動時の再優先化・POI早期公開・遠距離バッチ集約（Step 5-G）は実装済み。繰り返さない。

## 2. 現行仕様

| 領域 | 正本・概要 |
| --- | --- |
| ゲーム | [dev.html](../komorebi3d/dev.html)。森／松戸、ヘリ操作、A=WebGL、B=Three.js、A/B比較。固定Engine参照 |
| UI | [build-ui.mjs](../komorebi3d/build-ui.mjs) と共通パネル部品。4枠、6種類の選択式パネル（開発情報・ゲーム・テスト操作・実行ステータス・localStorage管理・Chappy Devkit）。mockは3Dなし、ストレージ読み取り専用 |
| 地図 | [map-loader.js](../komorebi3d/maps/map-loader.js)。旧2km／新Geofabrik 2kmの静的JSONをA/B独立取得。起動時Overpass自動取得なし。地図JSON読み込みログとコピー機能を維持 |
| 建物・施設 | map-builder.js、map-labels.js、map-occupants.js。入居施設一覧、タグ編集、編集前／ドラフトのA/Bビルプレビュー |
| OSM | TEST／PRODのOAuth・PKCE・API共通処理。環境別認証キーとClient ID。本番登録UI接続済み、実送信はStep 6まで禁止。TESTは任意タグ追加・変更、削除UIなし |
| タグ差分 | osm-pending-changes.js。komorebi3d:osm-tag-changes:v2:<type>/<id>、1要素1キー。osmVersion:nullは未送信、正整数は本番保存成功記録 |

### OSM編集・保存
- 2026-12-06：今後のlocalStorage保存記録は動作確認・本番確定とも `{type,id,osmVersion,changes,baseTags}` に統一（changesを先、tagsの保存・参照を撤去）。同一要素の本番連続編集は最初のbaseTagsと累積changesを保持。既存v2データは移行・削除せず、旧動作確認はchangesから反映、旧本番のbaseTags:nullも継続処理。店舗名はchanges→baseTagsのみ参照。Geofabrik自動開放、TEST/PROD分離、本番実送信禁止は従来どおり。Actions・Pages・Safari実機は実施状況を分けて確認する。
- 編集時versionで競合判定（HTTP 409）。確認差分のみ適用し未変更タグを保持。自動再送信なし、エラー通知と手動再送信。送信中は操作制御。
- 成功時のみ確定記録。新Geofabrikへ一度だけ重畳し、本番記録はversion以上、手動保存は変更タグ一致で自動開放。手動保存・開放ボタンは維持。
- TEST API内部はnull差分による削除対応済みだが、削除UIは未実装。

### 建物・入居施設
- 建物と店舗は別OSM要素。異なるIDは同名でも保持。同一店舗IDは最初の有効要素を採用し段階生成中に公開。建物紐付けは内包・最小建物優先、外周1m以内は曖昧でない場合のみ許容し警告。
- levelは0始まり。建物の有効な高さ・階数を優先し、欠損時は内包店舗から推定。明示階数・推定階数とも1階4m（推定上限180m）。末尾の余分なセミコロンのみ描画時に許容し元タグは変更しない。書式警告は既存黄色警告行を再利用。

### 店舗外観・ロゴ
- objects/buildings/ の共通処理を利用。OSM brand:wikidata のQIDからCommons P154ロゴを取得する汎用経路を優先し、移行済みブランドの旧PNG・名前識別・LOGO_BRANDS登録を復活させない。未移行ブランドの現状は最新コードで確認する。
- 除外QIDは表示・非同期ロゴ取得の対象外。必要な画像選択・reverse等の指定はQID単位で管理する。
- ファミマ・すき家・セブン・ミニストップはQID専用ファサード。看板色はCommons実RGBを活用。ミニストップの黄色は理想実機画像由来の #F9DA49、帯は黄・白・青・白・赤・白。単色帯は共通ファサード描画レイヤーで照明の影響を受けない（A/B共通方針）。
- 明示的な有効levelを優先。level省略時は同一wayまたは明示1階建ての別施設に限定し、競合時は補完しない。地下のみは描画なし。1階のみ／1階から連続する上階／上階のみで共通外観を分岐。1階だけガラス・自動ドア、連続階は統合。遮蔽面は抑制する。
- entrance-wall-selection.js の共通道路評価・代表面選択を利用。車道への直接近接→歩道越しの車道→道路向き→非遮蔽の順。上階は同方向の代表面重複と水平過密を抑制。詳細な閾値は最新コードを参照。
- 壁チラつき対策として対象区間の通常壁を生成せず、背景とロゴ矩形を重複なしで分割する。A/Bと編集プレビューで共通。ガラス下地・装飾・性能比較は必要時のみ再開。
- 上空チラつき対策は松戸のカメラnearを高度に応じ調整しヘリ欠けを制限、far=2200m。詳細は最新コードを参照。

## 3. 保護対象

- 固定Engine参照 56bb2bc2743f5a4441fa28783becf4e6fa6fbc4e、固定Engineテスト、森、地図原本、OAuth／PKCE、地図JSONログ。
- 本番OSM実送信はStep 6まで禁止。
- v2保存データへの旧v1キー自動移行・一括削除は禁止。ストレージ全消去禁止。
- 公開時にゲームHTMLを自動再生成・上書きしない。
- Chappy Devkitは任意の補助。本体の依存関係にしない。
- GitHub書き込み許可・検証区分・mock先行などは [開発ルール](rules/development.md) に従う。

### 自動テスト整理（2026-12-03）
- 対象17ファイルを精査。ブランド別の反復・共通描画の重複・地図フォーカスの同一条件を整理し、幾何・境界・地図生成・カメラの組み合わせテストは維持。
- OSM・保存関連4ファイルは安全性の契約（TEST／PROD分離、競合、再送信防止、v2保存、旧キー保護、読み取り専用）を優先して変更なし。
- 最終テスト変更コミット `82e51c8` までGitHub Actions成功を確認。Pages公開版・Safari実機PASSはこのテスト整理では未確認。

## 4. 今回以降の対応履歴

- 2026-12-01：STATUS.mdを整理。過去の対応経緯を削除し、未完了タスク・現行仕様・保護対象に集約。前チャットで共通ファサード描画レイヤー移管後のユーザー実機PASS報告あり。対象ブランド別・端末別・A/B網羅、Actions・Pagesは未確認。

- 2026-12-01：リファクタ Step 1。空のWIKIDATA_BRANDSとミニストップの未使用黄色・白色抽出を削除（32a292b）。青の抽出条件・固定色・外観は維持。関連テスト実行・Actions・Pages・実機未確認。次は専用ファサード二重登録、色抽出共通化、診断整理を検討。

今後の対応内容と確認結果はここへ簡潔に追記する。チャット引き継ぎ時などに完了済み履歴を整理し、必要な情報だけ現行仕様・未完了タスクへ反映する。恒久ルールは別管理とする。

- 2026-12-01：Step 1 実機PASS（全5項目）。Step 2 QID看板設定一元化・色抽出分離。実機確認待ち。

- 2026-12-01：Step 2 実機PASS（全6項目）。Step 3-A：ファミマ／セブン／ミニストップ6色をDevkit実測値に固定、4QIDのfacadeOptions命名統一、専用帯色抽出を撤去。Komorebi実機PASS。Devkitロゴのみ比較プレビューも実機PASS。Step 3-B：QID個別縦横比予備値と3店舗Commons事前取得を撤去。通常壁→非同期ロゴ成功後の差し替えを維持。Step 3-B実機未確認。未移行ブランドの旧PNGは維持。

- 2026-12-01：FamilyMartのブランドQID Q11247682 に専用ファサードを適用、企業QID Q1191685 は互換描画を維持。企業QID使用時は店舗一覧・タグ編集に修正先の比較表を警告表示。OSM自動送信なし。実機未確認。

- 2026-12-01：FamilyMart QID警告文言を「ブランドQID要確認」に統一。入居施設一覧は短い文言のみ、タグ修正画面は比較表を維持し警告をオレンジ系に変更。実機未確認。

- 2026-12-03：Devkitの汎用Logo Picker実機PASS（ユーザー報告）。Komorebiのビル編集にPicker iframe・ブランド共通／店舗個別のGitHub紐付けを追加。3D描画への反映は未実装、Pages・Safari実機検証待ち。外部通信障害時もOSM編集とゲームを継続する設計。

- 2026-12-03：汎用Logo Registryの公開JSON／画像を、P154優先の既存非同期ロゴ経路へ追加。P154不成功時のみDevkit候補を取得、建物単位の差し替えとA/B共通テクスチャ処理を再利用。ブランド/店舗単位の紐付け、横長・シンボルの階数選択、タイムアウト、キャッシュ、登録失敗時のゲーム継続を実装。Actions・Pages・実機検証待ち。旧PNGは未削除。

- 2026-12-03：西口／東口の鳥貴族でbrandタグ有無が異なる事象を確認し、描画用の紐付け解決を『店舗個別→brand→明示name→brandなしの場合にbrand設定の同名name一致』へ修正。地図JSON・既存の保存設定・Devkit画像は変更せず、P154優先と非同期処理を維持。実機再確認待ち。
