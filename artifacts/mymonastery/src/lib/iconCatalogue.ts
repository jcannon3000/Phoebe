/**
 * Art in the Christian Tradition — the ICON catalogue.
 *
 * GENERATED FILE. Do not edit by hand: run
 *   node scripts/fetch-act-icons.mjs
 * which re-harvests ACT's icon-tradition works, plus the works chosen in by
 * hand (Duccio's Maestà, each shown from the larger of ACT's copy and the
 * Wikimedia Commons file). Every entry either passed the
 * Wikimedia Commons licence check (public domain / CC0 / CC BY(-SA)) or
 * carries ACT's recorded artist grant of non-commercial use with attribution
 * (Phoebe is a non-profit; the required attribution is printed on the
 * closing slide). Records with neither were dropped.
 *
 * Searched by /icon-prayer ONLY — kept separate from visioCatalogue.ts on
 * purpose: visioSelect must never be able to pick an icon as the day's shared
 * image. Do not merge the two files.
 *
 * These records DO carry scripture refs and liturgical days. This file used to
 * drop them, on the stated grounds that icons had none; an audit measured 29
 * of 40 live icon hits carrying scriptures and 31 carrying liturgicalDays, so
 * the claim was false and the fields are now kept.
 */

export type IconArtwork = {
  id: number;
  title: string;
  artist: string | null;
  date: string | null;
  where: string | null;
  img: string;
  /** Who the icon depicts (ACT's people tags) — searched alongside the title. */
  people: string[];
  /** Passages ACT tags this icon to — the basis of the weekly suggestion. */
  refs: string[];
  /** ACT's liturgical-day tags, e.g. "Year A Proper 17th Sunday". */
  days: string[];
  subjects: string[];
  act: string;
  licence: string;
  attribution: string;
};

export const ICON_CATALOGUE: IconArtwork[] = [
 {
  "id": 31710,
  "title": "Nativity on Russian Icon",
  "artist": null,
  "date": "1600",
  "where": "Victoria and Albert Museum, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/00000334/full",
  "people": [],
  "refs": [
   "Luke 2:1-14, (15-20)",
   "Matthew 1:18-25"
  ],
  "days": [
   "Year A Nativity of the Lord Proper I",
   "Year A Advent 4th Sunday",
   ""
  ],
  "subjects": [
   "Angels",
   "Nativity",
   "Adoration of the Magi",
   "Culture: Russian"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/31710",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Nativity on Russian Icon, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Prof. Patout J. Burns."
 },
 {
  "id": 31724,
  "title": "Madonna and the Child; the Crucified Christ",
  "artist": null,
  "date": null,
  "where": "Victoria and Albert Museum, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/00000348/full",
  "people": [],
  "refs": [
   "Matthew 26:14-27:66",
   "Mark 14:1-15:47",
   "Luke 22:14-23:56"
  ],
  "days": [
   "Year A Liturgy of Pass",
   "Year B Liturgy of Pass",
   "Year C Liturgy of Pass"
  ],
  "subjects": [
   "Passion of Jesus Christ: Crucifixion of Jesus",
   "Madonna and Child"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/31724",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Madonna and the Child; the Crucified Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Prof. Patout J. Burns."
 },
 {
  "id": 46446,
  "title": "Prophet Malachi",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://upload.wikimedia.org/wikipedia/commons/3/39/Duccio_di_Buoninsegna_066.jpg",
  "people": [
   "Malachi (Biblical figure)"
  ],
  "refs": [
   "Malachi 4:1-2a",
   "Malachi 3:1-4"
  ],
  "days": [
   "Year C Proper 28th Sunday",
   "Year C Advent 2nd Sunday"
  ],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/46446",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Prophet Malachi, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 46447,
  "title": "Prophet Hosea",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://upload.wikimedia.org/wikipedia/commons/e/e4/Duccio_di_Buoninsegna_063.jpg",
  "people": [
   "Hosea (Biblical figure)"
  ],
  "refs": [
   "Hosea 1:2-10",
   "Hosea 2:14-20",
   "Hosea 5:15-6:6"
  ],
  "days": [
   "Year C Proper 12th Sunday",
   "Year A Proper 5th Sunday",
   "Year B Epiphany 8th Sunday"
  ],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/46447",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Prophet Hosea, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 46450,
  "title": "Madonna with angels, saints and apostles",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Duccio_di_Buoninsegna_054.jpg/1920px-Duccio_di_Buoninsegna_054.jpg",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)",
   "Apostles (Biblical figures)"
  ],
  "refs": [],
  "days": [],
  "subjects": [
   "Angels",
   "Saints",
   "Madonna and Child"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/46450",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Madonna with angels, saints and apostles, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 46451,
  "title": "Prophet Jeremiah",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://upload.wikimedia.org/wikipedia/commons/4/41/Duccio_di_Buoninsegna_064.jpg",
  "people": [
   "Jeremiah (Biblical figure)"
  ],
  "refs": [
   "Jeremiah 2:4-13",
   "Jeremiah 8:18-9:1"
  ],
  "days": [
   "Year C Proper 17th Sunday",
   "Year C Proper 20th Sunday"
  ],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/46451",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Prophet Jeremiah, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 46638,
  "title": "Christ Pantocrator",
  "artist": null,
  "date": "1020",
  "where": "Ayasofya Müzesi, Istanbul, Turkey",
  "img": "https://act.library.vanderbilt.edu/download/Yorck_B_040/full",
  "people": [],
  "refs": [],
  "days": [],
  "subjects": [
   "Christ Pantocrator"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/46638",
  "licence": "Public domain",
  "attribution": "Christ Pantocrator, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 46658,
  "title": "Flight into Egypt (Joseph's dream on the left)",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Duccio_di_Buoninsegna_060.jpg/1920px-Duccio_di_Buoninsegna_060.jpg",
  "people": [],
  "refs": [
   "Matthew 2:13-23"
  ],
  "days": [
   "Year A Christmas 1st Sunday"
  ],
  "subjects": [
   "Flight into Egypt"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/46658",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Flight into Egypt (Joseph's dream on the left), from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 46695,
  "title": "Christ's Birth",
  "artist": "Conrad, von Soest, fl. 1370-1420",
  "date": "1403",
  "where": "Stadtkirche St. Nikolaus, Bad Wildungen, Germany",
  "img": "https://act.library.vanderbilt.edu/download/Conrad_von_Soest_004/full",
  "people": [],
  "refs": [
   "Luke 2:(1-7), 8-20",
   "Matthew 1:18-25"
  ],
  "days": [
   "Year C Nativity of the Lord Proper III"
  ],
  "subjects": [
   "Birth"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/46695",
  "licence": "Public domain",
  "attribution": "Conrad, von Soest, fl. 1370-1420. Christ's Birth, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 46784,
  "title": "Adoration of the Three Kings - Pantocrator - Christ",
  "artist": "Gentile, da Fabriano, ca. 1370-1427",
  "date": "1423",
  "where": "Uffizi Gallery, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Gentile_da_Fabriano_028/full",
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/46784",
  "licence": "Public domain",
  "attribution": "Gentile, da Fabriano, ca. 1370-1427. Adoration of the Three Kings - Pantocrator - Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 48051,
  "title": "Christ Blessing, The Saviour of the World",
  "artist": "Greco, 1541?-1614",
  "date": "1600",
  "where": "National Gallery of Scotland, Edinburgh, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/El_Greco_021/full",
  "people": [],
  "refs": [],
  "days": [
   "Year A Lent 3rd Sunday"
  ],
  "subjects": [
   "Christ Pantocrator"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/48051",
  "licence": "Public domain",
  "attribution": "Greco, 1541?-1614. Christ Blessing, The Saviour of the World, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49151,
  "title": "Gabriel, detail from Annunciation",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/Duccio_di_Buoninsegna_069.jpg/1920px-Duccio_di_Buoninsegna_069.jpg",
  "people": [
   "Gabriel (archangel)"
  ],
  "refs": [
   "Luke 1:26-38"
  ],
  "days": [
   "Year B Advent 4th Sunday"
  ],
  "subjects": [
   "Annunciation to Mary"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49151",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Gabriel, detail from Annunciation, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49152,
  "title": "Mary with the child Jesus",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://upload.wikimedia.org/wikipedia/commons/8/81/Duccio_di_Buoninsegna_006.jpg",
  "people": [],
  "refs": [],
  "days": [],
  "subjects": [
   "Madonna and Child"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49152",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Mary with the child Jesus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49153,
  "title": "Apostles James the Younger and Bartholomew",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Duccio_di_Buoninsegna_051.jpg/1920px-Duccio_di_Buoninsegna_051.jpg",
  "people": [
   "Bartholomew, the Apostle (Biblical figure)",
   "James the Younger, the Apostle (Biblical figure)"
  ],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/49153",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Apostles James the Younger and Bartholomew, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49154,
  "title": "Crucifixion",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Duccio_di_Buoninsegna_021.jpg/1920px-Duccio_di_Buoninsegna_021.jpg",
  "people": [],
  "refs": [
   "Matthew 26:14-27:66",
   "Mark 14:1-15:47",
   "Luke 22:14-23:56"
  ],
  "days": [
   "Year A Liturgy of Pass",
   "Year B Liturgy of Pass",
   "Year C Liturgy of Pass"
  ],
  "subjects": [
   "Passion of Jesus Christ: Crucifixion of Jesus"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49154",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Crucifixion, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49155,
  "title": "Jesus Appears on Lake Tiberias",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Duccio_di_Buoninsegna_015.jpg/1920px-Duccio_di_Buoninsegna_015.jpg",
  "people": [],
  "refs": [
   "John 21:1-19"
  ],
  "days": [
   "Year C Easter 3rd Sunday"
  ],
  "subjects": [
   "Water",
   "Boats"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49155",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Jesus Appears on Lake Tiberias, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49156,
  "title": "Agony in the Garden (detail)",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Duccio_di_Buoninsegna_033.jpg/1920px-Duccio_di_Buoninsegna_033.jpg",
  "people": [],
  "refs": [
   "Matthew 26:14-27:66",
   "Mark 14:1-15:47"
  ],
  "days": [
   "Year A Liturgy of Pass",
   "Year B Liturgy of Pass"
  ],
  "subjects": [
   "Passion of Jesus Christ: Gethsemane"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49156",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Agony in the Garden (detail), from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49158,
  "title": "Christ Appears to the Disciples on the Mountain in Galilee",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Duccio_di_Buoninsegna_016.jpg/1920px-Duccio_di_Buoninsegna_016.jpg",
  "people": [],
  "refs": [
   "Luke 24:13-49",
   "Matthew 28:16-20"
  ],
  "days": [
   "Year A Resurrection of the Lord",
   "Year A Trinity Sunday"
  ],
  "subjects": [
   "Mountain"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49158",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Christ Appears to the Disciples on the Mountain in Galilee, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49165,
  "title": "Apostles Philip and James the Elder",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Duccio_di_Buoninsegna_052.jpg/1920px-Duccio_di_Buoninsegna_052.jpg",
  "people": [
   "James the Elder, the Apostle (Biblical figure)",
   "Philip, the Apostle (Biblical figure)"
  ],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/49165",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Apostles Philip and James the Elder, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49170,
  "title": "Madonna and Child, detail",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/07/Duccio_di_Buoninsegna_053.jpg/1920px-Duccio_di_Buoninsegna_053.jpg",
  "people": [],
  "refs": [],
  "days": [],
  "subjects": [
   "Madonna and Child"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49170",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Madonna and Child, detail, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49172,
  "title": "Annunciation - Predella panel from the Maesta Altarpiece of Siena",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Duccio_di_Buoninsegna_068.jpg/1920px-Duccio_di_Buoninsegna_068.jpg",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)"
  ],
  "refs": [
   "Luke 1:26-38"
  ],
  "days": [
   "Year B Advent 4th Sunday",
   "Year B Annunciation of the Lord"
  ],
  "subjects": [
   "Annunciation to Mary"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49172",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Annunciation - Predella panel from the Maesta Altarpiece of Siena, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49174,
  "title": "Birth of Christ",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "National Gallery of Art (U.S.), Washington, United States",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6d/Duccio_di_Buoninsegna_058.jpg/1920px-Duccio_di_Buoninsegna_058.jpg",
  "people": [],
  "refs": [
   "Luke 2:1-14, (15-20)",
   "Matthew 1:18-25"
  ],
  "days": [
   "Year A Nativity of the Lord Proper I",
   "Year A Advent 4th Sunday"
  ],
  "subjects": [
   "Nativity",
   "Birth"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49174",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Birth of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49177,
  "title": "Prophet Ezekiel",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "National Gallery of Art (U.S.), Washington, United States",
  "img": "https://upload.wikimedia.org/wikipedia/commons/1/13/Duccio_di_Buoninsegna_062.jpg",
  "people": [
   "Ezekiel (Biblical figure)"
  ],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/49177",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Prophet Ezekiel, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49181,
  "title": "Prophet Isaiah",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "National Gallery of Art (U.S.), Washington, United States",
  "img": "https://upload.wikimedia.org/wikipedia/commons/9/98/Duccio_di_Buoninsegna_065.jpg",
  "people": [
   "Isaiah (Biblical figure)"
  ],
  "refs": [
   "Isaiah 7:10-16"
  ],
  "days": [
   "Year A Advent 4th Sunday"
  ],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/49181",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Prophet Isaiah, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49183,
  "title": "Temptation of Christ on the Mount",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Frick Collection, New York, United States",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Duccio_di_Buoninsegna_040.jpg/1920px-Duccio_di_Buoninsegna_040.jpg",
  "people": [],
  "refs": [
   "Matthew 4:1-11",
   "Luke 4:1-13",
   "Mark 1:9-15"
  ],
  "days": [
   "Year A Lent 1st Sunday",
   "Year C Lent 1st Sunday",
   "Year B Lent 1st Sunday"
  ],
  "subjects": [
   "Temptation of Christ"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49183",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Temptation of Christ on the Mount, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49184,
  "title": "Christ Appears to the Disciples at the Table after the Resurrection",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Duccio_di_Buoninsegna_017.jpg/1920px-Duccio_di_Buoninsegna_017.jpg",
  "people": [],
  "refs": [
   "Luke 24:13-49"
  ],
  "days": [
   "Year B Easter 3rd Sunday",
   "Year B Easter 2nd Sunday"
  ],
  "subjects": [
   "Resurrection"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49184",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Christ Appears to the Disciples at the Table after the Resurrection, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49186,
  "title": "Prophet Qoheleth",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "National Gallery of Art (U.S.), Washington, United States",
  "img": "https://upload.wikimedia.org/wikipedia/commons/7/71/Duccio_di_Buoninsegna_067.jpg",
  "people": [
   "Qoheleth (Biblical figure)"
  ],
  "refs": [
   "Ecclesiastes 1:2, 12-14; 2:18-23"
  ],
  "days": [
   "Year C Proper 13th Sunday"
  ],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/49186",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Prophet Qoheleth, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49257,
  "title": "Pentecost",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Duccio_di_Buoninsegna_018.jpg/1920px-Duccio_di_Buoninsegna_018.jpg",
  "people": [],
  "refs": [
   "Acts 2:1-21"
  ],
  "days": [
   "Year A Day of Pentecost"
  ],
  "subjects": [
   "Pentecost"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49257",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Pentecost, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49261,
  "title": "Christ Calling the Apostles Peter and Andrew",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "National Gallery of Art (U.S.), Washington, United States",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Duccio_di_Buoninsegna_036.jpg/1920px-Duccio_di_Buoninsegna_036.jpg",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Peter, the Apostle (Biblical figure)",
   "Andrew, the Apostle (Biblical figure)"
  ],
  "refs": [
   "Mark 1:14-20",
   "Matthew 4:12-23"
  ],
  "days": [
   "Year C Epiphany 5th Sunday",
   "Year B Epiphany 3rd Sunday",
   "Year A Epiphany 3rd Sunday"
  ],
  "subjects": [
   "Water",
   "Fish",
   "Calling of the disciples"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49261",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Christ Calling the Apostles Peter and Andrew, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49263,
  "title": "Wedding at Cana",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://upload.wikimedia.org/wikipedia/commons/b/b2/Duccio_di_Buoninsegna_038.jpg",
  "people": [],
  "refs": [
   "John 2:1-11"
  ],
  "days": [
   "Year C Epiphany 2nd Sunday"
  ],
  "subjects": [
   "Marriage at Cana"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/49263",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Wedding at Cana, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54254,
  "title": "The Incredulity of Thomas",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://upload.wikimedia.org/wikipedia/commons/a/a9/The-Maesta-Altarpiece-The-Incredulity-of-Saint-Thomas-1461_Duccio.jpg",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Thomas, the Apostle (Biblical figure)"
  ],
  "refs": [
   "John 20:19-23"
  ],
  "days": [
   "Year A Easter 2nd Sunday",
   "Year B Easter 2nd Sunday"
  ],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/54254",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. The Incredulity of Thomas, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54414,
  "title": "La presentación de Cristo en el templo",
  "artist": "Latimore, Kelly",
  "date": "2018",
  "where": "Longview, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_5045/full",
  "people": [
   "Simeon (Biblical figure)",
   "Anna (Biblical figure)"
  ],
  "refs": [
   "Luke 2:22-40"
  ],
  "days": [
   "Year A Nativity of the Lord Proper I",
   "Year B Christmas 1st Sunday",
   "",
   "Year C Presentation of the Lord",
   "Year A Presentation of the Lord",
   "Year B Presentation of the Lord"
  ],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/54414",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. La presentación de Cristo en el templo, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 54588,
  "title": "Saint Theodore - ceramic icon",
  "artist": null,
  "date": "10th century",
  "where": "Sofia, Bulgaria",
  "img": "https://act.library.vanderbilt.edu/download/L82-Theodore-ceramic/full",
  "people": [],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/54588",
  "licence": "Public domain",
  "attribution": "Saint Theodore - ceramic icon, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54591,
  "title": "Christ the Savior, 6th century incaustic icon",
  "artist": null,
  "date": "6th century",
  "where": "Saint Catherine (Monastery : Mount Sinai), Sinai, Egypt",
  "img": "https://act.library.vanderbilt.edu/download/L84-iconChrist/full",
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "Timothy I, 2:1-7"
  ],
  "days": [
   "Year B Ascension of the Lord",
   "Year B Thanksgiving Day"
  ],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/54591",
  "licence": "Public domain",
  "attribution": "Christ the Savior, 6th century incaustic icon, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54596,
  "title": "St. George, Sinai",
  "artist": null,
  "date": "9th-10th centuries",
  "where": "Saint Catherine (Monastery : Mount Sinai), Sinai, Egypt",
  "img": "https://act.library.vanderbilt.edu/download/L86-StGeorgeCrete/full",
  "people": [
   "George, Saint"
  ],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/54596",
  "licence": "Public domain",
  "attribution": "St. George, Sinai, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54617,
  "title": "Saint Anne holding the child Mary",
  "artist": null,
  "date": "ca. 1300",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/L89-Serbia-14th/full",
  "people": [],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/54617",
  "licence": "Public domain",
  "attribution": "Saint Anne holding the child Mary, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54618,
  "title": "Simeon in mural at Sopocani",
  "artist": null,
  "date": "1263-1270",
  "where": "Sopocani Monastery, Raska",
  "img": "https://act.library.vanderbilt.edu/download/L89-Sopocani1/full",
  "people": [
   "Simeon (Biblical figure)"
  ],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/54618",
  "licence": "Public domain",
  "attribution": "Simeon in mural at Sopocani, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54619,
  "title": "Sopocani mural",
  "artist": null,
  "date": "1263-1270",
  "where": "Raska",
  "img": "https://act.library.vanderbilt.edu/download/L89-Sopocani2/full",
  "people": [],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/54619",
  "licence": "Public domain",
  "attribution": "Sopocani mural, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54743,
  "title": "Christ and the Samaritan Woman",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "ca. 1308-1311",
  "where": "Museo Thyssen-Bornemisza, Madrid, Spain",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Duccio_di_Buoninsegna_-_Christ_and_the_Samaritan_Woman_-_Google_Art_Project.jpg/1920px-Duccio_di_Buoninsegna_-_Christ_and_the_Samaritan_Woman_-_Google_Art_Project.jpg",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Samaritan Woman (Biblical figure)"
  ],
  "refs": [
   "John 4:5-42"
  ],
  "days": [
   "Year A Lent 3rd Sunday"
  ],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/54743",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Christ and the Samaritan Woman, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54989,
  "title": "Parable of the Souls",
  "artist": null,
  "date": "16th century",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/northdoor/full",
  "people": [],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/54989",
  "licence": "Public domain",
  "attribution": "Parable of the Souls, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55254,
  "title": "Holy Trinity",
  "artist": "Masaccio, 1401-1428",
  "date": "ca. 1426-1428",
  "where": "Santa Maria Novella, Florence, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/masaccio-trinita/full",
  "people": [
   "Trinity"
  ],
  "refs": [
   "Matthew 28:16-20"
  ],
  "days": [
   "Year C Trinity Sunday",
   "Year A Trinity Sunday",
   "Year B Trinity Sunday",
   "Year B Easter 6th Sunday"
  ],
  "subjects": [
   "Trinity"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/55254",
  "licence": "Public domain",
  "attribution": "Masaccio, 1401-1428. Holy Trinity, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55259,
  "title": "Anglo-Catalan Psalter or The Great Canterbury Psalter, folio 1 recto: Genesis",
  "artist": null,
  "date": "ca. 1185-1195",
  "where": "Bibliothèque nationale de France, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/saltiri-creation/full",
  "people": [
   "Eve (Biblical figure)",
   "Adam (Biblical figure)",
   "Abel (Biblical figure)",
   "Cain (Biblical figure)"
  ],
  "refs": [
   "Genesis 2:15-17; 3:1-7",
   "Genesis 2:18-24",
   "Genesis 3:8-15"
  ],
  "days": [
   "Year A Lent 1st Sunday",
   "Year B Proper 22nd Sunday",
   "Year B Proper 5th Sunday"
  ],
  "subjects": [
   "Garden of Eden",
   "Creation of Adam",
   "Creation of Eve",
   "Expulsion from the Garden of Eden",
   "Psalter",
   "Creation of Animals"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/55259",
  "licence": "Public domain",
  "attribution": "Anglo-Catalan Psalter or The Great Canterbury Psalter, folio 1 recto: Genesis, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55282,
  "title": "Interrogation of Christ",
  "artist": "Anonymous",
  "date": "12th century",
  "where": "Walters Art Museum, Baltimore, United States",
  "img": "https://act.library.vanderbilt.edu/download/Byzantine_-_Interrogation_of_Christ_-_Walters_41209/full",
  "people": [
   "Pharisees (Biblical figures)"
  ],
  "refs": [
   "Luke 22:14-23:56"
  ],
  "days": [
   "Year C Liturgy of Pass"
  ],
  "subjects": [
   "Passion of Jesus Christ: Trial of Jesus"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/55282",
  "licence": "Public domain",
  "attribution": "Anonymous. Interrogation of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55283,
  "title": "Pilate's First Interrogation of Christ",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "ca. 1308-1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://upload.wikimedia.org/wikipedia/commons/0/0d/Duccio_di_Buoninsegna_-_Pilate%27s_First_Interrogation_of_Christ_-_WGA06803.jpg",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Pontius Pilate, 1st century"
  ],
  "refs": [],
  "days": [],
  "subjects": [],
  "act": "https://act.library.vanderbilt.edu/artworks/55283",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Pilate's First Interrogation of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55374,
  "title": "Transfiguration of Christ",
  "artist": null,
  "date": "ca. 1200",
  "where": "Louvre, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/Transfiguration_Christ_Louvre_ML145/full",
  "people": [],
  "refs": [
   "Matthew 17:1-9",
   "Mark 9:2-9",
   "Luke 9:28-36, (37-43)"
  ],
  "days": [
   "Year A Transfiguration Sunday",
   "Year B Transfiguration Sunday",
   "Year C Transfiguration Sunday"
  ],
  "subjects": [
   "Transfiguration of Jesus"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/55374",
  "licence": "CC BY 2.5",
  "attribution": "Transfiguration of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55553,
  "title": "Eastern Orthodox icon of Jesus Christ as the True Vine",
  "artist": null,
  "date": "16th century",
  "where": "Byzantine and Christian Museum, Athens, Greece",
  "img": "https://act.library.vanderbilt.edu/download/Christ_the_True_Vin-icon/full",
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "John 15:1-8",
   "Psalm 80:1-2, 8-19"
  ],
  "days": [
   "Year C Proper 15th Sunday",
   "Year B Easter 5th Sunday"
  ],
  "subjects": [
   "Tree",
   "Visual Commentary on Scripture",
   "Vine"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/55553",
  "licence": "Public domain",
  "attribution": "Eastern Orthodox icon of Jesus Christ as the True Vine, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55565,
  "title": "Icon with hetimasia, detail",
  "artist": null,
  "date": "10th-11th centuries",
  "where": "Louvre, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/Hetimasia_warrior_saints_Louvre_OA11152/full",
  "people": [],
  "refs": [
   "Matthew 24:36-44"
  ],
  "days": [
   "Year A Advent 1st Sunday"
  ],
  "subjects": [
   "Hetimasia",
   "Second Coming"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/55565",
  "licence": "Public domain",
  "attribution": "Icon with hetimasia, detail, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55642,
  "title": "Philemon and Apphia",
  "artist": null,
  "date": "early 21st century?",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/Philemon_and_Apphia/full",
  "people": [
   "Philemon (Biblical figure)",
   "Apphia (Biblical figure)"
  ],
  "refs": [
   "Philemon 1:1-21"
  ],
  "days": [
   "Year C Proper 18th Sunday"
  ],
  "subjects": [
   "Martyrs"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/55642",
  "licence": "Public domain",
  "attribution": "Philemon and Apphia, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55804,
  "title": "Nativity with the Prophets Isaiah and Ezekiel",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "ca. 1308-1311",
  "where": "National Gallery of Art (U.S.), Washington, United States",
  "img": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Duccio%2C_nativit%C3%A0_tra_i_profeti_isaia_e_giobbe.jpg/1920px-Duccio%2C_nativit%C3%A0_tra_i_profeti_isaia_e_giobbe.jpg",
  "people": [
   "Isaiah (Biblical figure)",
   "Ezekiel (Biblical figure)"
  ],
  "refs": [
   "Matthew 1:18-25"
  ],
  "days": [
   "Year A Advent 4th Sunday"
  ],
  "subjects": [
   "Nativity",
   "Immanuel"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/55804",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Nativity with the Prophets Isaiah and Ezekiel, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55893,
  "title": "Multiplication of the Loaves and Fishes, detail",
  "artist": "Reid, Patricia",
  "date": "ca. 2000",
  "where": "New Skete Community, Cambridge, United States",
  "img": "https://act.library.vanderbilt.edu/download/feed-fish-5918/full",
  "people": [],
  "refs": [
   "Matthew 14:13-21",
   "John 6:1-21"
  ],
  "days": [
   "Year A Proper 13th Sunday",
   "Year B Proper 12th Sunday"
  ],
  "subjects": [
   "Feeding the Multitude"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/55893",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Reid, Patricia. Multiplication of the Loaves and Fishes, detail, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.flickr.com/photos/jimforest/5125264193."
 },
 {
  "id": 56487,
  "title": "Noah's Ark Icon",
  "artist": "Ermakova, Natalia",
  "date": "20th century",
  "where": "St Nicholas Russian Orthodox Church, Amsterdam, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/4338027250_158c201ffa_o/full",
  "people": [
   "Noah (Biblical figure)"
  ],
  "refs": [
   "Genesis 6:9-22; 7:24; 8:14-19",
   "Genesis 7:1-5, 11-18; 8:6-18; 9:8-13"
  ],
  "days": [
   "Year A Easter Vigil",
   "Year A Proper 4th Sunday",
   "Year B Lent 1st Sunday"
  ],
  "subjects": [
   "Animals",
   "Flood in Genesis",
   "Noahs Ark",
   "Rainbow",
   "Covenant"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56487",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Ermakova, Natalia. Noah's Ark Icon, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.flickr.com/photos/jimforest/4338027250/ - CC BY-NC 2.0."
 },
 {
  "id": 56535,
  "title": "A Visit",
  "artist": "Swanson, John August",
  "date": "1995",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-a-visit/full",
  "people": [],
  "refs": [
   "Isaiah 9:2-7",
   "Psalm 16"
  ],
  "days": [
   "Year C Proper 8th Sunday",
   "Year B Nativity of the Lord Proper I"
  ],
  "subjects": [
   "Animals",
   "Footwashing",
   "Bread",
   "Charity",
   "Hospitality",
   "Food",
   "Community"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56535",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. A Visit, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56537,
  "title": "Abraham and Isaac",
  "artist": "Swanson, John August",
  "date": "1976",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-abraham-and-isaac/full",
  "people": [
   "Abraham (Biblical figure)",
   "Isaac (Biblical figure)"
  ],
  "refs": [
   "Genesis 22:1-18",
   "Genesis 22:1-14"
  ],
  "days": [
   "Year A Easter Vigil",
   "Year B Easter Vigil",
   "Year C Easter Vigil",
   "",
   "Year A Proper 8th Sunday"
  ],
  "subjects": [
   "Sacrifice of Isaac",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56537",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Abraham and Isaac, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56538,
  "title": "Celebration",
  "artist": "Swanson, John August",
  "date": "1997",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Celebration/full",
  "people": [],
  "refs": [
   "Luke 15:1-10"
  ],
  "days": [
   "",
   "Year B Proper 6th Sunday",
   "Year C Proper 19th Sunday"
  ],
  "subjects": [
   "Culture: Hispanic and/or Latino",
   "Dance",
   "Community",
   "Celebrations",
   "Joy"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56538",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Celebration, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56539,
  "title": "Daniel",
  "artist": "Swanson, John August",
  "date": "2000",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Daniel/full",
  "people": [
   "Daniel (Biblical figure)"
  ],
  "refs": [
   "Daniel 12:1-3",
   "Daniel 7:9-10, 13-14",
   "Daniel 7:1-3, 15-18"
  ],
  "days": [
   "Year C All Saints Day",
   "",
   "Year B Reign of Christ",
   "Year B Proper 28th Sunday"
  ],
  "subjects": [
   "Hope",
   "Lions",
   "Culture: Hispanic and/or Latino",
   "Courage",
   "Storytelling"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56539",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Daniel, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56540,
  "title": "David and Goliath",
  "artist": "Swanson, John August",
  "date": "2005",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-David-and-Goliath/full",
  "people": [
   "David, King of Israel (Biblical figure)",
   "Goliath (Biblical figure)"
  ],
  "refs": [
   "Samuel I, 17:57-18:5, 18:10-16"
  ],
  "days": [
   "",
   "Year B Proper 7th Sunday"
  ],
  "subjects": [
   "Culture: Hispanic and/or Latino",
   "Courage"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56540",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. David and Goliath, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56541,
  "title": "Dream of Jacob",
  "artist": "Swanson, John August",
  "date": "1986",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Dream-of-Jacob/full",
  "people": [],
  "refs": [
   "Genesis 28:10-19a"
  ],
  "days": [
   "",
   "Year A Proper 11th Sunday"
  ],
  "subjects": [
   "Culture: Hispanic and/or Latino",
   "Jacobs Ladder"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56541",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Dream of Jacob, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56542,
  "title": "Ecclesiastes",
  "artist": "Swanson, John August",
  "date": "1989",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Ecclesiastes/full",
  "people": [],
  "refs": [
   "Ecclesiastes 3:1-13"
  ],
  "days": [
   "Year A New Year’s Day",
   "",
   "Year B New Year’s Day",
   "Year C New Year’s Day"
  ],
  "subjects": [
   "Death",
   "Birth",
   "Mourning",
   "Culture: Hispanic and/or Latino",
   "Time",
   "Happiness"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56542",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Ecclesiastes, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56544,
  "title": "Entry into the City",
  "artist": "Swanson, John August",
  "date": "1990",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-entry-into-the-city/full",
  "people": [],
  "refs": [
   "Luke 19:28-40",
   "Matthew 21:1-11",
   "Mark 11:1-11",
   "John 12:12-16"
  ],
  "days": [
   "Year C Liturgy of Palms",
   "",
   "Year A Liturgy of Palms",
   "Year B Liturgy of Palms"
  ],
  "subjects": [
   "Entry into Jerusalem",
   "City",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56544",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Entry into the City, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56546,
  "title": "Festival of Lights",
  "artist": "Swanson, John August",
  "date": "2000",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-FestivalOfLights/full",
  "people": [],
  "refs": [
   "Hosea 1:2-10",
   "Matthew 5:13-20"
  ],
  "days": [
   "Year C Proper 12th Sunday",
   "Year C Advent 2nd Sunday",
   "",
   "Year C Reign of Christ",
   "Year A Epiphany 5th Sunday"
  ],
  "subjects": [
   "Peace",
   "Light",
   "Procession",
   "Candles",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56546",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Festival of Lights, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56547,
  "title": "Flight into Egypt",
  "artist": "Swanson, John August",
  "date": "2002",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-FlightIntoEgypt/full",
  "people": [],
  "refs": [
   "Matthew 2:13-23"
  ],
  "days": [
   "Year A Christmas 1st Sunday",
   ""
  ],
  "subjects": [
   "Angels",
   "Flight into Egypt",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56547",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Flight into Egypt, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56548,
  "title": "Good Samaritan",
  "artist": "Swanson, John August",
  "date": "2002",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Good-Samaritan/full",
  "people": [],
  "refs": [
   "Luke 10:25-37"
  ],
  "days": [
   "Year C Proper 10th Sunday",
   ""
  ],
  "subjects": [
   "Good Samaritan",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56548",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Good Samaritan, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56549,
  "title": "Jonah",
  "artist": "Swanson, John August",
  "date": "1983",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Jonah/full",
  "people": [
   "Jonah (Biblical figure)"
  ],
  "refs": [
   "Jonah 3:10-4:11",
   "Jonah 3:1-5, 10"
  ],
  "days": [
   "Year A Proper 20th Sunday",
   "",
   "Year B Epiphany 3rd Sunday"
  ],
  "subjects": [
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56549",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Jonah, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56550,
  "title": "The Great Catch",
  "artist": "Swanson, John August",
  "date": "1993",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-GreatCatch/full",
  "people": [],
  "refs": [
   "John 21:1-19"
  ],
  "days": [
   "",
   "Year C Easter 3rd Sunday"
  ],
  "subjects": [
   "Culture: Hispanic and/or Latino",
   "Fishing",
   "Great Catch"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56550",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. The Great Catch, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56551,
  "title": "Kiss of Judas",
  "artist": "Swanson, John August",
  "date": "2008",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-KissOfJudas/full",
  "people": [
   "Judas Iscariot (Biblical figure)"
  ],
  "refs": [
   "Matthew 26:14-27:66",
   "Mark 14:1-15:47",
   "Luke 22:14-23:56"
  ],
  "days": [
   "Year A Liturgy of Pass",
   "Year B Liturgy of Pass",
   "Year C Liturgy of Pass",
   ""
  ],
  "subjects": [
   "Passion of Jesus Christ: Arrest of Jesus",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56551",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Kiss of Judas, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56552,
  "title": "Last Supper",
  "artist": "Swanson, John August",
  "date": "2009",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Last_Supper/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Apostles (Biblical figures)"
  ],
  "refs": [
   "Matthew 26:14-27:66",
   "Mark 14:1-15:47",
   "Luke 22:14-23:56",
   "John 18:1-19:42",
   "John 13:21-32"
  ],
  "days": [
   "Year A Liturgy of Pass",
   "Year B Liturgy of Pass",
   "Year C Liturgy of Pass",
   "Year A Good Friday",
   "Year A Holy Wednesday",
   "Year C Maundy Thursday"
  ],
  "subjects": [
   "Passion of Jesus Christ: Last Supper",
   "Culture: Hispanic and/or Latino",
   "Community"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56552",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Last Supper, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56553,
  "title": "Loaves and Fishes",
  "artist": "Swanson, John August",
  "date": "2003",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-LoavesAndFishes/full",
  "people": [],
  "refs": [
   "Matthew 14:13-21",
   "John 6:1-21"
  ],
  "days": [
   "",
   "Year A Proper 13th Sunday",
   "Year B Proper 12th Sunday",
   "Year B Proper 24th Sunday"
  ],
  "subjects": [
   "Feeding the Multitude",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56553",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Loaves and Fishes, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56554,
  "title": "Moses",
  "artist": "Swanson, John August",
  "date": "1983",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Moses/full",
  "people": [
   "Moses (Biblical figure)"
  ],
  "refs": [
   "Exodus 17:1-7"
  ],
  "days": [
   "Year C Easter Vigil",
   "",
   "Year A Proper 19th Sunday",
   "Year A Proper 21st Sunday",
   "Year A Lent 3rd Sunday",
   "Year C Lent 3rd Sunday"
  ],
  "subjects": [
   "Water",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56554",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Moses, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56556,
  "title": "Peaceable Kingdom",
  "artist": "Swanson, John August",
  "date": "1994",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-PeaceableKingdom/full",
  "people": [],
  "refs": [
   "Isaiah 11:1-10"
  ],
  "days": [
   "Year A Advent 2nd Sunday",
   "Year B Proper 10th Sunday",
   ""
  ],
  "subjects": [
   "Peaceableness",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56556",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Peaceable Kingdom, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56557,
  "title": "Presentation in the Temple",
  "artist": "Swanson, John August",
  "date": "1988",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Presentation/full",
  "people": [],
  "refs": [
   "Luke 2:22-40",
   "Luke 1:46b-55"
  ],
  "days": [
   "Year B Christmas 1st Sunday",
   "Year C Advent 4th Sunday"
  ],
  "subjects": [
   "Angels",
   "Presentation of Jesus at the Temple",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56557",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Presentation in the Temple, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56558,
  "title": "The Procession",
  "artist": "Swanson, John August",
  "date": "2007",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Procession/full",
  "people": [],
  "refs": [
   "Psalm 98",
   "Psalm 111",
   "Psalm 103:1-13, 22"
  ],
  "days": [
   "",
   "Year C Epiphany 4thSunday",
   "Year B Epiphany 8th Sunday",
   "Year C Proper 23rd Sunday",
   "Year B Easter 6th Sunday"
  ],
  "subjects": [
   "Music",
   "Procession",
   "Culture: Hispanic and/or Latino",
   "Community",
   "Singing",
   "Praise",
   "Spirituality"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56558",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. The Procession, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56559,
  "title": "Prodigal Son",
  "artist": "Swanson, John August",
  "date": "1984",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-ProdigalSon1984/full",
  "people": [],
  "refs": [
   "Luke 15:1-3, 11b-32"
  ],
  "days": [
   "",
   "Year C Lent 4th Sunday"
  ],
  "subjects": [
   "Family",
   "Culture: Hispanic and/or Latino",
   "Forgiveness",
   "Parable of the Prodigal Son"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56559",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Prodigal Son, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56560,
  "title": "Psalm 23",
  "artist": "Swanson, John August",
  "date": "2010",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-psalm23/full",
  "people": [],
  "refs": [
   "Psalm 23"
  ],
  "days": [
   "Year C Proper 17th Sunday",
   "",
   "Year A Lent 4th Sunday",
   "Year B Proper 11th Sunday",
   "Year B Easter 4th Sunday",
   "Year A Easter 4th Sunday",
   "Year C Easter 4th Sunday",
   "Year A Proper 23rd Sunday"
  ],
  "subjects": [
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56560",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Psalm 23, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56561,
  "title": "Story of Ruth",
  "artist": "Swanson, John August",
  "date": "1991",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-StoryOfRuth/full",
  "people": [
   "Ruth (Biblical figure)"
  ],
  "refs": [
   "Ruth 3:1-5; 4:13-17",
   "Luke 16:1-13",
   "Ruth 1:1-18"
  ],
  "days": [
   "",
   "Year C Proper 20th Sunday",
   "Year B Proper 27th Sunday",
   "Year B Proper 26th Sunday"
  ],
  "subjects": [
   "Culture: Hispanic and/or Latino",
   "Faithfulness"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56561",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Story of Ruth, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56562,
  "title": "Story of Joseph",
  "artist": "Swanson, John August",
  "date": "2005",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-StoryofJoseph/full",
  "people": [
   "Joseph, the son of Jacob (Biblical figure)"
  ],
  "refs": [
   "Genesis 37:1-4, 12-28",
   "Genesis 45:3-11, 15"
  ],
  "days": [
   "Year C Epiphany 7th Sunday",
   "",
   "Year A Proper 14th Sunday",
   "Year A Proper 15th Sunday"
  ],
  "subjects": [
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56562",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Story of Joseph, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56567,
  "title": "The Flood",
  "artist": "Swanson, John August",
  "date": "1974",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Noah_BuildingTheArc/full",
  "people": [
   "Noah (Biblical figure)"
  ],
  "refs": [
   "Genesis 6:9-22; 7:24; 8:14-19",
   "Genesis 7:1-5, 11-18; 8:6-18; 9:8-13"
  ],
  "days": [
   "Year A Easter Vigil",
   "Year A Proper 4th Sunday",
   ""
  ],
  "subjects": [
   "Flood in Genesis",
   "Noahs Ark",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56567",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. The Flood, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56568,
  "title": "Rainbow",
  "artist": "Swanson, John August",
  "date": "1974",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Noah_TheRainbow/full",
  "people": [
   "Noah (Biblical figure)"
  ],
  "refs": [
   "Genesis 6:9-22; 7:24; 8:14-19",
   "Genesis 7:1-5, 11-18; 8:6-18; 9:8-13"
  ],
  "days": [
   "Year A Easter Vigil",
   "Year A Proper 4th Sunday",
   "",
   "Year B Lent 1st Sunday"
  ],
  "subjects": [
   "Noahs Ark",
   "Culture: Hispanic and/or Latino",
   "Rainbow",
   "Color"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56568",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Rainbow, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 56662,
  "title": "Healing of the Man Born Blind",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1307",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://upload.wikimedia.org/wikipedia/commons/8/80/Duccio_di_Buoninsegna_037.jpg",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Bartimaeus (Biblical figure)"
  ],
  "refs": [
   "Mark 10:46-52"
  ],
  "days": [
   "Year A Lent 4th Sunday",
   "Year B Proper 25th Sunday"
  ],
  "subjects": [
   "Faith",
   "Healing",
   "Miracles",
   "Blindness"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56662",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Healing of the Man Born Blind, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 56666,
  "title": "Icon of the Second Coming",
  "artist": null,
  "date": "ca. 1700",
  "where": "Private collection",
  "img": "https://act.library.vanderbilt.edu/download/Icon_second_coming234879d/full",
  "people": [],
  "refs": [
   "Hebrews 9:24-28"
  ],
  "days": [
   "Year B Proper 27th Sunday"
  ],
  "subjects": [
   "Second Coming"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56666",
  "licence": "Public domain",
  "attribution": "Icon of the Second Coming, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 56682,
  "title": "Christ Before Pilate Again",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell'Opera del Duomo, Florence, Italy",
  "img": "https://upload.wikimedia.org/wikipedia/commons/6/67/Duccio_di_Buoninsegna_-_Christ_Before_Pilate_Again_%28detail%29_-_WGA06806.jpg",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Pontius Pilate, 1st century"
  ],
  "refs": [
   "John 18:33-37"
  ],
  "days": [
   "Year B Reign of Christ"
  ],
  "subjects": [
   "Passion of Jesus Christ: Jesus before Pilate"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56682",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Christ Before Pilate Again, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 56778,
  "title": "Icon of Crucifixion",
  "artist": null,
  "date": "ca. 1560",
  "where": "Benaki Museum, Athens, Greece",
  "img": "https://act.library.vanderbilt.edu/download/Crucifixionqklenlkndl0i0kjnd28x/full",
  "people": [],
  "refs": [
   "Matthew 26:14-27:66",
   "Mark 14:1-15:47",
   "Luke 22:14-23:56"
  ],
  "days": [
   "Year A Liturgy of Pass",
   "Year B Liturgy of Pass",
   "Year C Liturgy of Pass",
   "Year C Epiphany 4thSunday"
  ],
  "subjects": [
   "Passion of Jesus Christ: Crucifixion of Jesus",
   "Prophets"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56778",
  "licence": "Public domain",
  "attribution": "Icon of Crucifixion, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 56896,
  "title": "Lydia of Thyatira",
  "artist": null,
  "date": "20th century",
  "where": "Akhisar, Turkey",
  "img": "https://act.library.vanderbilt.edu/download/24499073678_0c3d96130e_k/full",
  "people": [
   "Lydia (Biblical figure)"
  ],
  "refs": [
   "Acts 16:9-15"
  ],
  "days": [
   "Year C Easter 6th Sunday"
  ],
  "subjects": [
   "Hospitality",
   "Baptism"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/56896",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Lydia of Thyatira, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.flickr.com/photos/captspaulding/24499073678/ - CaptSpalding."
 },
 {
  "id": 57100,
  "title": "Martin Luther King, Jr.",
  "artist": "Latimore, Kelly",
  "date": "2019",
  "where": "St. Louis, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_5109/full",
  "people": [
   "King, Martin Luther, Jr., 1929-1968"
  ],
  "refs": [
   "Psalm 72:1-7, 18-19"
  ],
  "days": [
   "Year A Advent 2nd Sunday",
   ""
  ],
  "subjects": [
   "Justice",
   "Love",
   "Culture: Black",
   "Culture: African American"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57100",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Martin Luther King, Jr., from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57101,
  "title": "Frederick Douglass",
  "artist": "Latimore, Kelly",
  "date": "2014",
  "where": "Cincinnati, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_3878/full",
  "people": [
   "Douglass, Frederick, 1818-1895"
  ],
  "refs": [
   "Isaiah 11:1-10"
  ],
  "days": [
   "Year A Advent 2nd Sunday",
   ""
  ],
  "subjects": [
   "Justice",
   "Love",
   "Culture: Black",
   "Culture: African American"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57101",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Frederick Douglass, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57102,
  "title": "Nicholas Black Elk",
  "artist": "Latimore, Kelly",
  "date": "2019",
  "where": "St. Louis, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_4713/full",
  "people": [
   "Black Elk, Nicolas, 1863-1950"
  ],
  "refs": [
   "Psalm 72:1-7, 18-19"
  ],
  "days": [
   "Year A Advent 2nd Sunday",
   ""
  ],
  "subjects": [
   "Justice",
   "Nature",
   "Love",
   "Culture: Native American"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57102",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Nicholas Black Elk, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57104,
  "title": "Maya Angelou",
  "artist": "Latimore, Kelly",
  "date": "2017",
  "where": "St. Louis, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_3194/full",
  "people": [
   "Angelou, Maya, 1928-2014"
  ],
  "refs": [
   "Luke 1:46b-55"
  ],
  "days": [
   "Year A Advent 3rd Sunday",
   ""
  ],
  "subjects": [
   "Culture: Black",
   "Reading",
   "Culture: African American",
   "Joy",
   "Magnificat"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57104",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Maya Angelou, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57105,
  "title": "Sojourner Truth",
  "artist": "Latimore, Kelly",
  "date": "2018",
  "where": "Takoma, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_4383/full",
  "people": [
   "Truth, Sojourner, 1799-1883"
  ],
  "refs": [
   "Isaiah 35:1-10",
   "John 18:33-37"
  ],
  "days": [
   "Year A Advent 3rd Sunday",
   "",
   "Year B Reign of Christ",
   "Year A Epiphany 5th Sunday"
  ],
  "subjects": [
   "Justice",
   "Culture: Black",
   "Culture: African American",
   "Joy",
   "Liberty"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57105",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Sojourner Truth, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57106,
  "title": "Mary: Keep Watch",
  "artist": "Latimore, Kelly",
  "date": "2015",
  "where": "St. Louis, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_4954/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "Matthew 1:18-25"
  ],
  "days": [
   "Year A Advent 4th Sunday",
   "",
   "Year A Presentation of the Lord",
   "Year A Holy Name of Jesus",
   "Year B Holy Name of Jesus"
  ],
  "subjects": [
   "Madonna and Child",
   "Culture: Black"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57106",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Mary: Keep Watch, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57107,
  "title": "Simple Mary",
  "artist": "Latimore, Kelly",
  "date": "2011",
  "where": "Columbus, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_5680/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)"
  ],
  "refs": [
   "Matthew 1:18-25"
  ],
  "days": [
   "Year A Advent 4th Sunday"
  ],
  "subjects": [
   "Peace"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57107",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Simple Mary, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57108,
  "title": "Refugees: Holy Family",
  "artist": "Latimore, Kelly",
  "date": "2018",
  "where": "Cincinnati, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_4035/full",
  "people": [],
  "refs": [
   "Matthew 2:13-23"
  ],
  "days": [
   "Year A Christmas 1st Sunday"
  ],
  "subjects": [
   "Flight into Egypt",
   "Holy Family",
   "Refugees"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57108",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Refugees: Holy Family, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57109,
  "title": "Refugees: La Sagrada Familia",
  "artist": "Latimore, Kelly",
  "date": "2016",
  "where": "New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_2361/full",
  "people": [],
  "refs": [
   "Matthew 2:13-23"
  ],
  "days": [
   "Year A Christmas 1st Sunday",
   ""
  ],
  "subjects": [
   "Flight into Egypt",
   "Holy Family",
   "Culture: Hispanic and/or Latino",
   "Refugees"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57109",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Refugees: La Sagrada Familia, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57110,
  "title": "Fannie Lou Hamer",
  "artist": "Latimore, Kelly",
  "date": "2019",
  "where": "St. Louis, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_5297/full",
  "people": [
   "Hamer, Fannie Lou, 1917-1977"
  ],
  "refs": [
   "Amos 5:6-7, 10-15"
  ],
  "days": [
   "Year A Liturgy of Pass",
   "",
   "Year A Proper 11th Sunday",
   "Year B Ash Wednesday",
   "Year B Proper 23rd Sunday"
  ],
  "subjects": [
   "Justice",
   "Sacrifice",
   "Culture: Black",
   "Culture: African American"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57110",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Fannie Lou Hamer, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57111,
  "title": "Our Lady of Prompt Succor",
  "artist": "Latimore, Kelly",
  "date": "2018",
  "where": "New Orleans, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_4671/full",
  "people": [],
  "refs": [
   "Luke 2:(1-7), 8-20"
  ],
  "days": [
   "",
   "Year A Holy Name of Jesus"
  ],
  "subjects": [
   "Madonna and Child",
   "Culture: Black",
   "Comforter"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57111",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Our Lady of Prompt Succor, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57112,
  "title": "Mother of God: Protectress of the Oppressed",
  "artist": "Latimore, Kelly",
  "date": "2019",
  "where": "St. Louis, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_5407/full",
  "people": [],
  "refs": [
   "Galatians 4:4-7"
  ],
  "days": [
   "",
   "Year A Holy Name of Jesus",
   "Year A Epiphany 5th Sunday"
  ],
  "subjects": [
   "Madonna and Child",
   "Culture: Hispanic and/or Latino",
   "Oppressed",
   "Refugees"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57112",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Mother of God: Protectress of the Oppressed, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57114,
  "title": "Transfiguration",
  "artist": "Latimore, Kelly",
  "date": "2014",
  "where": "Glendale, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_5681/full",
  "people": [],
  "refs": [
   "Luke 21:25-36",
   "Matthew 17:1-9",
   "Mark 9:2-9"
  ],
  "days": [
   "Year C Advent 1st Sunday",
   "Year A Transfiguration Sunday",
   "Year B Transfiguration Sunday"
  ],
  "subjects": [
   "Transfiguration of Jesus",
   "Light"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57114",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Transfiguration, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57115,
  "title": "Mother Jones",
  "artist": "Latimore, Kelly",
  "date": "2015",
  "where": "Toledo, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_4363/full",
  "people": [
   "Jones, Mother, 1837-1930"
  ],
  "refs": [
   "Micah 6:1-8"
  ],
  "days": [
   "Year A Epiphany 4thSunday"
  ],
  "subjects": [
   "Charity",
   "Justice"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57115",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Mother Jones, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57116,
  "title": "Moses the Black",
  "artist": "Latimore, Kelly",
  "date": "2019",
  "where": "Kansas City, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_5072/full",
  "people": [
   "Moses the Black, 330-405"
  ],
  "refs": [],
  "days": [
   "Year A Proper 16th Sunday",
   "Year A Lent 1st Sunday",
   "Year A Proper 20th Sunday",
   "",
   "Year A Ash Wednesday"
  ],
  "subjects": [
   "Culture: Black",
   "Culture: Ethiopian"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57116",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Moses the Black, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57117,
  "title": "John Muir",
  "artist": "Latimore, Kelly",
  "date": "2011",
  "where": "St. Louis, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_3551/full",
  "people": [
   "Muir, John, 1838-1914"
  ],
  "refs": [],
  "days": [
   "Year A Lent 1st Sunday",
   "Year A Ash Wednesday"
  ],
  "subjects": [
   "Nature",
   "Stewardship"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57117",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. John Muir, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57118,
  "title": "Christ: Consider the Lilies",
  "artist": "Latimore, Kelly",
  "date": "2010",
  "where": "United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_3875/full",
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "Matthew 6:25-33",
   "Matthew 6:24-34"
  ],
  "days": [
   "Year B Thanksgiving Day",
   "Year A Epiphany 8th Sunday"
  ],
  "subjects": [
   "Flowers",
   "Sermon on the Mount",
   "Simple living"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57118",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Christ: Consider the Lilies, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57119,
  "title": "Cloud of Unknowing",
  "artist": "Latimore, Kelly",
  "date": "2010",
  "where": "St. Louis, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_4868/full",
  "people": [],
  "refs": [
   "Acts 17:22-31"
  ],
  "days": [
   "Year A Easter 6th Sunday"
  ],
  "subjects": [
   "Clouds",
   "Doubt"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57119",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Cloud of Unknowing, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57120,
  "title": "Roebuck \"Pops\" Staples",
  "artist": "Latimore, Kelly",
  "date": "2019",
  "where": "Chicago, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_4753/full",
  "people": [],
  "refs": [
   "Psalm 95"
  ],
  "days": [
   "",
   "Year A Lent 3rd Sunday"
  ],
  "subjects": [
   "Music",
   "Musicians",
   "Culture: Black",
   "Culture: African American",
   "Praise"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57120",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Roebuck \"Pops\" Staples, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57121,
  "title": "Good Shepherd",
  "artist": "Latimore, Kelly",
  "date": "2019",
  "where": "Good Shepherd Episcopal Church, Athens, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_5207/full",
  "people": [],
  "refs": [
   "Psalm 23",
   "John 10:11-18"
  ],
  "days": [
   "",
   "Year A Lent 4th Sunday",
   "Year B Easter 4th Sunday"
  ],
  "subjects": [
   "Good Shepherd",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57121",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Good Shepherd, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57122,
  "title": "Dorothy Day with Homeless Christ",
  "artist": "Latimore, Kelly",
  "date": "2015",
  "where": "New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_4437/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Day, Dorothy, 1897-1980"
  ],
  "refs": [
   "John 9:1-41"
  ],
  "days": [
   "Year A Lent 4th Sunday",
   "Year A Epiphany 4thSunday"
  ],
  "subjects": [
   "Hospitality",
   "Compassion",
   "Homelessness"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57122",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Dorothy Day with Homeless Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57123,
  "title": "Trinity",
  "artist": "Latimore, Kelly",
  "date": "2016",
  "where": "United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_2737/full",
  "people": [
   "Trinity"
  ],
  "refs": [
   "Matthew 28:16-20",
   "John 16:12-15",
   "Romans 15:4-13"
  ],
  "days": [
   "Year C Trinity Sunday",
   "Year A Trinity Sunday",
   "Year A Advent 2nd Sunday",
   "Year B Trinity Sunday"
  ],
  "subjects": [
   "Trinity"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57123",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Trinity, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57124,
  "title": "Christ: the Tekton",
  "artist": "Latimore, Kelly",
  "date": "2015",
  "where": "United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_5387/full",
  "people": [],
  "refs": [
   "Matthew 21:33-46",
   "Ephesians 2:11-22",
   "Acts 4:5-12"
  ],
  "days": [
   "Year A Proper 22nd Sunday",
   "Year B Proper 11th Sunday",
   "Year B Easter 4th Sunday"
  ],
  "subjects": [
   "Architect",
   "Building",
   "Cornerstone"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57124",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. Christ: the Tekton, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57125,
  "title": "St. Teresa of Avila",
  "artist": "Latimore, Kelly",
  "date": "2016",
  "where": "St. Paul's Episcopal Church, Gallipoli, United States",
  "img": "https://act.library.vanderbilt.edu/download/Latimore-IMG_2753/full",
  "people": [
   "Teresa of Avila, 1515-1582"
  ],
  "refs": [
   "Habakkuk 1:1-4; 2:1-4"
  ],
  "days": [
   "Year C Proper 26th Sunday",
   "Year C Proper 22nd Sunday"
  ],
  "subjects": [
   "Saints",
   "Holy Spirit"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57125",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Latimore, Kelly. St. Teresa of Avila, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Kelly Latimore Icons, https://kellylatimoreicons.com/."
 },
 {
  "id": 57182,
  "title": "Zacchaeus, detail from Entry into Jerusalem",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell'Opera del Duomo, Siena, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Ducciobvzlapk001/full",
  "people": [
   "Zacchaeus (Biblical figure)"
  ],
  "refs": [
   "Luke 19:1-10"
  ],
  "days": [
   "Year C Proper 26th Sunday"
  ],
  "subjects": [
   "Tax Collectors",
   "Outcast",
   "Rich",
   "Wealth",
   "Caring"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57182",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Zacchaeus, detail from Entry into Jerusalem, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57348,
  "title": "Tormenting of Christ",
  "artist": null,
  "date": "19th century",
  "where": "Brooklyn Museum, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/thornsmncvxjhgfadewq/full",
  "people": [],
  "refs": [
   "Matthew 26:14-27:66",
   "Mark 14:1-15:47",
   "Luke 22:14-23:56",
   "John 18:1-19:42"
  ],
  "days": [
   "Year A Liturgy of Pass",
   "Year B Liturgy of Pass",
   "Year C Liturgy of Pass",
   "Year A Good Friday",
   "",
   "Year B Good Friday",
   "Year C Good Friday"
  ],
  "subjects": [
   "Passion of Jesus Christ: Crowning with Thorns",
   "Passion of Jesus Christ: Mocking of Christ",
   "Culture: Ethiopian"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57348",
  "licence": "CC BY 3.0",
  "attribution": "Tormenting of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57360,
  "title": "Sealing of Christ’s Tomb",
  "artist": null,
  "date": "ca. 1850-1900",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/tomb422d4sg45xd0/full",
  "people": [
   "Pharisees (Biblical figures)"
  ],
  "refs": [
   "Matthew 27:57-66"
  ],
  "days": [
   "Year A Holy Saturday",
   "Year B Holy Saturday",
   "Year C Holy Saturday"
  ],
  "subjects": [
   "Tomb",
   "Passion of Jesus Christ: Burial of Jesus",
   "Passion of Jesus Christ: Entombment of Christ"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57360",
  "licence": "Public domain",
  "attribution": "Sealing of Christ’s Tomb, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57436,
  "title": "Icon of Christ Feeding the Multitude",
  "artist": null,
  "date": "20th century",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/feed4r786j0/full",
  "people": [],
  "refs": [
   "Matthew 14:13-21",
   "John 6:1-21"
  ],
  "days": [
   "Year A Proper 13th Sunday",
   "Year B Proper 12th Sunday"
  ],
  "subjects": [
   "Feeding the Multitude"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57436",
  "licence": "Public domain",
  "attribution": "Icon of Christ Feeding the Multitude, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57626,
  "title": "Job and His Daughters",
  "artist": null,
  "date": "5th century",
  "where": "Biblioteca Nazionale Vittorio Emanuele III, Naples, Italy",
  "img": "https://act.library.vanderbilt.edu/download/job389s321wxqz/full",
  "people": [
   "Job (Biblical figure)"
  ],
  "refs": [
   "Job 42:1-6, 10-17"
  ],
  "days": [
   "Year B Proper 25th Sunday"
  ],
  "subjects": [
   "Blessed",
   "Bounty",
   "Woman",
   "Prosperity"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57626",
  "licence": "Public domain",
  "attribution": "Job and His Daughters, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57758,
  "title": "Folds from Ethiopian Processional Icon",
  "artist": null,
  "date": "ca. 1450-1500",
  "where": "Walters Art Museum, Baltimore, United States",
  "img": "https://act.library.vanderbilt.edu/download/process329577096mfq/full",
  "people": [],
  "refs": [
   "Matthew 22:34-46"
  ],
  "days": [
   "Year A Proper 25th Sunday",
   ""
  ],
  "subjects": [
   "Love",
   "Culture: Ethiopian",
   "Neighbor"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/57758",
  "licence": "Public domain",
  "attribution": "Folds from Ethiopian Processional Icon, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58386,
  "title": "Raising of Lazarus",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "ca. 1310-1311",
  "where": "Kimbell Art Museum, Fort Worth, United States",
  "img": "https://act.library.vanderbilt.edu/download/raisinglazarus5ghut193/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Lazarus, of Bethany (Biblical figure)"
  ],
  "refs": [
   "John 11:1-45"
  ],
  "days": [
   "Year A Lent 5th Sunday"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Raising from the Dead",
   "Resurrection"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58386",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Raising of Lazarus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58389,
  "title": "Christ Taking Leave of the Apostles",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell'Opera del Duomo, Siena, Italy",
  "img": "https://upload.wikimedia.org/wikipedia/commons/4/45/Christ_Taking_Leave_of_the_Apostles.jpg",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Apostles (Biblical figures)"
  ],
  "refs": [
   "John 16:16-24"
  ],
  "days": [],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58389",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Christ Taking Leave of the Apostles, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58411,
  "title": "Pantocrator, God the Son, as the Creator of the Universe",
  "artist": null,
  "date": "ca. 1226-1234",
  "where": "Catedral de Toledo, Toledo, Spain",
  "img": "https://act.library.vanderbilt.edu/download/pantocrator4tg7uj8/full",
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "Colossians 1:1-14",
   "Colossians 1:11-20"
  ],
  "days": [
   "Year C Proper 10th Sunday",
   "Year C Reign of Christ"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58411",
  "licence": "Public domain",
  "attribution": "Pantocrator, God the Son, as the Creator of the Universe, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58465,
  "title": "Hospitality of Abraham",
  "artist": "Rublev, Andreĭ, Saint, -approximately 1430",
  "date": "ca. 1420",
  "where": "Tretyakov Gallery, Moscow, Russia",
  "img": "https://act.library.vanderbilt.edu/download/hospitalityabe298ght1y/full",
  "people": [
   "Angels (Biblical figures)"
  ],
  "refs": [
   "Genesis 18:1-15, (21:1-7)",
   "Genesis 18:1-10a"
  ],
  "days": [
   "Year C Trinity Sunday",
   "Year A Trinity Sunday",
   "Year B Trinity Sunday",
   "Year A Proper 6th Sunday",
   "Year C Proper 11th Sunday"
  ],
  "subjects": [
   "Angels",
   "Visual Commentary on Scripture",
   "Trinity"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58465",
  "licence": "Public domain",
  "attribution": "Rublev, Andreĭ, Saint, -approximately 1430. Hospitality of Abraham, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58475,
  "title": "Icon on the Triumph of Orthodoxy",
  "artist": null,
  "date": "ca. 1400",
  "where": "British Museum, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/triumphorthodoxy4912dfvc/full",
  "people": [],
  "refs": [
   "Exodus 20:1-17"
  ],
  "days": [
   "Year B Lent 3rd Sunday"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58475",
  "licence": "Public domain",
  "attribution": "Icon on the Triumph of Orthodoxy, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58575,
  "title": "Shepherds",
  "artist": "Swanson, John August",
  "date": "1985",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-Shepherds/full",
  "people": [
   "Angel (Biblical figure)",
   "Shepherds (Biblical figure)"
  ],
  "refs": [
   "Luke 2:(1-7), 8-20",
   "Luke 2:1-14, (15-20)"
  ],
  "days": [
   "Year A Nativity of the Lord Proper I",
   "",
   "Year B Nativity of the Lord Proper I",
   "Year C Nativity of the Lord Proper I",
   "Year A Holy Name of Jesus",
   "Year B Holy Name of Jesus",
   "Year C Holy Name of Jesus",
   "Year B Nativity of the Lord Proper II",
   "Year A Nativity of the Lord Proper II",
   "Year C Nativity of the Lord Proper II"
  ],
  "subjects": [
   "Animals",
   "Fire",
   "Sheep",
   "Culture: Hispanic and/or Latino",
   "Compassion"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58575",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Shepherds, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 58577,
  "title": "River",
  "artist": "Swanson, John August",
  "date": "1987",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/Swanson-River/full",
  "people": [],
  "refs": [
   "Mark 1:4-11",
   "Matthew 3:13-17",
   "Luke 3:15-17, 21-22",
   "Luke 3:1-6",
   "Luke 3:7-18"
  ],
  "days": [
   "Year A Baptism of the Lord",
   "Year B Baptism of the Lord",
   "Year C Baptism of the Lord",
   "Year C Advent 2nd Sunday",
   "Year C Advent 3rd Sunday",
   ""
  ],
  "subjects": [
   "Water",
   "Baptism of Christ",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58577",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. River, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 58578,
  "title": "Take Away the Stone",
  "artist": "Swanson, John August",
  "date": "2005",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/TakeAwaytheStone/full",
  "people": [
   "Lazarus, of Bethany (Biblical figure)"
  ],
  "refs": [
   "John 11:1-45",
   "John 11:32-44"
  ],
  "days": [
   "Year B All Saints Day",
   "Year A Lent 5th Sunday",
   ""
  ],
  "subjects": [
   "Raising from the Dead",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58578",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Take Away the Stone, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 58579,
  "title": "Washing of the Feet",
  "artist": "Swanson, John August",
  "date": "1999",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/WashingOfTheFeet/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Peter, the Apostle (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "refs": [
   "John 13:1-17, 31b-35"
  ],
  "days": [
   "Year A Maundy Thursday",
   "",
   "Year B Proper 24th Sunday"
  ],
  "subjects": [
   "Footwashing",
   "Jesus Washes Disciples Feet",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58579",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Washing of the Feet, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 58580,
  "title": "Washing of the Feet II",
  "artist": "Swanson, John August",
  "date": "2000",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/WashingOfTheFeetII/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Peter, the Apostle (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "refs": [
   "John 13:1-17, 31b-35"
  ],
  "days": [
   "Year A Maundy Thursday",
   ""
  ],
  "subjects": [
   "Footwashing",
   "Jesus Washes Disciples Feet",
   "Culture: Hispanic and/or Latino"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58580",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Washing of the Feet II, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 58581,
  "title": "Wedding Feast",
  "artist": "Swanson, John August",
  "date": "1996",
  "where": "Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/WeddingFeast/full",
  "people": [],
  "refs": [
   "John 2:1-11",
   "John 6:56-69"
  ],
  "days": [
   "Year C Epiphany 2nd Sunday",
   "Year B Proper 16th Sunday",
   ""
  ],
  "subjects": [
   "Marriage at Cana",
   "Miracles"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58581",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Swanson, John August. Wedding Feast, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Estate of John August Swanson, https://www.johnaugustswanson.com/."
 },
 {
  "id": 58757,
  "title": "Transfiguration",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://upload.wikimedia.org/wikipedia/commons/d/d2/Duccio_di_Buoninsegna_-_Transfiguration_-_WGA06780.jpg",
  "people": [
   "Moses (Biblical figure)",
   "Jesus Christ (Biblical figure)",
   "Elijah (Biblical figure)"
  ],
  "refs": [
   "Matthew 17:1-9",
   "Mark 9:2-9",
   "Luke 9:28-36, (37-43)"
  ],
  "days": [
   "Year A Transfiguration Sunday",
   "Year B Transfiguration Sunday",
   "Year C Transfiguration Sunday"
  ],
  "subjects": [
   "Transfiguration of Jesus"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58757",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Transfiguration, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58762,
  "title": "Disputation with the Doctors",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell'Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Duccio_di_Buoninsegna_Disputation_with_the_Doctors/full",
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "Luke 2:41-52"
  ],
  "days": [
   "Year C Christmas 1st Sunday"
  ],
  "subjects": [
   "Temple",
   "Childhood of Jesus",
   "Teaching"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58762",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Disputation with the Doctors, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58772,
  "title": "Entry into Jerusalem",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1311",
  "where": "Museo dell’Opera del Duomo (Siena, Italy), Siena, Italy",
  "img": "https://act.library.vanderbilt.edu/download/entryDuccio75g6ty2k/full",
  "people": [],
  "refs": [
   "Luke 19:28-40",
   "Matthew 21:1-11",
   "Mark 11:1-11",
   "John 12:12-16"
  ],
  "days": [
   "Year C Liturgy of Palms",
   "Year A Liturgy of Palms",
   "Year B Liturgy of Palms"
  ],
  "subjects": [
   "Entry into Jerusalem"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58772",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Entry into Jerusalem, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58774,
  "title": "Elijah",
  "artist": "Anonymous",
  "date": "18th century",
  "where": "Lebanon",
  "img": "https://act.library.vanderbilt.edu/download/elijahicon3720wtka/full",
  "people": [
   "Elijah (Biblical figure)"
  ],
  "refs": [],
  "days": [
   ""
  ],
  "subjects": [
   "Culture: Middle Eastern"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58774",
  "licence": "Public domain",
  "attribution": "Anonymous. Elijah, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58782,
  "title": "Great Deesis with Prophets",
  "artist": "Anonymous",
  "date": "16th century",
  "where": "Walters Art Museum, Baltimore, United States",
  "img": "https://act.library.vanderbilt.edu/download/deesis3928sdkb/full",
  "people": [
   "Moses (Biblical figure)",
   "Mary, the mother of Jesus (Biblical figure)",
   "Isaiah (Biblical figure)",
   "Jeremiah (Biblical figure)",
   "Jesus Christ (Biblical figure)",
   "David, King of Israel (Biblical figure)",
   "Solomon, King of Israel (Biblical figure)",
   "Peter, the Apostle (Biblical figure)",
   "Paul, the Apostle (Biblical figure)",
   "John, the Baptist (Biblical figure)",
   "Daniel (Biblical figure)",
   "Jacob (Biblical figure)",
   "Gideon (Biblical figure)",
   "Micah (Biblical figure)",
   "Zechariah (Biblical figure, Hebrew Bible)",
   "Habakkuk (Biblical figure)",
   "Jonah (Biblical figure)"
  ],
  "refs": [],
  "days": [
   ""
  ],
  "subjects": [
   "Culture: Russian"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58782",
  "licence": "Public domain",
  "attribution": "Anonymous. Great Deesis with Prophets, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58901,
  "title": "Christ Appears to the Apostles",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308",
  "where": "Museo dell’Opera del Duomo, Siena, Italy",
  "img": "https://upload.wikimedia.org/wikipedia/commons/3/33/Duccio_Maesta_detail2.jpg",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "refs": [
   "Luke 24:13-49"
  ],
  "days": [
   "Year A Resurrection of the Lord",
   "Year B Resurrection of the Lord",
   "Year B Easter 3rd Sunday"
  ],
  "subjects": [
   "Resurrection of Jesus"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/58901",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Christ Appears to the Apostles, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59393,
  "title": "Mosaic of Christ Pantocrator",
  "artist": null,
  "date": "521-547",
  "where": "S. Apollinare nuovo (Basilica : Ravenna, Italy), Ravenna, Italy",
  "img": "https://act.library.vanderbilt.edu/download/L36-Ravenna/full",
  "people": [],
  "refs": [],
  "days": [
   "Year A Nativity of the Lord Proper I"
  ],
  "subjects": [
   "Christ Pantocrator"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59393",
  "licence": "Public domain",
  "attribution": "Mosaic of Christ Pantocrator, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59642,
  "title": "Mary the Theotokos",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Theotokus-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "Psalm 8"
  ],
  "days": [
   "Year A New Year’s Day",
   "Year B New Year’s Day",
   "Year C New Year’s Day"
  ],
  "subjects": [
   "Love",
   "Maternal Love"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59642",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Mary the Theotokos, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59651,
  "title": "Mary the Universal Mother",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Universal%20Mother-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "John 14:1-14"
  ],
  "days": [
   "Year A Easter 5th Sunday"
  ],
  "subjects": [
   "Wisdom",
   "Forgiveness"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59651",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Mary the Universal Mother, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59652,
  "title": "Mary of Seven Sorrows",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/May%20Swords-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)"
  ],
  "refs": [
   "Luke 2:22-40"
  ],
  "days": [
   "Year C Presentation of the Lord",
   "Year A Presentation of the Lord",
   "Year B Presentation of the Lord"
  ],
  "subjects": [
   "Prayer",
   "Sorrow",
   "Climate change"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59652",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Mary of Seven Sorrows, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59653,
  "title": "Mary Enthroned with Christ",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Mary%20enthroned-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "Corinthians II, 4:3-6"
  ],
  "days": [
   "Year B Transfiguration Sunday"
  ],
  "subjects": [
   "Peace",
   "Teaching",
   "Light",
   "Eye of God"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59653",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Mary Enthroned with Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59654,
  "title": "Virgin of Guadalupe",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Guadelupe-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)"
  ],
  "refs": [],
  "days": [],
  "subjects": [
   "Prayer"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59654",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Virgin of Guadalupe, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.millericons.com/."
 },
 {
  "id": 59655,
  "title": "A Mother's Love Holds the World",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Mary%20Holds%20a%20World%20of%20Wisdom-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)"
  ],
  "refs": [
   "Psalm 24"
  ],
  "days": [
   "Year B Proper 10th Sunday",
   "Year B All Saints Day"
  ],
  "subjects": [
   "Wisdom",
   "World",
   "Climate change"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59655",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. A Mother's Love Holds the World, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.millericons.com/."
 },
 {
  "id": 59656,
  "title": "Mary of Three Hands",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Mary%20Three%20Hands-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [],
  "days": [],
  "subjects": [
   "Prayer"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59656",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Mary of Three Hands, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.millericons.com/."
 },
 {
  "id": 59657,
  "title": "Mary, the Rose without Thorns",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Mary,%20The%20Rose%20Without%20Thorns-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "John 14:1-14"
  ],
  "days": [
   "Year A Easter 5th Sunday"
  ],
  "subjects": [
   "Love",
   "Virgin Mother",
   "Beauty"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59657",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Mary, the Rose without Thorns, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59658,
  "title": "Mary of the Burning Bush",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Mary%20of%20the%20Burning%20Bush-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "Luke 1:26-38",
   "Psalm 40:1-11"
  ],
  "days": [
   "Year B Annunciation of the Lord",
   "Year A Annunciation of the Lord",
   "Year C Annunciation of the Lord"
  ],
  "subjects": [
   "Burning bush",
   "Love"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59658",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Mary of the Burning Bush, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59672,
  "title": "The Holy Trinity",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Holy%20Trinity-Miller/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "God (Biblical figure)"
  ],
  "refs": [
   "Genesis 18:1-15, (21:1-7)"
  ],
  "days": [
   "Year A Proper 6th Sunday"
  ],
  "subjects": [
   "Holy Spirit"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59672",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. The Holy Trinity, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59673,
  "title": "The Annunciation",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Annunciation-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Gabriel (archangel)"
  ],
  "refs": [
   "Luke 1:26-38"
  ],
  "days": [
   "Year B Annunciation of the Lord",
   "Year A Annunciation of the Lord",
   "Year C Annunciation of the Lord"
  ],
  "subjects": [
   "Annunciation to Mary",
   "Queen of Heaven"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59673",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. The Annunciation, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59674,
  "title": "The Nativity",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Nativity-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "Luke 2:(1-7), 8-20",
   "Luke 1:26-38",
   "Matthew 2:1-12",
   "Luke 2:1-14, (15-20)"
  ],
  "days": [
   "Year A Nativity of the Lord Proper I",
   "Year A Epiphany of the Lord",
   "Year B Epiphany of the Lord",
   "Year C Epiphany of the Lord",
   "Year B Nativity of the Lord Proper I",
   "Year C Nativity of the Lord Proper I",
   "Year B Annunciation of the Lord",
   "Year A Annunciation of the Lord",
   "Year C Annunciation of the Lord"
  ],
  "subjects": [
   "Nativity",
   "Love"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59674",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. The Nativity, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59675,
  "title": "John the Baptist",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/John%20the%20Baptist-Miller/full",
  "people": [
   "John, the Baptist (Biblical figure)"
  ],
  "refs": [
   "Matthew 3:1-12"
  ],
  "days": [
   "Year A Advent 2nd Sunday"
  ],
  "subjects": [
   "Hand of God",
   "Knowledge"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59675",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. John the Baptist, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59676,
  "title": "Wedding at Cana",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Wedding%20at%20Cana-Miller/full",
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "John 2:1-11"
  ],
  "days": [
   "Year C Epiphany 2nd Sunday"
  ],
  "subjects": [
   "Marriage at Cana"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59676",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Wedding at Cana, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59677,
  "title": "Peter Walking on Water",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Peter%20Walking%20on%20Water-Miller/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Peter, the Apostle (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "refs": [
   "Matthew 14:13-21"
  ],
  "days": [
   "Year A Proper 13th Sunday"
  ],
  "subjects": [
   "Faith",
   "Jesus Walks on Water"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59677",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Peter Walking on Water, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59678,
  "title": "Washing the Feet of the Disciples",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Washing%20Feet-Miller/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "refs": [
   "John 13:1-17, 31b-35"
  ],
  "days": [
   "Year A Maundy Thursday",
   "Year B Maundy Thursday",
   "Year C Maundy Thursday"
  ],
  "subjects": [
   "Agape meal",
   "Equality"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59678",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Washing the Feet of the Disciples, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59679,
  "title": "Transfiguration",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Transfiguration-Miller/full",
  "people": [
   "Moses (Biblical figure)",
   "Jesus Christ (Biblical figure)",
   "Peter, the Apostle (Biblical figure)",
   "John, the Apostle (Biblical figure)",
   "Elijah (Biblical figure)",
   "James the Elder, the Apostle (Biblical figure)"
  ],
  "refs": [
   "Mark 9:2-9"
  ],
  "days": [
   "Year B Lent 2nd Sunday",
   "Year B Transfiguration Sunday"
  ],
  "subjects": [
   "Transfiguration of Jesus"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59679",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Transfiguration, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59680,
  "title": "Pentecost",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Pentecost%201-Miller/full",
  "people": [
   "Disciples (Biblical figures)"
  ],
  "refs": [
   "Acts 2:1-21"
  ],
  "days": [
   "Year C Day of Pentecost",
   "Year A Day of Pentecost",
   "Year B Day of Pentecost"
  ],
  "subjects": [
   "Wisdom",
   "Holy Spirit",
   "Pentecost"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59680",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Pentecost, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59681,
  "title": "Pentecost (A Second Version)",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Pentecost%202-Miller/full",
  "people": [
   "Disciples (Biblical figures)"
  ],
  "refs": [
   "Acts 2:1-21"
  ],
  "days": [
   "Year C Day of Pentecost",
   "Year A Day of Pentecost",
   "Year B Day of Pentecost"
  ],
  "subjects": [
   "Wisdom",
   "Holy Spirit",
   "Pentecost"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59681",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Pentecost (A Second Version), from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59682,
  "title": "Holy Baptism",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Baptism-Miller/full",
  "people": [
   "Angels (Biblical figures)",
   "Jesus Christ (Biblical figure)",
   "John, the Baptist (Biblical figure)"
  ],
  "refs": [
   "Mark 1:4-11",
   "Matthew 3:13-17",
   "Luke 3:15-17, 21-22",
   "Peter I, 3:18-22"
  ],
  "days": [
   "Year A Baptism of the Lord",
   "Year B Baptism of the Lord",
   "Year C Baptism of the Lord",
   "Year B Lent 1st Sunday"
  ],
  "subjects": [
   "Baptism of Christ",
   "Baptism"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59682",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Holy Baptism, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59683,
  "title": "Extravagant Love",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Extravagant%20Love-Miller/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Woman Who Bathed Christs Feet with Tears (Biblical figure)"
  ],
  "refs": [
   "Matthew 26:14-27:66",
   "Mark 14:1-15:47",
   "Luke 7:36-8:3",
   "John 12:1-8"
  ],
  "days": [
   "Year A Liturgy of Pass",
   "Year B Liturgy of Pass",
   "Year C Lent 5th Sunday",
   "Year C Proper 6th Sunday"
  ],
  "subjects": [
   "Anointing of Jesus"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59683",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Extravagant Love, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59684,
  "title": "Doubting Thomas",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Doubting-Miller/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Thomas, the Apostle (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "refs": [
   "John 20:19-31"
  ],
  "days": [
   "Year A Easter 2nd Sunday",
   "Year B Easter 2nd Sunday",
   "Year C Easter 2nd Sunday"
  ],
  "subjects": [
   "Faith",
   "Doubt"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59684",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Doubting Thomas, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59685,
  "title": "Raising Tabitha",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Raising%20Tabitha-Miller/full",
  "people": [
   "Peter, the Apostle (Biblical figure)",
   "Tabitha (Biblical figure)"
  ],
  "refs": [
   "Acts 9:36-43"
  ],
  "days": [
   "Year C Easter 4th Sunday"
  ],
  "subjects": [
   "Raising from the Dead"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59685",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Raising Tabitha, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59686,
  "title": "Samaritan at the Well",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Samaritan%20Woman-Miller/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Samaritan Woman (Biblical figure)"
  ],
  "refs": [
   "John 4:5-42"
  ],
  "days": [
   "Year A Lent 3rd Sunday"
  ],
  "subjects": [
   "Love",
   "Well"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59686",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Samaritan at the Well, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59687,
  "title": "Jesus Casts Out a Demon",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Casting%20Out%20Demons-Miller/full",
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "refs": [
   "Luke 11:14-23"
  ],
  "days": [],
  "subjects": [
   "Demons"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59687",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Jesus Casts Out a Demon, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59688,
  "title": "First Apostle to the Apostles",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Apostle%20to%20the%20Apostles-Miller/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Mary Magdalene (Biblical figure)"
  ],
  "refs": [
   "John 20:1-18"
  ],
  "days": [
   "Year A Resurrection of the Lord",
   "Year B Resurrection of the Lord",
   "Year C Resurrection of the Lord"
  ],
  "subjects": [
   "Resurrection of Jesus",
   "Tree of Life"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59688",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. First Apostle to the Apostles, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 },
 {
  "id": 59763,
  "title": "Peter Walking on Water",
  "artist": "Miller, Mary Jane",
  "date": "2008",
  "where": "San Miguel de Allende, Guanajuato, Mexico",
  "img": "https://act.library.vanderbilt.edu/download/Peter%20Walking-2389hd-bw/full",
  "people": [
   "Jesus Christ (Biblical figure)",
   "Peter, the Apostle (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "refs": [
   "Matthew 14:13-21"
  ],
  "days": [
   "Year A Proper 14th Sunday"
  ],
  "subjects": [
   "Faith",
   "Jesus Walks on Water"
  ],
  "act": "https://act.library.vanderbilt.edu/artworks/59763",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Miller, Mary Jane. Peter Walking on Water, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Mary Jane Miller, https://www.millericons.com/."
 }
];
