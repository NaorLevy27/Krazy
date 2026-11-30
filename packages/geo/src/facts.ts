/*
 * Verified geography for clues: a recognizable region for every country, the seas each
 * one has a coast on, which ones have no sea at all, the great mountains, rivers, deserts
 * and lakes they share, and the three enclaves. Curated by hand from standard references
 * (UN M49 regions, the usual lists of landlocked countries and of the countries along each
 * sea, range and river). A country is listed under a feature only when the feature really
 * runs through it or along its border; anything doubtful is simply left out, because a
 * clue built on a wrong fact is worse than no clue. Landlocked status is cross-checked
 * against the coastlines of the map itself (geo.test.ts).
 */

export type RegionKey =
  | 'nordic' | 'baltic' | 'british' | 'benelux' | 'iberia' | 'western' | 'central' | 'italy' | 'balkans' | 'eastern' | 'russia' | 'med-islands'
  | 'caucasus' | 'anatolia' | 'levant' | 'arabia' | 'middleeast' | 'central-asia' | 'south-asia' | 'east-asia' | 'indochina' | 'maritime' | 'oceania'
  | 'maghreb' | 'ne-africa' | 'west-africa' | 'central-africa' | 'horn' | 'east-africa' | 'se-africa' | 'southern-africa' | 'indian-islands'
  | 'north-america' | 'central-america' | 'caribbean' | 'north-sa' | 'andes' | 'southern-cone' | 'brazil';

/** Where a region is, ready to follow "נמצאת". */
export const REGION_IN: Record<RegionKey, string> = {
  nordic: 'בצפון אירופה, בין הארצות הנורדיות',
  baltic: 'בין שלוש המדינות הבלטיות',
  british: 'באיים הבריטיים',
  benelux: 'בארצות השפלה (בנלוקס)',
  iberia: 'בחצי האי האיברי',
  western: 'במערב אירופה',
  central: 'במרכז אירופה',
  italy: 'בחצי האי האפניני',
  balkans: 'בחצי האי הבלקני',
  eastern: 'במזרח אירופה',
  russia: 'במרחב שבין אירופה לאסיה',
  'med-islands': 'על אי בים התיכון',
  caucasus: 'באזור הקווקז',
  anatolia: 'על הגשר שבין אירופה לאסיה',
  levant: 'בלבנט, בפינה המזרחית של אגן הים התיכון',
  arabia: 'בחצי האי ערב',
  middleeast: 'בלב המזרח התיכון',
  'central-asia': 'במרכז אסיה',
  'south-asia': 'בדרום אסיה',
  'east-asia': 'במזרח אסיה',
  indochina: 'בחצי האי הודו־סין',
  maritime: 'בדרום־מזרח אסיה, בין האיים והמצרים',
  oceania: 'באוקיאניה',
  maghreb: 'במגרב, בצפון־מערב אפריקה',
  'ne-africa': 'בצפון־מזרח אפריקה',
  'west-africa': 'במערב אפריקה',
  'central-africa': 'במרכז אפריקה',
  horn: 'בקרן אפריקה',
  'east-africa': 'במזרח אפריקה',
  'se-africa': 'בדרום־מזרח אפריקה',
  'southern-africa': 'בקצה הדרומי של אפריקה',
  'indian-islands': 'על אי באוקיינוס ההודי',
  'north-america': 'בצפון אמריקה',
  'central-america': 'במרכז אמריקה',
  caribbean: 'בקריביים',
  'north-sa': 'בצפון דרום אמריקה',
  andes: 'לאורך האנדים, במערב דרום אמריקה',
  'southern-cone': 'בחרוט הדרומי של דרום אמריקה',
  brazil: 'במזרח דרום אמריקה',
};

const REGIONS: Record<RegionKey, string> = {
  nordic: '578 752 246 208 352',
  baltic: '233 428 440',
  british: '826 372',
  benelux: '056 528 442',
  iberia: '724 620 020',
  western: '250 492',
  central: '276 616 203 703 040 756 438 348 705',
  italy: '380 674 336',
  balkans: '008 070 100 191 300 499 807 688',
  eastern: '804 112 498 642',
  russia: '643',
  'med-islands': '470 196',
  caucasus: '268 051 031',
  anatolia: '792',
  levant: '376 422 760 400',
  arabia: '682 887 512 784 634 414 048',
  middleeast: '368 364',
  'central-asia': '398 860 795 417 762',
  'south-asia': '356 586 050 524 064 144 462 004',
  'east-asia': '156 496 408 410 392 158',
  indochina: '104 764 418 116 704',
  maritime: '458 702 096 360 608 626',
  oceania: '036 554 598 242 090 548 882 776 296 520 583 584 585',
  maghreb: '504 012 788 434',
  'ne-africa': '818 729',
  'west-africa': '204 854 132 384 270 288 324 624 430 466 478 562 566 686 694 768',
  'central-africa': '024 120 140 148 178 180 226 266 678',
  horn: '231 232 262 706',
  'east-africa': '404 800 834 646 108 728',
  'se-africa': '894 716 454 508',
  'southern-africa': '710 516 072 426 748',
  'indian-islands': '450 174 480 690',
  'north-america': '124 840 484 304',
  'central-america': '320 084 340 222 558 188 591',
  caribbean: '192 388 332 214 630 044 780 052 028 212 308 662 670 659',
  'north-sa': '862 328 740',
  andes: '170 218 604 068 152',
  'southern-cone': '032 858 600',
  brazil: '076',
};

const ids = (s: string) => s.split(' ');
const invert = <K extends string>(m: Record<K, string>) => {
  const out = new Map<string, K[]>();
  for (const k of Object.keys(m) as K[]) for (const id of ids(m[k])) out.set(id, [...(out.get(id) ?? []), k]);
  return out;
};

const REGION_OF = new Map([...invert(REGIONS)].map(([id, ks]) => [id, ks[0]!]));
export const regionKeyOf = (id: string): RegionKey | undefined => REGION_OF.get(id);
export const ALL_REGION_IDS = [...REGION_OF.keys()];

export type Sea = 'med' | 'adriatic' | 'black' | 'baltic' | 'north' | 'caspian' | 'red' | 'gulf' | 'caribbean' | 'pacific' | 'atlantic' | 'indian';

export const SEA_NAME: Record<Sea, string> = {
  med: 'הים התיכון',
  adriatic: 'הים האדריאטי',
  black: 'הים השחור',
  baltic: 'הים הבלטי',
  north: 'הים הצפוני',
  caspian: 'הים הכספי',
  red: 'הים האדום',
  gulf: 'המפרץ הפרסי',
  caribbean: 'הים הקריבי',
  pacific: 'האוקיינוס השקט',
  atlantic: 'האוקיינוס האטלנטי',
  indian: 'האוקיינוס ההודי',
};

const SEAS: Record<Sea, string> = {
  med: '724 250 492 380 470 705 191 070 499 008 300 792 196 760 422 376 818 434 788 012 504',
  adriatic: '380 705 191 070 499 008',
  black: '100 642 804 643 268 792',
  baltic: '752 246 233 428 440 616 276 208 643',
  north: '826 578 208 276 528 056 250',
  caspian: '643 398 795 364 031',
  red: '818 729 232 262 682 887 400 376',
  gulf: '364 368 414 682 048 634 784 512',
  caribbean: '484 084 320 340 558 188 591 170 862 192 388 332 214 630 780 028 212 308 662 670 659',
  pacific: '124 840 484 320 222 340 558 188 591 170 218 604 152 392 608 554 036 643 598 096',
  atlantic: '124 840 076 858 032 328 740 504 478 686 270 624 324 694 430 384 288 768 204 566 120 226 266 178 180 024 516 710 620 724 250 372 826 352 044 052 578',
  indian: '710 508 834 404 706 450 356 586 050 144 104 764 458 360 036 512 887 364 462 480 690 174 626',
};

export const SEAS_OF = invert(SEAS) as Map<string, Sea[]>;

/** No coast on any sea or ocean (the Caspian is a closed sea; see CASPIAN_ONLY). */
export const LANDLOCKED = new Set(ids('004 020 051 040 031 112 064 068 072 854 108 140 148 203 748 231 348 398 417 418 426 438 442 454 466 498 496 524 562 807 600 646 674 688 703 728 756 762 795 800 860 336 894 716'));
/** Landlocked, yet with a shore on the Caspian: never called "no sea at all". */
export const CASPIAN_ONLY = new Set(ids('031 398 795'));

export type Feature =
  | 'alps' | 'pyrenees' | 'carpathians' | 'caucasus' | 'himalaya' | 'andes' | 'atlas'
  | 'danube' | 'rhine' | 'nile' | 'amazon' | 'mekong' | 'congo' | 'zambezi' | 'niger'
  | 'sahara' | 'gobi' | 'kalahari' | 'victoria' | 'titicaca' | 'dead-sea';

/** The feature by name, and how a sentence about it goes. */
export const FEATURE_NAME: Record<Feature, { readonly name: string; readonly kind: 'range' | 'river' | 'desert' | 'lake'; readonly plural?: boolean; readonly fem?: boolean }> = {
  alps: { name: 'רכסי האלפים', kind: 'range', plural: true },
  pyrenees: { name: 'הרי הפירנאים', kind: 'range', plural: true },
  carpathians: { name: 'הרי הקרפטים', kind: 'range', plural: true },
  caucasus: { name: 'רכס הקווקז', kind: 'range' },
  himalaya: { name: 'רכס ההימלאיה', kind: 'range' },
  andes: { name: 'רכס האנדים', kind: 'range' },
  atlas: { name: 'הרי האטלס', kind: 'range', plural: true },
  danube: { name: 'הדנובה', kind: 'river', fem: true },
  rhine: { name: 'הריין', kind: 'river' },
  nile: { name: 'הנילוס, או אחד מיובליו הגדולים,', kind: 'river' },
  amazon: { name: 'נהר האמזונס', kind: 'river' },
  mekong: { name: 'נהר המקונג', kind: 'river' },
  congo: { name: 'נהר קונגו', kind: 'river' },
  zambezi: { name: 'נהר הזמבזי', kind: 'river' },
  niger: { name: 'נהר ניז׳ר', kind: 'river' },
  sahara: { name: 'מדבר סהרה', kind: 'desert' },
  gobi: { name: 'מדבר גובי', kind: 'desert' },
  kalahari: { name: 'מדבר קלהרי', kind: 'desert' },
  victoria: { name: 'אגם ויקטוריה', kind: 'lake' },
  titicaca: { name: 'אגם טיטיקקה', kind: 'lake' },
  'dead-sea': { name: 'ים המלח', kind: 'lake' },
};

const FEATURES: Record<Feature, string> = {
  alps: '756 040 438 380 250 276 705',
  pyrenees: '724 250 020',
  carpathians: '642 804 703 616 203',
  caucasus: '268 051 031 643',
  himalaya: '524 064 356 156 586',
  andes: '032 152 068 604 218 170 862',
  atlas: '504 012 788',
  danube: '276 040 703 348 191 688 642 100 498 804',
  rhine: '756 438 040 276 250 528',
  nile: '818 729 728 800 231',
  amazon: '076 604 170',
  mekong: '156 104 418 764 116 704',
  congo: '180 178',
  zambezi: '894 024 516 072 716 508',
  niger: '324 466 562 566 204',
  sahara: '012 434 818 478 466 562 148 729 788 504',
  gobi: '496 156',
  kalahari: '072 516 710',
  victoria: '800 404 834',
  titicaca: '604 068',
  'dead-sea': '376 400',
};

export const FEATURES_OF = invert(FEATURES) as Map<string, Feature[]>;

/** Islands shared by two or more countries. */
export const SHARED_ISLANDS: Readonly<Record<string, { readonly name: string; readonly ids: readonly string[] }>> = {
  timor: { name: 'טימור', ids: ['626', '360'] },
  'new-guinea': { name: 'גינאה החדשה', ids: ['598', '360'] },
  borneo: { name: 'בורנאו', ids: ['458', '096', '360'] },
  hispaniola: { name: 'היספניולה', ids: ['332', '214'] },
  ireland: { name: 'אירלנד', ids: ['372', '826'] },
};

/** Enclaves: the country entirely surrounded by another. */
export const ENCLAVED_BY: Readonly<Record<string, string>> = { '426': '710', '674': '380', '336': '380' };

/** Names that begin with the definite article: "לוותיקן", not "להוותיקן". */
const DEFINITE = /^ה(איים|וותיקן|פיליפינים|רפובליקה)/;

/** A preposition joined to a Hebrew country name, the article folded in where it belongs. */
export function withPrep(prep: 'ב' | 'ל' | 'מ', name: string): string {
  if (prep !== 'מ' && DEFINITE.test(name)) return prep + name.slice(1);
  return prep + name;
}
