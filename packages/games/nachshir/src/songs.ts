/*
 * The songs. One line each:
 *   "tier|decade|title|artist|kind|style|title in emoji|a second angle in emoji"
 *
 * Only songs whose title, performer and decade are certain. Where the exact decade isn't,
 * it is "-" and the clue gives the style alone. Nothing here quotes a lyric: the emoji
 * spell the title, and the second line is about the song (its subject, its video, the film
 * it belongs to, its performer), never a line from it.
 *
 * Hebrew clues read right to left, so their arrows point left (⬅️); English ones point right.
 *
 * Tier 1 is a song nearly everyone knows, 2 is well known, 3 is for music lovers.
 * Append only: a song's id is its place in its list, and saved games point at ids.
 */

export type Lang = 'he' | 'en';
export type Tier = 1 | 2 | 3;
/** m: a singer (male), f: a singer (female), band, duo, pair: two artists credited together. */
export type Kind = 'm' | 'f' | 'band' | 'duo' | 'pair';

export interface Song {
  readonly id: string;
  readonly lang: Lang;
  readonly tier: Tier;
  /** 1960 for the sixties; null when not certain. */
  readonly decade: number | null;
  readonly title: string;
  readonly artist: string;
  readonly kind: Kind;
  readonly style: string;
  readonly emoji: string;
  readonly theme: string;
}

const HE = `
1|1960|ירושלים של זהב|שולי נתן|f|זמר עברי|🏙️🥇|🕍🌅🎶
1|1960|שיר לשלום|להקת הנח״ל|band|זמר עברי|🎶🕊️|🪖🎤🌍
1|1970|הללויה|גלי עטרי וחלב ודבש|band|אירוויזיון|🙌🙏✨|🏆🇮🇱🎤
1|1970|אבניבי|יזהר כהן והאלפאבטא|band|אירוויזיון|🔤🗣️❤️|🏆🕺
2|1970|אי שם|אילנית|f|אירוויזיון|📍❓🌍|🎤🇮🇱🗺️
2|1970|נתתי לה חיי|כוורת|band|רוק|🎁⬅️👩‍🦰❤️|🐝🏠
2|1940|כלניות|שושנה דמארי|f|זמר עברי|🌺🌺🌺|🏞️🇮🇱🎶
2|1980|חד גדיא|חוה אלברשטיין|f|פולק|1️⃣🐐|🐈🐕🪵🔥💧🐂
1|1970|אני ואתה|אריק איינשטיין|m|זמר עברי|🙋‍♂️➕🫵|🌍🔄
1|1980|עוף גוזל|אריק איינשטיין|m|זמר עברי|🕊️⬆️🐣|👨‍👦🪹
2|-|יושב על הגדר|אריק איינשטיין|m|זמר עברי|🧍‍♂️🪑🚧|🤷‍♂️⚖️
2|1970|סע לאט|אריק איינשטיין|m|זמר עברי|🚗🐢|🛣️🌙
2|1970|המגפיים של ברוך|כוורת|band|רוק|👢👢👨|🌧️🚶‍♂️
2|1970|גבר הולך לאיבוד|שלמה ארצי|m|זמר עברי|👨🚶‍♂️🗺️❓|🌫️💔
1|1980|הורה|אבי טולדנו|m|אירוויזיון|💃🕺⭕|🇮🇱🎤🥈
2|1980|חי|עופרה חזה|f|אירוויזיון|🫀🌱|🇮🇱👥🎤
2|1980|אם ננעלו|עופרה חזה|f|פופ|🔒🚪|🏜️🎶🌍
1|1980|הפרח בגני|זוהר ארגוב|m|מזרחית|🌸🏡🌿|👑🎤
2|1980|אין לי ארץ אחרת|גלי עטרי|f|זמר עברי|🚫🌍➕|🇮🇱❤️
2|1980|על כל אלה|נעמי שמר|f|זמר עברי|🍯🐝🌹|🙏🛡️
2|1980|עיניים שלי|יהודה פוליקר|m|רוק|👀👤|🪕🇬🇷
1|1980|רכבת לילה לקהיר|משינה|band|רוק|🚂🌙⬅️🇪🇬|🏜️🐫
3|1970|סוף עונת התפוזים|תמוז|band|רוק|🔚🍊🍊|🍂☀️
2|1980|מחכים למשיח|שלום חנוך|m|רוק|⏳🙏👑|🏦📉
3|1970|אדם בתוך עצמו|שלום חנוך|m|רוק|👤⬅️🫀|🏠🔒
3|-|אהבת חיי|חיים משה|m|מזרחית|❤️♾️👩|💍🎤
2|1980|שביל הבריחה|ריטה|f|פופ|🛤️🏃‍♀️|🚪🌙
1|1990|תפוחים ותמרים|רמי קליינשטיין|m|פופ|🍎🌴|🎹❤️
1|1990|דיווה|דנה אינטרנשיונל|f|אירוויזיון|👸✨🎤|🏆🦚
2|1980|טיפת מזל|זהבה בן|f|מזרחית|💧🍀|🎤🌙
3|1990|כאן|דואו דאץ|duo|אירוויזיון|📍👇|👫🎤
2|1990|זה רק ספורט|דפנה דקל|f|אירוויזיון|⚽🏀🤷‍♀️|🏅😄
3|1990|אמן|ליאורה|f|אירוויזיון|🙏✅|🕊️🎤
2|1990|כמו סינדרלה|שרית חדד|f|מזרחית|👠🎃👸|🕛✨
2|2000|ממעמקים|הפרויקט של עידן רייכל|band|פופ|⬇️🌊🙏|🎹🌍
2|2000|בואי|הפרויקט של עידן רייכל|band|פופ|🫴👩|🥁🌍
2|2000|השקט שנשאר|שירי מימון|f|אירוויזיון|🤫🕊️|💔🎤
3|2000|האש בעינייך|בועז מעודה|m|אירוויזיון|🔥👀|🎤🇮🇱
1|2000|שירת הסטיקר|הדג נחש|band|היפ־הופ|🎶🏷️🚗|🐍🐟
3|2000|התקווה|סאבלימינל והצל|duo|היפ־הופ|🌅🤞|🎤🇮🇱
3|1980|הלילה|הכל עובר חביבי|band|אירוויזיון|🌙🌃|🎤🇮🇱
3|1980|שיר הבטלנים|דתנר וקושניר|duo|אירוויזיון|🎶🛋️😴|🤵🤵
2|2010|מילים|הראל סקעת|m|אירוויזיון|💬🔤|💔🎤
1|2010|תל אביב|עומר אדם|m|פופ|🏙️🌊🌴|🕺🎉
1|2010|טמבל|סטטיק ובן אל|duo|פופ|🤪🙈|👬🎤
1|2010|טודו בום|סטטיק ובן אל|duo|פופ|👍🇧🇷|💃🌴
1|-|החיים שלנו תותים|חנן בן ארי|m|פופ|🌱🍓🍓|🎸🌄
1|2010|טוי|נטע|f|אירוויזיון|🧸🐔|🏆🎛️
3|2000|שמח|פינג פונג|band|אירוויזיון|😄🎉|🏓🏓
3|1980|עולה עולה|יזהר כהן|m|אירוויזיון|⬆️⬆️|🎤🇮🇱
1|1970|רוצי שמוליק|אריאל זילבר|m|זמר עברי|🏃‍♂️💨|🏆🎶
2|1970|סליחות|יהודית רביץ|f|זמר עברי|🙏🕯️|🌙🍂
2|1970|נאסף תשרי|צביקה פיק|m|פופ|🍂📅|🍁🌬️
2|1970|גוליית|כוורת|band|רוק|🧔‍♂️⬆️💪|🪨🎯
3|-|פתאום עכשיו, פתאום היום|שלמה ארצי|m|זמר עברי|⚡⏰📅|🎤🏆
1|-|גלגל ענק|חלב ודבש|band|פופ|🎡|🌍🔄
2|1980|לראות אותה היום|תיסלם|band|רוק|👀👩📅|🎸🎶
1|1980|יום שישי|בנזין|band|רוק|🕯️🍷📅|⛽🎸
2|1980|תרקוד|שלמה ארצי|m|פופ|💃🕺|🎤🌙
2|1980|אנחנו נשארים בארץ|כמו צועני|band|רוק|👥🏠🇮🇱|✈️🚫
2|1980|באה מאהבה|יהודית רביץ|f|זמר עברי|🚶‍♀️⬅️❤️|🎸🌸
3|1980|מצטער|אדם|m|פופ|😔🙏|🎤💔
2|1980|ריקוד המכונה|משינה|band|רוק|💃⚙️🤖|🕺🎸
3|-|ציירי לך שפם|נוער שוליים|band|רוק|🖌️🥸|🎸😜
2|1990|הקיץ האחרון|שפיות זמנית|band|רוק|☀️🔚|🏖️🎸
2|1990|אהבה קצרה|מאיר בנאי|m|רוק|❤️⏱️|🎸🌧️
2|1990|ג׳סיקה|אתניקס|band|פופ|👱‍♀️💋|🎤🎉
2|1990|האם להיות בך מאוהב|אביב גפן|m|רוק|❓😍🫵|🎸🌙
2|1990|שניים|שלמה ארצי וריטה|pair|פופ|2️⃣👫|🎤🎤
1|1990|כל מה שתרצי|רמי קליינשטיין|m|פופ|💯🙋‍♀️✨|🎹💍
1|1990|דמעות|אייל גולן|m|מזרחית|😢💧|🎤💔
2|1990|זה כל הקסם|נמרוד לב ואורלי פרל|pair|פופ|✨🪄|👫🎤
1|-|לכל אחד יש|שלומי שבת וליאור נרקיס|pair|מזרחית|👥🎁|🎤🎤
1|2000|יאללה לך הביתה מוטי|שרית חדד|f|מזרחית|👉🏠👨|💃🎤
3|2000|דרכנו|הני פירסטנברג ושרית וינו־אלעד|pair|זמר עברי|🛣️👣|👭🎤
2|2000|אם תלך|הפרויקט של עידן רייכל|band|פופ|🚶‍♂️❓|🎹🌍
2|2000|יום ועוד יומיים|שי גבסו|m|מזרחית|📅➕📅📅|🎤⏳
2|2000|ואת|הראל סקעת|m|פופ|➕🫵👩|🎤💫
1|2000|עכשיו אתה חוזר בחזרה|מירי מסיקה|f|פופ|⏰🔙🧑|💔🎤
2|2000|הוזה אותך מולי|אייל גולן|m|מזרחית|💭👩👀|🎤🌙
2|2000|זה אני|אייל גולן|m|מזרחית|👉🙋‍♂️|🎤✨
2|-|תגידו לה|דודו אהרון|m|מזרחית|🗣️⬅️👩|🎤💌
2|2010|כאב של לוחמים|עידן עמדי|m|רוק|💔🪖|🎸🎖️
1|2010|זיקוקים|משה פרץ|m|פופ|🎆🎇|🎉🎤
2|2010|נגמר|עידן עמדי|m|רוק|🔚|🎸💔
3|2010|תרגיל בהתעוררות|שלומי שבן וחוה אלברשטיין|pair|זמר עברי|🏋️⏰|🎹🎤
1|2010|סלסולים|סטטיק ובן אל|duo|פופ|🎶🌀|👬🎤
2|2010|תבואי היום|אייל גולן|m|מזרחית|🫴👩📅|🎤❤️
1|2020|שלמים|עידן חביב|m|פופ|🧩✅|🕯️🍷
1|2020|אם תרצי|חנן בן ארי|m|פופ|🙋‍♀️🤔✨|🎻🎶
1|-|קוקוריקו|עומר אדם ועדן בן זקן|pair|פופ|🐓📢|🎤🎤
2|-|טמפרטורה|עומר אדם|m|פופ|🌡️🔥|🕺🎤
2|-|רחוק מכולם|עומר אדם|m|פופ|🏝️🧍‍♂️|💔🎤
2|-|הזוג הזה|מרגי|m|פופ|👫|💍🎤
2|-|כפיות|עדן חסון|m|פופ|🥄🥄|🛏️💞
2|-|באסה סבבה|נטע|f|פופ|😞👌|🎛️🎤
2|-|פאוץ׳|נועה קירל|f|פופ|👝|🇹🇷💃
2|-|תרקדו|עדן בן זקן|f|מזרחית|💃🕺👯|🎤🎶
3|-|מפחד עלייך|מירי מסיקה|f|פופ|😨🫵|🎤💗
3|-|שקופים|קרן פלס|f|פופ|👻🪟|🎹🎤
2|-|הפוך מהיקום|אייל גולן|m|מזרחית|🔄🌌|🎤💫
1|2020|מי זאת|אנה זק|f|פופ|❓👩|📞🔢
1|2020|יוניקורן|נועה קירל|f|אירוויזיון|🦄|🎤🌍
2|2020|סתלבט בקיבוץ|פול טראנק וג׳ימבו ג׳יי|pair|פופ|😎🌾🏡|🛋️🌳
`;

const EN = `
1|1970|Hotel California|Eagles|band|רוק|🏨🌴☀️|🍷🕯️🔑
1|1970|Bohemian Rhapsody|Queen|band|רוק|🧑‍🎨🎼|🎹🤘🎭
1|1970|Imagine|John Lennon|m|פופ|💭🌈|🕊️🌍🎹
1|1970|Let It Be|The Beatles|band|רוק|🙆‍♂️🕊️|🎹🙏
1|1960|Yellow Submarine|The Beatles|band|רוק|💛🤿🚢|🐙🎺
2|1960|Here Comes the Sun|The Beatles|band|רוק|☀️👋|❄️➡️🌼
2|1960|Hey Jude|The Beatles|band|רוק|👋🧑|🎹👦🎶
1|1970|Dancing Queen|ABBA|band|דיסקו|💃👑|🪩🇸🇪
1|1970|Mamma Mia|ABBA|band|פופ|👩‍👧🇮🇹😱|🎭🏝️
2|1970|Waterloo|ABBA|band|פופ|💧🚽|⚔️🏆
1|1970|Stayin' Alive|Bee Gees|band|דיסקו|🫀✅🕺|🚶‍♂️🪩
1|1970|I Will Survive|Gloria Gaynor|f|דיסקו|💪🙋‍♀️🌱|💔🚪🪩
2|1970|Stairway to Heaven|Led Zeppelin|band|רוק|🪜☁️😇|🎸🔥
2|1970|Smoke on the Water|Deep Purple|band|רוק|💨🌊|🔥🎸
2|1970|Rocket Man|Elton John|m|פופ|🚀👨|🌌🎹
3|1970|Wish You Were Here|Pink Floyd|band|רוק|🙏🫵📍|🤝🔥
3|1970|Heart of Glass|Blondie|band|דיסקו|❤️🪟|👱‍♀️🪩
1|1970|Don't Stop Me Now|Queen|band|רוק|🚫✋⏰|🚀⚡🎹
1|1970|We Will Rock You|Queen|band|רוק|👥🪨🫵|👏🦶
3|1960|Good Vibrations|The Beach Boys|band|פופ|👍📳|🏄‍♂️🌊
3|1960|Blowin' in the Wind|Bob Dylan|m|פולק|🌬️💨|🎸❓
1|1960|What a Wonderful World|Louis Armstrong|m|ג׳אז|🤩🌍|🎺🌈🌳
2|1950|Jailhouse Rock|Elvis Presley|m|רוקנרול|⛓️🏠🎸|🕺💃
2|1960|Respect|Aretha Franklin|f|סול|🙇🤝|👑🎙️
1|1970|YMCA|Village People|band|דיסקו|🙆‍♂️🔤|👷🤠👮
2|1960|Sweet Caroline|Neil Diamond|m|פופ|🍬👩|⚾🎶
3|1970|Bridge over Troubled Water|Simon & Garfunkel|duo|פולק|🌉🌊😟|🎹👬
2|1960|The Sound of Silence|Simon & Garfunkel|duo|פולק|🔊🤫|🌑🎸
2|1970|Piano Man|Billy Joel|m|רוק|🎹👨|🍸🎶
3|1970|Born to Run|Bruce Springsteen|m|רוק|👶🏃|🛣️🏍️
1|1980|Billie Jean|Michael Jackson|m|פופ|👩👖|🕺🌟
1|1980|Thriller|Michael Jackson|m|פופ|😱🧟|🌕🕺
1|1980|Beat It|Michael Jackson|m|פופ|🥁👉|🎸🕺
2|1980|Like a Prayer|Madonna|f|פופ|🟰🙏|⛪🎤
2|1980|Material Girl|Madonna|f|פופ|💎👧|💰💄
1|1980|Girls Just Want to Have Fun|Cyndi Lauper|f|פופ|👧👧🥳|🌈💃
1|1980|Take On Me|a-ha|band|סינת׳־פופ|🫴🙋|✏️📓
1|1980|Sweet Child o' Mine|Guns N' Roses|band|רוק|🍬👶👈|🎸🌹
1|1980|Livin' on a Prayer|Bon Jovi|band|רוק|🏠🙏|👫💪
2|1980|Every Breath You Take|The Police|band|רוק|💨🫁👀|👮🎸
1|1980|Don't Stop Believin'|Journey|band|רוק|🚫✋🙏|🚆🌃
1|1980|Eye of the Tiger|Survivor|band|רוק|👁️🐯|🥊🏃
2|1980|Purple Rain|Prince|m|רוק|🟣🌧️|🤴🎸
2|1980|Africa|Toto|band|רוק|🌍🦁|🌧️🥁
2|1980|Wake Me Up Before You Go-Go|Wham!|duo|פופ|⏰🙋➡️🏃|👬🕺
2|1980|Careless Whisper|George Michael|m|פופ|🤷🗣️🤫|🎷💔
2|1980|Total Eclipse of the Heart|Bonnie Tyler|f|רוק|🌑☀️❤️|🌗💔
3|1980|Walk Like an Egyptian|The Bangles|band|פופ|🚶🇪🇬|🙋‍♀️🙋‍♀️
2|1980|Another One Bites the Dust|Queen|band|רוק|☝️🦷🌫️|🎸🥁
1|1980|Never Gonna Give You Up|Rick Astley|m|פופ|🚫🎁🫵|🕺🔗
2|1980|Uptown Girl|Billy Joel|m|פופ|🏙️⬆️👧|🔧💃
3|1980|Footloose|Kenny Loggins|m|פופ|🦶🆓|🕺🌾🎬
2|1980|Ghostbusters|Ray Parker Jr.|m|פופ|👻🚫|📞🎬
1|1990|Smells Like Teen Spirit|Nirvana|band|גראנג׳|👃🧒👻|🎸📣
1|1990|Wonderwall|Oasis|band|רוק|🤩🧱|🇬🇧🎸
1|1990|I Will Always Love You|Whitney Houston|f|פופ|🙋‍♀️♾️❤️🫵|🕴️🎬
1|1990|My Heart Will Go On|Celine Dion|f|פופ|❤️➡️⏩|🚢🧊
1|1990|Wannabe|Spice Girls|band|פופ|🤩❓|🌶️👧👧👧👧👧
1|1990|...Baby One More Time|Britney Spears|f|פופ|👶☝️🔁|🏫🎒
1|1990|Macarena|Los del Río|duo|לטיני|💃🙆‍♀️|🇪🇸🕺
1|1990|Barbie Girl|Aqua|band|פופ|💖👧🎀|🧸🏠
3|1990|Torn|Natalie Imbruglia|f|פופ|🧾💔|🎸😢
2|1990|Zombie|The Cranberries|band|רוק|🧟|🇮🇪🕊️
2|1990|Losing My Religion|R.E.M.|band|רוק|➖⛪|🪕🎤
2|1990|Gangsta's Paradise|Coolio|m|היפ־הופ|🕶️🏝️|🎬🏫
3|1990|No Scrubs|TLC|band|R&B|🚫🧽|👩👩👩
2|1990|Livin' la Vida Loca|Ricky Martin|m|לטיני|🤪🎉|🇵🇷🕺
3|1990|Truly Madly Deeply|Savage Garden|duo|פופ|💯😡⬇️|🇦🇺💕
3|1990|Bitter Sweet Symphony|The Verve|band|רוק|🍋🍬🎻|🚶‍♂️💥
2|1990|Believe|Cher|f|פופ|🙏✨|🤖🎤
1|2000|Crazy in Love|Beyoncé|f|R&B|🤪❤️|🎺👑
2|2000|Hey Ya!|OutKast|duo|היפ־הופ|👋🙌|🕺🎸
1|2000|Toxic|Britney Spears|f|פופ|☠️🧪|✈️💃
1|2000|Umbrella|Rihanna|f|פופ|☂️|🌧️🫂
1|2000|Poker Face|Lady Gaga|f|פופ|🃏😐|🎰💃
1|2000|Bad Romance|Lady Gaga|f|פופ|👎💘|🦹‍♀️🎤
1|2000|Viva la Vida|Coldplay|band|רוק|🥳🌍|👑🍉
2|2000|Yellow|Coldplay|band|רוק|🟡|⭐🌊🏖️
2|2000|Mr. Brightside|The Killers|band|רוק|👨🔆|😒💔
2|2000|Seven Nation Army|The White Stripes|duo|רוק|7️⃣🌍🪖|🏟️👏
1|2000|Hips Don't Lie|Shakira|f|לטיני|💃🚫🤥|🇨🇴🎺
1|2000|I Gotta Feeling|The Black Eyed Peas|band|פופ|🙋💭🎉|🌃🎆
2|2000|Rehab|Amy Winehouse|f|סול|🏥🙅‍♀️|🐝🇬🇧
1|2000|Single Ladies|Beyoncé|f|R&B|1️⃣👩👩|💍🖐️
1|2010|Rolling in the Deep|Adele|f|סול|🌀🌊⬇️|💔🔥
1|2010|Someone Like You|Adele|f|פופ|👤🟰🫵|🎹😢
1|2010|Hello|Adele|f|פופ|👋|📞📞
1|2010|Happy|Pharrell Williams|m|פופ|😁|👏🎩
1|2010|Uptown Funk|Mark Ronson ft. Bruno Mars|pair|פאנק|🏙️⬆️🕺|🔥🎺
1|2010|Shape of You|Ed Sheeran|m|פופ|🔷🫵|🎸🧡
1|2010|Despacito|Luis Fonsi|m|לטיני|🐢🐢|🇵🇷💃
1|2010|Let It Go|Idina Menzel|f|מחזמר|🫴➡️💨|❄️👑🏰
2|2010|Firework|Katy Perry|f|פופ|🎆|🌃✨
1|2010|Shake It Off|Taylor Swift|f|פופ|🫨🤷‍♀️|💃🎤
1|2010|Blinding Lights|The Weeknd|m|סינת׳־פופ|🙈💡|🚗🌃
1|2010|Bad Guy|Billie Eilish|f|פופ|😈🧔|🎧🖤
2|2010|Old Town Road|Lil Nas X|m|קאנטרי־ראפ|🏚️🛣️|🐎🤠
1|2010|Call Me Maybe|Carly Rae Jepsen|f|פופ|📞🙋‍♀️🤔|👀💌
1|2010|Gangnam Style|PSY|m|קיי־פופ|🏙️🕶️😎|🐎🕺
2|2010|Counting Stars|OneRepublic|band|פופ|🔢⭐⭐|🌙😴
2|2010|Roar|Katy Perry|f|פופ|🦁📢|🐯🌴
2|2010|Dance Monkey|Tones and I|f|פופ|💃🐒|🇦🇺🎤
1|2020|Flowers|Miley Cyrus|f|פופ|💐|💪🙋‍♀️
2|2020|As It Was|Harry Styles|m|פופ|⏪🏠|🎹🔁
2|2020|Levitating|Dua Lipa|f|פופ|🧘‍♀️⬆️🌙|🪩✨
2|2010|Watermelon Sugar|Harry Styles|m|פופ|🍉🍬|🏖️☀️
1|2010|Perfect|Ed Sheeran|m|פופ|💯👌|💍💃
2|1980|Hungry Like the Wolf|Duran Duran|band|ניו ווייב|😋🐺|🌴🎥
1|1980|Time After Time|Cyndi Lauper|f|פופ|⏰🔁⏰|💕🎤
1|1980|Jump|Van Halen|band|רוק|🤸⬆️|🎹🎸
1|1980|Sweet Dreams (Are Made of This)|Eurythmics|duo|סינת׳־פופ|🍬💤|🐄🎹
1|1980|Karma Chameleon|Culture Club|band|פופ|☯️🦎|🚢🎶
1|1980|I Wanna Dance with Somebody|Whitney Houston|f|פופ|💃🧑‍🤝‍🧑|🎈🎤
2|1980|Man in the Mirror|Michael Jackson|m|פופ|👨🪞|🌍❤️
2|1980|Bad|Michael Jackson|m|פופ|👎😎|🚇🕺
1|1980|We Are the World|USA for Africa|band|פופ|👥🌍|🎤🤝
2|1990|Ice Ice Baby|Vanilla Ice|m|היפ־הופ|🧊🧊👶|🍦🎤
2|1990|Waterfalls|TLC|band|R&B|💧🏞️|🌊👩👩👩
1|1990|Mambo No. 5|Lou Bega|m|לטיני|💃5️⃣|🎺🕴️
1|1990|Blue (Da Ba Dee)|Eiffel 65|band|דאנס|🔵|🏠🚗
1|1990|What Is Love|Haddaway|m|דאנס|❓❤️|💔🕺
2|1990|Rhythm Is a Dancer|Snap!|band|דאנס|🥁💃|🕺🌌
1|1990|U Can't Touch This|MC Hammer|m|היפ־הופ|🚫✋|👖🕺
2|1990|Everybody (Backstreet's Back)|Backstreet Boys|band|פופ|👥🔙|👻🏚️
1|1990|I Want It That Way|Backstreet Boys|band|פופ|🙋‍♂️❤️➡️|✈️🎤
2|1990|Bye Bye Bye|*NSYNC|band|פופ|👋👋👋|🎎🕺
1|1990|Genie in a Bottle|Christina Aguilera|f|פופ|🧞🍾|🏖️🎤
1|2000|Oops!... I Did It Again|Britney Spears|f|פופ|😬🔁|👩‍🚀🔴
1|1990|Kiss from a Rose|Seal|m|פופ|💋🌹|🦇🎬
2|1990|Don't Speak|No Doubt|band|רוק|🚫🗣️|💔🎸
2|1990|Ironic|Alanis Morissette|f|רוק|🙃|🚗❄️
1|1990|Wind of Change|Scorpions|band|רוק|🌬️🔄|🇩🇪🧱
1|1990|Enter Sandman|Metallica|band|מטאל|🚪😴👤|🌙👹
2|1990|November Rain|Guns N' Roses|band|רוק|🍂🌧️|🎹💒
1|2000|In the End|Linkin Park|band|רוק|🔚|🎤🔥
1|2000|Lose Yourself|Eminem|m|היפ־הופ|🌀🙋‍♂️|🎬🎤
2|2000|Clocks|Coldplay|band|רוק|⏰⏰|🎹🔁
1|2000|Fix You|Coldplay|band|רוק|🔧🫵|🕯️💛
1|2010|Waka Waka|Shakira|f|לטיני|⚽🌍|🦓🥁
1|2000|Halo|Beyoncé|f|R&B|😇⭕|👼🎤
1|2000|Just Dance|Lady Gaga|f|פופ|💃🕺|🪩🍸
2|2000|Beautiful Day|U2|band|רוק|☀️😍📅|✈️🌍
2|2000|Chasing Cars|Snow Patrol|band|רוק|🏃🚗|🌌🛌
2|2000|Hey There Delilah|Plain White T's|band|רוק|👋👩|🎸🌃
1|2000|Love Story|Taylor Swift|f|קאנטרי־פופ|❤️📖|🏰👗
2|2000|You Belong with Me|Taylor Swift|f|קאנטרי־פופ|🫵🤝🙋‍♀️|🤓🎸
1|2010|Somebody That I Used to Know|Gotye|m|פופ|👤🔙🧠|🎨💔
1|2010|Thinking Out Loud|Ed Sheeran|m|פופ|🤔🔊|💃💕
1|2010|Wrecking Ball|Miley Cyrus|f|פופ|💥⚫|🏗️💔
2|2010|Grenade|Bruno Mars|m|פופ|💣|💔🎹
1|2010|Just the Way You Are|Bruno Mars|m|פופ|👌🫵|😍🎤
1|2010|All of Me|John Legend|m|פופ|💯🙋‍♂️|🎹💍
1|2010|Royals|Lorde|f|פופ|👑👑|🇳🇿🎤
1|2010|See You Again|Wiz Khalifa ft. Charlie Puth|pair|היפ־הופ|👀🫵🔁|🚗🛣️
2|2010|Sorry|Justin Bieber|m|פופ|🙏😔|💃💃
2|2010|Cheap Thrills|Sia|f|פופ|💸😆|💃🎤
1|2010|Chandelier|Sia|f|פופ|💎💡|🩰👧
1|2010|Wake Me Up|Avicii|m|EDM|⏰🙋‍♂️|🎧🌾
2|2010|Closer|The Chainsmokers ft. Halsey|pair|פופ|🤏❤️|🚗🎹
1|2010|Havana|Camila Cabello|f|לטיני|🇨🇺🌴|💃☕
1|2010|Shallow|Lady Gaga & Bradley Cooper|pair|פופ|🏊‍♀️🚫⬇️|⭐🎬
1|2010|Someone You Loved|Lewis Capaldi|m|פופ|👤💔|🎹😢
2|2010|Thunder|Imagine Dragons|band|פופ|⚡🌩️|🐉🎤
1|2010|Believer|Imagine Dragons|band|רוק|🙏💪|🐉🥊
2|2010|Radioactive|Imagine Dragons|band|רוק|☢️|🐉🎸
1|2020|Drivers License|Olivia Rodrigo|f|פופ|🚗🪪|💔🛣️
1|2020|Anti-Hero|Taylor Swift|f|פופ|🚫🦸‍♀️|👻🪞
1|2020|Easy On Me|Adele|f|פופ|😌🙏|🎹🚗
1|2020|Espresso|Sabrina Carpenter|f|פופ|☕|🏖️💋
1|2020|Bad Habits|Ed Sheeran|m|פופ|👎🔁|🧛‍♂️🌙
2|2020|Heat Waves|Glass Animals|band|פופ|🔥🌊|🌅🎶
2|2020|Dance the Night|Dua Lipa|f|פופ|💃🌙|🎀🎬
`;

function parse(lang: Lang, raw: string): Song[] {
  return raw
    .trim()
    .split('\n')
    .map((line, i) => {
      const [tier, decade, title, artist, kind, style, emoji, theme] = line.split('|') as [string, string, string, string, Kind, string, string, string];
      return {
        id: `${lang}${String(i + 1).padStart(3, '0')}`,
        lang,
        tier: Number(tier) as Tier,
        decade: decade === '-' ? null : Number(decade),
        title,
        artist,
        kind,
        style,
        emoji,
        theme,
      };
    });
}

export const SONGS: readonly Song[] = [...parse('he', HE), ...parse('en', EN)];
export const songById = new Map(SONGS.map((s) => [s.id, s]));
export const songsIn = (lang: Lang) => SONGS.filter((s) => s.lang === lang);
