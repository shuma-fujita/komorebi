// Wikidata entities whose Commons logo is unsuitable for Komorebi storefronts.
// Exclude only image-logo facades; preserve OSM POIs, tags and buildings.
const IGNORED_WIKIDATA_LOGO_IDS=new Set([
 'Q11243682', // Promise: P154 shows SMBC Consumer Finance instead of the storefront brand.
 'Q2882956', // Mizuho Bank: use no Wikidata image-logo facade.
 'Q776272', // Yoshinoya: exclude the Wikidata image-logo facade.
 'Q524757', // KFC: exclude the Wikidata image-logo facade.
 'Q1320541', // Toyoko Inn: use the external logo registry instead of P154.
 'Q11675129', // Torikizoku: use Registry instead of Wikidata.
 'Q11326050', // Hidakaya: use Registry instead of Wikidata.
 'Q3541983', // Tully's Coffee: use Registry instead of Wikidata.
 'Q88326334', // Karaoke Manekineko: use Registry instead of Wikidata.
 'Q1071712', // Chiba Bank: use Registry instead of Wikidata.
]);
export const isIgnoredWikidataLogo=id=>IGNORED_WIKIDATA_LOGO_IDS.has(id);
