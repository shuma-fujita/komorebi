// Wikidataからのロゴ取得・看板描画を除外するブランドのQID一覧。
// OSMのPOI・タグ・建物および独自Registryのロゴ取得には影響しない。
const IGNORED_WIKIDATA_LOGO_IDS=new Set([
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
]);
export const isIgnoredWikidataLogo=id=>IGNORED_WIKIDATA_LOGO_IDS.has(id);
