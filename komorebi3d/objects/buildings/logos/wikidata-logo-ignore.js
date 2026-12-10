// Wikidataからのロゴ取得・看板描画を除外するブランドのQID一覧。
// OSMのPOI・タグ・建物および独自Registryのロゴ取得には影響しない。
const IGNORED_WIKIDATA_LOGO_IDS=new Set([
 // 意図的な除外（Wikidataロゴを使用しないブランド）
 'Q11243682', // プロミス
 'Q2882956', // みずほ銀行
 'Q776272', // 吉野家
 'Q524757', // ケンタッキー
 'Q1320541', // 東横INN
 'Q11675129', // 鳥貴族
 'Q11326050', // 日高屋
 'Q3541983', // タリーズコーヒー
 'Q88326334', // カラオケまねきねこ
 'Q1071712', // 千葉銀行

 // Wikidata P154 missing（ロゴ未登録による除外）
 'Q87824893', // 宝くじ / Wikidata P154 missing
 'Q11289620', // エイブル / Wikidata P154 missing
 'Q11308974', // ジンズ / Wikidata P154 missing
 'Q11374503', // 京樽 / Wikidata P154 missing
 'Q93277389', // さぼてん / Wikidata P154 missing
 'Q11294821', // カメラのキタムラ / Wikidata P154 missing
 'Q11649983', // 銀座コージーコーナー / Wikidata P154 missing
 'Q11297236', // カルディコーヒーファーム / Wikidata P154 missing
 'Q11265517', // くまざわ書店 / Wikidata P154 missing
 'Q1939269', // Mister Minit / Wikidata P154 missing
 'Q886564', // サイゼリヤ / Wikidata P154 missing
 'Q11301948', // ココカラファイン / Wikidata P154 missing
 'Q11417251', // 和幸 / Wikidata P154 missing
]);
export const isIgnoredWikidataLogo=id=>IGNORED_WIKIDATA_LOGO_IDS.has(id);
