// Wikidata entities whose Commons logo is unsuitable for Komorebi storefronts.
// Exclude only image-logo facades; preserve OSM POIs, tags and buildings.
const IGNORED_WIKIDATA_LOGO_IDS=new Set([
 'Q11243682', // Promise: P154 shows SMBC Consumer Finance instead of the storefront brand.
 'Q2882956', // Mizuho Bank: use no Wikidata image-logo facade.
 'Q776272', // Yoshinoya: exclude the Wikidata image-logo facade.
 'Q524757', // KFC: exclude the Wikidata image-logo facade.
 'Q1320541', // Toyoko Inn: use the external logo registry instead of P154.
]);
export const isIgnoredWikidataLogo=id=>IGNORED_WIKIDATA_LOGO_IDS.has(id);
