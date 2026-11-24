/**
 * Art in the Christian Tradition — the curated artwork LIBRARY.
 *
 * GENERATED FILE. Do not edit by hand: run
 *   node scripts/fetch-act-catalogue.mjs
 * which re-harvests EVERY ACT work by the library's artists (the allowlist
 * in that script — owner-curated) and re-verifies rights per record: either
 * a Commons-verified free licence, or ACT's recorded artist grant of
 * non-commercial use with attribution (Phoebe is a non-profit; the required
 * attribution is printed on the closing slide). Records with neither were
 * dropped rather than assumed. A keyword nudity screen runs at harvest;
 * runtime deletions and icon toggles made in the admin art-library tool
 * live in act_overrides, NOT here, and survive regeneration.
 *
 * `img` points at ACT's own S3 host rather than a bundled asset — the
 * collection is far too large to ship in the binary, and their host serves
 * only full-size JPEGs. The image is fetched when the practice opens.
 *
 * `refs` are the passages ACT tags a work to; visioSelect crosses them
 * against the day's appointed lessons. Works with NO refs are library-only:
 * they can never be chosen as the day's Visio image, but the admin tool and
 * the icon toggle can surface them. `people` and `subjects` are ACT's own
 * tags — searchable metadata, shown in the admin tool.
 */

export type CatalogueArtwork = {
  /** ACT's own record id. */
  id: number;
  title: string;
  artist: string | null;
  date: string | null;
  where: string | null;
  img: string;
  refs: string[];
  days: string[];
  people: string[];
  subjects: string[];
  essay: string;
  act: string;
  /** The verified licence (or the artist's recorded grant), named on the closing slide. */
  licence: string;
  attribution: string;
};

export const ACT_COMMENTARY_CATALOGUE: CatalogueArtwork[] = [
 {
  "id": 46134,
  "title": "Christ Crowned with Thorns",
  "artist": "Van Dyck, Anthony, 1599-1641",
  "date": "1620",
  "where": "Museo del Prado, Madrid, Spain",
  "img": "https://act.library.vanderbilt.edu/download/Yorck_A_006/full",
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
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Passion of Jesus Christ: Crowning with Thorns"
  ],
  "essay": "https://thevcs.org/crowning-and-robing/christ-crowned",
  "act": "https://act.library.vanderbilt.edu/artworks/46134",
  "licence": "Public domain",
  "attribution": "Van Dyck, Anthony, 1599-1641. Christ Crowned with Thorns, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 46764,
  "title": "Birth of Christ",
  "artist": "La Tour, Georges du Mesnil de, 1593-1652",
  "date": "1645-1648",
  "where": "Museum of Fine Arts of Rennes, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/Georges_de_la_Tour_020/full",
  "refs": [
   "Ephesians 5:8-14",
   "Psalm 36:5-11"
  ],
  "days": [
   "Year A Nativity of the Lord Proper I",
   "Year A Lent 4th Sunday",
   "Year B Holy Monday",
   "Year B Nativity of the Lord Proper I",
   "Year C Nativity of the Lord Proper I"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)",
   "Anne (the mother of Mary, apocryphal)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Birth"
  ],
  "essay": "https://thevcs.org/children-light/choreography-light",
  "act": "https://act.library.vanderbilt.edu/artworks/46764",
  "licence": "Public domain",
  "attribution": "La Tour, Georges du Mesnil de, 1593-1652. Birth of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 46806,
  "title": "Woman at the Window",
  "artist": "Friedrich, Caspar David, 1774-1840",
  "date": "1822",
  "where": "Alte Nationalgalerie, Berlin, Germany",
  "img": "https://act.library.vanderbilt.edu/download/Caspar_David_Friedrich_018/full",
  "refs": [
   "Isaiah 5:1-7",
   "Psalm 62:5-12"
  ],
  "days": [
   "Year C Proper 15th Sunday",
   "Year A Proper 22nd Sunday",
   "Year B Epiphany 3rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Hope",
   "Visual Commentary on Scripture",
   "Woman",
   "Solitude"
  ],
  "essay": "https://thevcs.org/soul-desire/i-sought-him-whom-my-soul-loves?first=2131",
  "act": "https://act.library.vanderbilt.edu/artworks/46806",
  "licence": "Public domain",
  "attribution": "Friedrich, Caspar David, 1774-1840. Woman at the Window, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 47441,
  "title": "The Third of May",
  "artist": "Goya, Francisco, 1746-1828",
  "date": "1814",
  "where": "Museo del Prado, Madrid, Spain",
  "img": "https://act.library.vanderbilt.edu/download/Francisco_de_Goya_y_Lucientes_023/full",
  "refs": [
   "Ecclesiastes 3:1-13"
  ],
  "days": [
   "Year A New Year’s Day",
   "Year B New Year’s Day",
   "Year C New Year’s Day"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Violence",
   "Culture: Hispanic and/or Latino"
  ],
  "essay": "https://thevcs.org/everything-season/time-war?first=1466",
  "act": "https://act.library.vanderbilt.edu/artworks/47441",
  "licence": "Public domain",
  "attribution": "Goya, Francisco, 1746-1828. The Third of May, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 47774,
  "title": "Transfiguration",
  "artist": "Angelico, fra, approximately 1400-1455",
  "date": "1450",
  "where": "Museo Nazionale di San Marco, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Fra_Angelico_042/full",
  "refs": [
   "Matthew 17:1-9",
   "Mark 9:2-9",
   "Luke 9:28-36, (37-43)",
   "Mark 9:2-8"
  ],
  "days": [
   "Year A Transfiguration Sunday",
   "Year B Transfiguration Sunday",
   "Year C Transfiguration Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Transfiguration of Jesus",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/transfiguration",
  "act": "https://act.library.vanderbilt.edu/artworks/47774",
  "licence": "Public domain",
  "attribution": "Angelico, fra, approximately 1400-1455. Transfiguration, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 47778,
  "title": "Noli Me Tangere - \"Do not hold me.\"",
  "artist": "Angelico, fra, approximately 1400-1455",
  "date": "1450",
  "where": "Museo Nazionale di San Marco, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Fra_Angelico_039/full",
  "refs": [
   "John 20:1-18"
  ],
  "days": [
   "Year A Resurrection of the Lord",
   "Year B Resurrection of the Lord"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Mary Magdalene (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Noli me tangere"
  ],
  "essay": "https://thevcs.org/noli-me-tangere/making-all-things-new",
  "act": "https://act.library.vanderbilt.edu/artworks/47778",
  "licence": "Public domain",
  "attribution": "Angelico, fra, approximately 1400-1455. Noli Me Tangere - \"Do not hold me.\", from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 48047,
  "title": "Christ Expelling the Money Changers in the Temple",
  "artist": "Greco, 1541?-1614",
  "date": "1600",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/El_Greco_016/full",
  "refs": [
   "Matthew 21:12-16",
   "Mark 11:15-17",
   "Luke 19:45-46",
   "Kings I, 8:(1, 6, 10-11), 22-30, 41-43"
  ],
  "days": [
   "Year B Proper 16th Sunday",
   "Year B Lent 3rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Temple",
   "Visual Commentary on Scripture",
   "Money"
  ],
  "essay": "https://thevcs.org/dedication-temple/space-holy",
  "act": "https://act.library.vanderbilt.edu/artworks/48047",
  "licence": "Public domain",
  "attribution": "Greco, 1541?-1614. Christ Expelling the Money Changers in the Temple, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 48067,
  "title": "Judah and Tamar",
  "artist": "Vernet, Emile-Jean-Horace, 1789-1863",
  "date": "1840",
  "where": "Wallace Collection, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/Emile_Jean_Horace_Vernet_001/full",
  "refs": [
   "Genesis 38"
  ],
  "days": [],
  "people": [
   "Tamar (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/tamar/double-standards?first=6671",
  "act": "https://act.library.vanderbilt.edu/artworks/48067",
  "licence": "Public domain",
  "attribution": "Vernet, Emile-Jean-Horace, 1789-1863. Judah and Tamar, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49140,
  "title": "Christ in the House of Mary and Martha",
  "artist": "Velázquez, Diego, 1599-1660",
  "date": "1618",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/Diego_Velazquez_008/full",
  "refs": [
   "Luke 10:38-42"
  ],
  "days": [
   "Year C Proper 11th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Martha, of Bethany (Biblical figure)",
   "Mary, of Bethany (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/jesus-visits-martha-and-mary/marthas-shoes",
  "act": "https://act.library.vanderbilt.edu/artworks/49140",
  "licence": "Public domain",
  "attribution": "Velázquez, Diego, 1599-1660. Christ in the House of Mary and Martha, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49605,
  "title": "Amnon and Tamar",
  "artist": "Steen, Jan, 1626-1679",
  "date": "ca. 1661-1670",
  "where": "Wallraf-Richartz-Museum, Cologne, Germany",
  "img": "https://act.library.vanderbilt.edu/download/Jan_Steen_001/full",
  "refs": [
   "Samuel II, 13:1-22",
   "Samuel II, 13:1-19"
  ],
  "days": [],
  "people": [
   "Tamar (Biblical figure)",
   "Amnon (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Rape"
  ],
  "essay": "https://thevcs.org/tamar-and-amnon/testosterones-toy?first=2041",
  "act": "https://act.library.vanderbilt.edu/artworks/49605",
  "licence": "Public domain",
  "attribution": "Steen, Jan, 1626-1679. Amnon and Tamar, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49607,
  "title": "Christ with Mary and Martha",
  "artist": "Vermeer, Johannes, 1632-1675",
  "date": "1654",
  "where": "National Gallery of Scotland, Edinburgh, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/Jan_Vermeer_van_Delft_004/full",
  "refs": [
   "Luke 10:38-42"
  ],
  "days": [
   "Year C Proper 11th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Martha, of Bethany (Biblical figure)",
   "Mary, of Bethany (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/jesus-visits-martha-and-mary/sibling-harmony",
  "act": "https://act.library.vanderbilt.edu/artworks/49607",
  "licence": "Public domain",
  "attribution": "Vermeer, Johannes, 1632-1675. Christ with Mary and Martha, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 49955,
  "title": "Three Youths in the Fiery Furnace",
  "artist": null,
  "date": "3rd century/early 4th century",
  "where": "Catacomb of Priscilla, Rome, Italy",
  "img": "https://act.library.vanderbilt.edu/download/WK_Fiery_furnace_01/full",
  "refs": [
   "Daniel 3"
  ],
  "days": [],
  "people": [
   "Shadrach (Biblical figure)",
   "Meshach (Biblical figure)",
   "Abednego (Biblical figure)"
  ],
  "subjects": [
   "Martyrs",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/fiery-furnace/baptism-fire?first=4786",
  "act": "https://act.library.vanderbilt.edu/artworks/49955",
  "licence": "Public domain",
  "attribution": "Three Youths in the Fiery Furnace, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 50284,
  "title": "Where Do We Come From? What Are We? Where Are We Going?",
  "artist": "Gauguin, Paul, 1848-1903",
  "date": "1897-1898",
  "where": "Museum of Fine Arts, Boston, Boston, United States",
  "img": "https://act.library.vanderbilt.edu/download/MFA_36-270/full",
  "refs": [
   "Ecclesiastes 1:2, 12-14; 2:18-23"
  ],
  "days": [
   "Year C Proper 13th Sunday"
  ],
  "people": [
   "Qoheleth (Biblical figure)"
  ],
  "subjects": [
   "Wisdom",
   "Visual Commentary on Scripture",
   "Knowledge",
   "Mystery",
   "Sorrow"
  ],
  "essay": "https://thevcs.org/philosophy-pleasure-and-folly/personal-philosophy?first=2321",
  "act": "https://act.library.vanderbilt.edu/artworks/50284",
  "licence": "Public domain",
  "attribution": "Gauguin, Paul, 1848-1903. Where Do We Come From? What Are We? Where Are We Going?, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 51130,
  "title": "Moses Striking the Rock and Bringing Forth the Water",
  "artist": "Bachiacca, 1494-1557",
  "date": "1540-1545",
  "where": "National Gallery of Scotland, Edinburgh, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/Yorck_B_001/full",
  "refs": [
   "Exodus 17:1-7",
   "Numbers 20:2-13"
  ],
  "days": [
   "Year A Proper 21st Sunday"
  ],
  "people": [
   "Moses (Biblical figure)"
  ],
  "subjects": [
   "Water",
   "Visual Commentary on Scripture",
   "Rock",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/striking-rock/miracle-presence?first=5956",
  "act": "https://act.library.vanderbilt.edu/artworks/51130",
  "licence": "Public domain",
  "attribution": "Bachiacca, 1494-1557. Moses Striking the Rock and Bringing Forth the Water, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54125,
  "title": "Ecce Ancilla Domini! (Behold the Lord's Servant)",
  "artist": "Rossetti, Dante Gabriel, 1828-1882",
  "date": "1849-1850",
  "where": "Tate Britain, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/B_FourthSundayofAdvent/full",
  "refs": [
   "Luke 1:26-38"
  ],
  "days": [
   "Year B Advent 4th Sunday"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)"
  ],
  "subjects": [
   "Annunciation to Mary",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/annunciation/white-annunciation",
  "act": "https://act.library.vanderbilt.edu/artworks/54125",
  "licence": "Public domain",
  "attribution": "Rossetti, Dante Gabriel, 1828-1882. Ecce Ancilla Domini! (Behold the Lord's Servant), from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54223,
  "title": "The prophet Habakkuk",
  "artist": "Donatello, 1386?-1466",
  "date": "ca. 1425",
  "where": "Opera di S. Maria del Fiore (Florence, Italy). Museo, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/zuccone9320idn89/full",
  "refs": [
   "Habakkuk 1:1-4; 2:1-4"
  ],
  "days": [
   "Year C Proper 22nd Sunday"
  ],
  "people": [
   "Habakkuk (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/protest-faith/prophet-high?first=6226",
  "act": "https://act.library.vanderbilt.edu/artworks/54223",
  "licence": "CC BY-SA 4.0",
  "attribution": "Donatello, 1386?-1466. The prophet Habakkuk, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54429,
  "title": "San Clemente - \"Triumph of the Cross\" - mosaics in apse of 12th century church",
  "artist": null,
  "date": "12th century",
  "where": "Basilica of Saint Clement, Rome, Italy",
  "img": "https://act.library.vanderbilt.edu/download/L42-clemente/full",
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
  "people": [],
  "subjects": [
   "Hand of God",
   "Paradise",
   "Passion of Jesus Christ: Crucifixion of Jesus",
   "Church",
   "Dove",
   "Visual Commentary on Scripture",
   "Vine",
   "Sheep",
   "Lamb",
   "Tree of Life"
  ],
  "essay": "https://thevcs.org/thirsting-god/second-tree-life",
  "act": "https://act.library.vanderbilt.edu/artworks/54429",
  "licence": "Public domain",
  "attribution": "San Clemente - \"Triumph of the Cross\" - mosaics in apse of 12th century church, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54557,
  "title": "Mosaic from Kariye Camii showing Christ enthroned",
  "artist": "Anonymous",
  "date": "1315-1321",
  "where": "Kariye Museum (also known as Kariye Camii or Church of the Holy Savior of Chora), Istanbul, Turkey",
  "img": "https://act.library.vanderbilt.edu/download/Chora_Church_Constantinople_(6)34/full",
  "refs": [
   "John 14:1-14",
   "Peter I, 2:2-10"
  ],
  "days": [
   "Year A Easter 5th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Church",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/living-stone-and-chosen-people/built-spiritual-house",
  "act": "https://act.library.vanderbilt.edu/artworks/54557",
  "licence": "Public domain",
  "attribution": "Anonymous. Mosaic from Kariye Camii showing Christ enthroned, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54666,
  "title": "Prodigal Son",
  "artist": "Rembrandt Harmenszoon van Rijn, 1606-1669",
  "date": "1636",
  "where": "Metropolitan Museum of Art, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/prodigal-rembrandt4/full",
  "refs": [
   "Luke 15:1-3, 11b-32"
  ],
  "days": [
   "Year C Lent 4th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Forgiveness",
   "Parable of the Prodigal Son"
  ],
  "essay": "https://thevcs.org/lords-prayer/father-forgives-we-forgive",
  "act": "https://act.library.vanderbilt.edu/artworks/54666",
  "licence": "Public domain",
  "attribution": "Rembrandt Harmenszoon van Rijn, 1606-1669. Prodigal Son, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54707,
  "title": "Blinding of Samson, detail",
  "artist": "Rembrandt Harmenszoon van Rijn, 1606-1669",
  "date": "1636",
  "where": "Städel, Frankfurt am Main, Germany",
  "img": "https://act.library.vanderbilt.edu/download/samson-rembrandt/full",
  "refs": [
   "Judges 16:1-22"
  ],
  "days": [],
  "people": [
   "Samson (Biblical figure)",
   "Delilah (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/samson-and-delilah/grim-delight?first=1106",
  "act": "https://act.library.vanderbilt.edu/artworks/54707",
  "licence": "Public domain",
  "attribution": "Rembrandt Harmenszoon van Rijn, 1606-1669. Blinding of Samson, detail, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54731,
  "title": "Good Samaritan",
  "artist": "Rembrandt Harmenszoon van Rijn, 1606-1669",
  "date": "1633",
  "where": "Rijksmuseum Amsterdam, Amsterdam, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/good-rembrandt3/full",
  "refs": [
   "Luke 10:25-37"
  ],
  "days": [
   "Year C Proper 10th Sunday"
  ],
  "people": [],
  "subjects": [
   "Good Samaritan",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/good-samaritan/sht-happens",
  "act": "https://act.library.vanderbilt.edu/artworks/54731",
  "licence": "Public domain",
  "attribution": "Rembrandt Harmenszoon van Rijn, 1606-1669. Good Samaritan, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 54928,
  "title": "Saint Francis in the Desert",
  "artist": "Bellini, Giovanni, 1426?-1516",
  "date": "1480",
  "where": "Frick Collection, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/bellini-francis/full",
  "refs": [
   "Psalm 139:1-6, 13-18",
   "Philippians 4:1-9"
  ],
  "days": [
   "Year C Proper 18th Sunday",
   "Year A Proper 23rd Sunday"
  ],
  "people": [
   "Francis, of Assisi, 1182-1226"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Donkey",
   "Desert",
   "Joy",
   "Rejoicing"
  ],
  "essay": "https://thevcs.org/exhortation-attentiveness/rejoice-lord-always",
  "act": "https://act.library.vanderbilt.edu/artworks/54928",
  "licence": "Public domain",
  "attribution": "Bellini, Giovanni, 1426?-1516. Saint Francis in the Desert, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55038,
  "title": "Disciples John and Peter on their way to the tomb on Easter morning",
  "artist": "Burnand, Eugène, 1850-1921",
  "date": "1898",
  "where": "Musee d'Orsay, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/burnandjean/full",
  "refs": [
   "John 20:1-18",
   "Peter I, 1:3-9"
  ],
  "days": [
   "Year A Resurrection of the Lord",
   "Year B Resurrection of the Lord",
   "Year A Easter 2nd Sunday"
  ],
  "people": [
   "Peter, the Apostle (Biblical figure)",
   "John, the Apostle (Biblical figure)"
  ],
  "subjects": [
   "Easter",
   "Visual Commentary on Scripture",
   "Resurrection of Jesus",
   "Morning"
  ],
  "essay": "https://thevcs.org/where-angels-long-look",
  "act": "https://act.library.vanderbilt.edu/artworks/55038",
  "licence": "Public domain",
  "attribution": "Burnand, Eugène, 1850-1921. Disciples John and Peter on their way to the tomb on Easter morning, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55312,
  "title": "Anointing of David",
  "artist": null,
  "date": "10th century",
  "where": "Bibliothèque nationale de France, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/Paris_psaulter_gr139_fol3v/full",
  "refs": [
   "Samuel II, 5:1-5, 9-10",
   "Samuel I, 16:1-13"
  ],
  "days": [
   "Year B Proper 9th Sunday",
   "Year A Lent 4th Sunday"
  ],
  "people": [
   "Samuel (Biblical figure)",
   "David, King of Israel (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Anointing of David"
  ],
  "essay": "https://thevcs.org/anointing-david/sacred-rule",
  "act": "https://act.library.vanderbilt.edu/artworks/55312",
  "licence": "Public domain",
  "attribution": "Anointing of David, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55346,
  "title": "Sermon on the Mount",
  "artist": "Bruegel, Jan, 1568-1625",
  "date": "1598",
  "where": "Getty Center, United States",
  "img": "https://act.library.vanderbilt.edu/download/Sermon_on_the_Mount8/full",
  "refs": [
   "Matthew 5:1-12",
   "Luke 6:17-26"
  ],
  "days": [
   "Year A Epiphany 4thSunday",
   "Year C Epiphany 6th Sunday"
  ],
  "people": [],
  "subjects": [
   "Poor",
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Sermon on the Mount"
  ],
  "essay": "https://thevcs.org/sermon-mount/righteousness-heart?first=1676",
  "act": "https://act.library.vanderbilt.edu/artworks/55346",
  "licence": "Public domain",
  "attribution": "Bruegel, Jan, 1568-1625. Sermon on the Mount, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55366,
  "title": "Brow of the Hill Near Nazareth",
  "artist": "Tissot, James, 1836-1902",
  "date": "ca. 1886-1894",
  "where": "Brooklyn Museum, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/Brow_of_the_Hill/full",
  "refs": [
   "Luke 4:21-30"
  ],
  "days": [
   "Year C Epiphany 4thSunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/open-unexpected/brow-hill",
  "act": "https://act.library.vanderbilt.edu/artworks/55366",
  "licence": "Public domain",
  "attribution": "Tissot, James, 1836-1902. Brow of the Hill Near Nazareth, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55553,
  "title": "Eastern Orthodox icon of Jesus Christ as the True Vine",
  "artist": null,
  "date": "16th century",
  "where": "Byzantine and Christian Museum, Athens, Greece",
  "img": "https://act.library.vanderbilt.edu/download/Christ_the_True_Vin-icon/full",
  "refs": [
   "John 15:1-8",
   "Psalm 80:1-2, 8-19"
  ],
  "days": [
   "Year C Proper 15th Sunday",
   "Year B Easter 5th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Tree",
   "Visual Commentary on Scripture",
   "Vine"
  ],
  "essay": "https://thevcs.org/subversive-horticulture/cultivation",
  "act": "https://act.library.vanderbilt.edu/artworks/55553",
  "licence": "Public domain",
  "attribution": "Eastern Orthodox icon of Jesus Christ as the True Vine, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55613,
  "title": "Mount Horeb, Sinai",
  "artist": "Frith, Francis",
  "date": "1858",
  "where": "J. Paul Getty Museum, Los Angeles, United States",
  "img": "https://act.library.vanderbilt.edu/download/frith-horeb/full",
  "refs": [
   "Kings I, 19:1-18",
   "Exodus 19:2-8a"
  ],
  "days": [
   "Year C Proper 7th Sunday",
   "Year A Proper 6th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Mountain"
  ],
  "essay": "https://thevcs.org/sinai-calling/sinai-still",
  "act": "https://act.library.vanderbilt.edu/artworks/55613",
  "licence": "Public domain",
  "attribution": "Frith, Francis. Mount Horeb, Sinai, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55647,
  "title": "The Course of Empire. Desolation",
  "artist": "Cole, Thomas, 1801-1848",
  "date": "1836",
  "where": "New York Historical Society, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/Desolation_Thomas_Cole_1836/full",
  "refs": [
   "Jeremiah 4:11-12, 22-28",
   "Daniel 7:1-3, 15-18"
  ],
  "days": [
   "Year B All Saints Day",
   "Year C Proper 19th Sunday"
  ],
  "people": [],
  "subjects": [
   "Ruin",
   "Visual Commentary on Scripture",
   "Desolation"
  ],
  "essay": "https://thevcs.org/daniels-four-beasts/collapse?first=6471",
  "act": "https://act.library.vanderbilt.edu/artworks/55647",
  "licence": "Public domain",
  "attribution": "Cole, Thomas, 1801-1848. The Course of Empire. Desolation, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55695,
  "title": "Jeremiah lamenting the destruction of Jerusalem",
  "artist": "Rembrandt Harmenszoon van Rijn, 1606-1669",
  "date": "1630",
  "where": "Rijksmuseum Amsterdam, Amsterdam, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/Jeremiah-destruction-Jerusalem/full",
  "refs": [
   "Jeremiah 8:18-9:1",
   "Jeremiah 4:11-12, 22-28"
  ],
  "days": [
   "Year A Proper 17th Sunday",
   "Year C Proper 20th Sunday",
   "Year C Proper 19th Sunday"
  ],
  "people": [
   "Jeremiah (Biblical figure)"
  ],
  "subjects": [
   "Destruction",
   "Visual Commentary on Scripture",
   "Grief",
   "Lament"
  ],
  "essay": "https://thevcs.org/raising-standards/my-anguish-my-anguish?first=4261",
  "act": "https://act.library.vanderbilt.edu/artworks/55695",
  "licence": "Public domain",
  "attribution": "Rembrandt Harmenszoon van Rijn, 1606-1669. Jeremiah lamenting the destruction of Jerusalem, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55720,
  "title": "Rich Man and the Poor Lazarus",
  "artist": "Terbrugghen, Hendrik, 1588?-1629",
  "date": "1625",
  "where": "Centraal Museum, Utrecht, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/Hendrick_ter_Brugghen-rich-laz/full",
  "refs": [
   "Luke 16:19-31"
  ],
  "days": [
   "Year C Proper 21st Sunday"
  ],
  "people": [
   "Lazarus (of Luke 16:19-21, Biblical figure)"
  ],
  "subjects": [
   "Poor",
   "Visual Commentary on Scripture",
   "Poverty",
   "Rich",
   "Greed"
  ],
  "essay": "https://thevcs.org/reversal-fortunes/textured-story",
  "act": "https://act.library.vanderbilt.edu/artworks/55720",
  "licence": "Public domain",
  "attribution": "Terbrugghen, Hendrik, 1588?-1629. Rich Man and the Poor Lazarus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 55968,
  "title": "Israelites Gathering Manna",
  "artist": "Roberti, Ercole de', -1496",
  "date": "ca. 1490-1499",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/Ercole_de_Roberti_mann39572/full",
  "refs": [
   "Exodus 16:2-15"
  ],
  "days": [
   "Year A Proper 20th Sunday",
   "",
   "Year B Proper 13th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Culture: Black",
   "Manna"
  ],
  "essay": "https://thevcs.org/manna-desert/stage-journey",
  "act": "https://act.library.vanderbilt.edu/artworks/55968",
  "licence": "Public domain",
  "attribution": "Roberti, Ercole de', -1496. Israelites Gathering Manna, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 56665,
  "title": "Widow's Mite",
  "artist": "Tissot, James, 1836-1902",
  "date": "1886-1894",
  "where": "Brooklyn Museum, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/tissot-widow-2389479709830hd832/full",
  "refs": [
   "Mark 12:38-44",
   "Mark 12:41-44",
   "Luke 20:45-21:4"
  ],
  "days": [
   "Year C Proper 20th Sunday",
   "Year B Proper 27th Sunday"
  ],
  "people": [
   "Widow of the mite (Biblical figure)"
  ],
  "subjects": [
   "Generosity",
   "Visual Commentary on Scripture",
   "Poverty",
   "RCL Daily Reading",
   "Offering"
  ],
  "essay": "https://thevcs.org/widows-mite/all-she-had-left-give?first=5901",
  "act": "https://act.library.vanderbilt.edu/artworks/56665",
  "licence": "Public domain",
  "attribution": "Tissot, James, 1836-1902. Widow's Mite, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 56713,
  "title": "John the Baptist Preaching",
  "artist": "Ghirlandaio, Domenico, 1449-1494",
  "date": "ca. 1486-1490",
  "where": "Santa Maria Novella, Florence, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/preaching8219734js0-h5827/full",
  "refs": [
   "John 1:29-42",
   "Luke 3:7-18"
  ],
  "days": [
   "Year C Epiphany 2nd Sunday",
   "Year C Advent 3rd Sunday"
  ],
  "people": [
   "John, the Baptist (Biblical figure)"
  ],
  "subjects": [
   "Lamb of God",
   "Visual Commentary on Scripture",
   "Preaching"
  ],
  "essay": "https://thevcs.org/misidentifying-prophet/visual-hierarchies",
  "act": "https://act.library.vanderbilt.edu/artworks/56713",
  "licence": "Public domain",
  "attribution": "Ghirlandaio, Domenico, 1449-1494. John the Baptist Preaching, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 56885,
  "title": "Supper at Emmaus",
  "artist": "Caravaggio, Michelangelo Merisi da, 1573-1610",
  "date": "1601",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/supper410qwa/full",
  "refs": [
   "Luke 24:13-35",
   "Luke 24:13-49"
  ],
  "days": [
   "Year A Easter 3rd Sunday",
   "Year A Resurrection of the Lord",
   "Year B Resurrection of the Lord",
   "Year C Resurrection of the Lord"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "subjects": [
   "Emmaus: Supper",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/road-emmaus/simultaneity-and-surprise",
  "act": "https://act.library.vanderbilt.edu/artworks/56885",
  "licence": "Public domain",
  "attribution": "Caravaggio, Michelangelo Merisi da, 1573-1610. Supper at Emmaus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57260,
  "title": "Tribute Money",
  "artist": "Masaccio, 1401-1428",
  "date": "1424-1428",
  "where": "Brancacci Chapel, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/tribute89023jr87/full",
  "refs": [
   "Matthew 22:15-22",
   "Matthew 17:22-27"
  ],
  "days": [
   "Year A Proper 24th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Tribute Money"
  ],
  "essay": "https://thevcs.org/tribute-money/space-and-time?first=6601",
  "act": "https://act.library.vanderbilt.edu/artworks/57260",
  "licence": "Public domain",
  "attribution": "Masaccio, 1401-1428. Tribute Money, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57355,
  "title": "The Entombment of Christ",
  "artist": "Caravaggio, Michelangelo Merisi da, 1573-1610",
  "date": "ca. 1600-1604",
  "where": "Vatican Museums, Vatican City",
  "img": "https://act.library.vanderbilt.edu/download/entombbsw2796hfl02z/full",
  "refs": [
   "John 18:1-19:42"
  ],
  "days": [
   "Year A Good Friday",
   "Year B Good Friday",
   "Year C Good Friday"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)",
   "John, the Apostle (Biblical figure)",
   "Mary Magdalene (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Passion of Jesus Christ: Deposition of Christ"
  ],
  "essay": "https://thevcs.org/birth-church/descent-ascent",
  "act": "https://act.library.vanderbilt.edu/artworks/57355",
  "licence": "Public domain",
  "attribution": "Caravaggio, Michelangelo Merisi da, 1573-1610. The Entombment of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57425,
  "title": "Jacob's Ladder",
  "artist": "Blake, William, 1757-1827",
  "date": "1805",
  "where": "British Museum, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/Blake_jacobsladder2398dy/full",
  "refs": [
   "Genesis 28:10-19a"
  ],
  "days": [
   "Year A Proper 11th Sunday"
  ],
  "people": [
   "Jacob (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Ladder"
  ],
  "essay": "https://thevcs.org/jacobs-ladder/infinite-curls",
  "act": "https://act.library.vanderbilt.edu/artworks/57425",
  "licence": "Public domain",
  "attribution": "Blake, William, 1757-1827. Jacob's Ladder, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57722,
  "title": "Evil Dreams of Job",
  "artist": "Blake, William, 1757-1827",
  "date": "1825",
  "where": "William Blake Archive",
  "img": "https://act.library.vanderbilt.edu/download/Blake_Job_A1187d476fgjh5562/full",
  "refs": [
   "Job 7:14"
  ],
  "days": [],
  "people": [
   "Job (Biblical figure)",
   "God (Biblical figure)"
  ],
  "subjects": [
   "Serpent",
   "Vision",
   "Visual Commentary on Scripture",
   "Dreams",
   "Evil"
  ],
  "essay": "https://thevcs.org/opening-doors-perception/visions-night",
  "act": "https://act.library.vanderbilt.edu/artworks/57722",
  "licence": "Public domain",
  "attribution": "Blake, William, 1757-1827. Evil Dreams of Job, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57728,
  "title": "Vision of Christ",
  "artist": "Blake, William, 1757-1827",
  "date": "1825",
  "where": "William Blake Archive",
  "img": "https://act.library.vanderbilt.edu/download/Blake_Job_172782dfcj/full",
  "refs": [
   "Job 42:1-6, 10-17"
  ],
  "days": [
   "Year B Proper 25th Sunday"
  ],
  "people": [
   "Job (Biblical figure)",
   "God (Biblical figure)"
  ],
  "subjects": [
   "Vision",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/opening-doors-perception/now-my-eye-seeth-thee",
  "act": "https://act.library.vanderbilt.edu/artworks/57728",
  "licence": "Public domain",
  "attribution": "Blake, William, 1757-1827. Vision of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57729,
  "title": "Sacrifice of Job",
  "artist": "Blake, William, 1757-1827",
  "date": "1825",
  "where": "William Blake Archive",
  "img": "https://act.library.vanderbilt.edu/download/Blake_Job_182786fccxxaa/full",
  "refs": [
   "Job 42:1-6, 10-17",
   "Job 42:8-9"
  ],
  "days": [
   "Year B Proper 25th Sunday"
  ],
  "people": [
   "Job (Biblical figure)"
  ],
  "subjects": [
   "Prayer",
   "Sacrifice",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/opening-doors-perception/turning-captivity-job",
  "act": "https://act.library.vanderbilt.edu/artworks/57729",
  "licence": "Public domain",
  "attribution": "Blake, William, 1757-1827. Sacrifice of Job, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57953,
  "title": "Storm on the Sea of Galilee",
  "artist": "Rembrandt Harmenszoon van Rijn, 1606-1669",
  "date": "1633",
  "where": "Unknown",
  "img": "https://act.library.vanderbilt.edu/download/rembrandt9023r9gggyty6r54e/full",
  "refs": [
   "Mark 4:35-41",
   "Psalm 93"
  ],
  "days": [
   "Year A Ascension of the Lord",
   "Year B Ascension of the Lord",
   "Year C Ascension of the Lord",
   "Year B Proper 7th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "subjects": [
   "Boats",
   "Visual Commentary on Scripture",
   "Miracles",
   "Sea",
   "Storm"
  ],
  "essay": "https://thevcs.org/over-troubled-water/waters-rise?first=3046",
  "act": "https://act.library.vanderbilt.edu/artworks/57953",
  "licence": "Public domain",
  "attribution": "Rembrandt Harmenszoon van Rijn, 1606-1669. Storm on the Sea of Galilee, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 57962,
  "title": "Heals the Woman with a Hemorrhage",
  "artist": null,
  "date": "6th century",
  "where": "Basilica of Sant'Apollinare Nuovo, Ravenna, Italy",
  "img": "https://act.library.vanderbilt.edu/download/woman2389yrgiuyg16f/full",
  "refs": [
   "Matthew 9:20-22",
   "Mark 5:21-43",
   "Luke 8:43-47"
  ],
  "days": [
   "Year B Proper 8th Sunday"
  ],
  "people": [
   "Woman who touched the cloak of Jesus (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Healing",
   "Miracles"
  ],
  "essay": "https://thevcs.org/woman-issue-blood/i-will-seek-your-face",
  "act": "https://act.library.vanderbilt.edu/artworks/57962",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Heals the Woman with a Hemorrhage, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.flickr.com/photos/damiavos/14125575880."
 },
 {
  "id": 58171,
  "title": "Good Samaritan",
  "artist": "Bassano, Jacopo, approximately 1518-1592",
  "date": "ca. 1562-1563",
  "where": "National Gallery (Great Britain), Westminster, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/good3562456d3fd/full",
  "refs": [
   "Luke 10:25-37"
  ],
  "days": [
   "Year C Proper 10th Sunday"
  ],
  "people": [],
  "subjects": [
   "Good Samaritan",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/good-samaritan/go-and-do-likewise",
  "act": "https://act.library.vanderbilt.edu/artworks/58171",
  "licence": "Public domain",
  "attribution": "Bassano, Jacopo, approximately 1518-1592. Good Samaritan, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58179,
  "title": "Flight by Night",
  "artist": "Tanner, Henry Ossawa, 1859-1937",
  "date": "1923",
  "where": "Metropolitan Museum of Art, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/Ossawa_Tanner_Henry_Flight_into_Egypt/full",
  "refs": [
   "Matthew 2:13-23"
  ],
  "days": [
   "Year A Christmas 1st Sunday"
  ],
  "people": [],
  "subjects": [
   "Flight into Egypt",
   "Visual Commentary on Scripture",
   "Night",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/flight-egypt/flight-night",
  "act": "https://act.library.vanderbilt.edu/artworks/58179",
  "licence": "Public domain",
  "attribution": "Tanner, Henry Ossawa, 1859-1937. Flight by Night, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58310,
  "title": "St Joseph and the Christ Child",
  "artist": "Greco, 1541?-1614",
  "date": "ca. 1600",
  "where": "Museum of Santa Cruz, Toledo, Spain",
  "img": "https://act.library.vanderbilt.edu/download/joseph23289h387h73sg276f6/full",
  "refs": [
   "Matthew 2:13-23"
  ],
  "days": [
   "Year A Christmas 1st Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Joseph, the husband of Mary (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Childhood of Jesus",
   "Fatherhood"
  ],
  "essay": "https://thevcs.org/return-egypt/shepherding-good-shepherd/",
  "act": "https://act.library.vanderbilt.edu/artworks/58310",
  "licence": "Public domain",
  "attribution": "Greco, 1541?-1614. St Joseph and the Christ Child, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58311,
  "title": "Massacre of the Innocents",
  "artist": "Poussin, Nicolas, 1594?-1665",
  "date": "ca. 1632-1637",
  "where": "Musée Condé, Chantilly, France",
  "img": "https://act.library.vanderbilt.edu/download/poussin3e37eg67eg63fxp1/full",
  "refs": [
   "Matthew 2:13-23"
  ],
  "days": [
   "Year A Christmas 1st Sunday"
  ],
  "people": [],
  "subjects": [
   "Massacre of the Innocents",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/massacre-innocents/tragedy-and-nobility/",
  "act": "https://act.library.vanderbilt.edu/artworks/58311",
  "licence": "Public domain",
  "attribution": "Poussin, Nicolas, 1594?-1665. Massacre of the Innocents, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58320,
  "title": "Sermon on the Mount",
  "artist": "Rosselli, Cosimo, 1439-1507",
  "date": "1481-1482",
  "where": "Sistine Chapel, Vatican City",
  "img": "https://act.library.vanderbilt.edu/download/sermon960578gf4e12/full",
  "refs": [
   "Matthew 5:1-12",
   "Matthew 7:21-29"
  ],
  "days": [
   "Year A Epiphany 4thSunday",
   "Year A Epiphany 9th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Teaching",
   "Healing",
   "Sermon on the Mount"
  ],
  "essay": "https://thevcs.org/sermon-mount/teaching-action",
  "act": "https://act.library.vanderbilt.edu/artworks/58320",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Rosselli, Cosimo, 1439-1507. Sermon on the Mount, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.flickr.com/photos/snarfel/4287572119."
 },
 {
  "id": 58321,
  "title": "Sermon on the Mount",
  "artist": "Angelico, fra, approximately 1400-1455",
  "date": "ca. 1442",
  "where": "Museo Nazionale di San Marco, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Fra_Angelico_Sermon_on_the_Mount%20(1)/full",
  "refs": [
   "Matthew 5:1-12",
   "Matthew 7:21-29"
  ],
  "days": [
   "Year A Epiphany 4thSunday",
   "Year A Epiphany 9th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Teaching",
   "Sermon on the Mount"
  ],
  "essay": "https://thevcs.org/sermon-mount/summit-law",
  "act": "https://act.library.vanderbilt.edu/artworks/58321",
  "licence": "Public domain",
  "attribution": "Angelico, fra, approximately 1400-1455. Sermon on the Mount, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58322,
  "title": "Annunciation, Gabriel",
  "artist": null,
  "date": "ca. 1151",
  "where": "Church of Santa Maria dell'Ammiraglio, Palermo, Italy",
  "img": "https://act.library.vanderbilt.edu/download/annun-gab4389jsd67548/full",
  "refs": [
   "Luke 1:26-38",
   "Luke 11:1-13"
  ],
  "days": [
   "Year B Advent 4th Sunday",
   "Year C Proper 12th Sunday"
  ],
  "people": [],
  "subjects": [
   "Annunciation to Mary",
   "Visual Commentary on Scripture",
   "Lords Prayer"
  ],
  "essay": "https://thevcs.org/lords-prayer/virgin-prays-thy-will-be-done",
  "act": "https://act.library.vanderbilt.edu/artworks/58322",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Annunciation, Gabriel, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.flickr.com/photos/overton_cat/29194939633."
 },
 {
  "id": 58323,
  "title": "Bible of the Poor",
  "artist": null,
  "date": "1450-1465",
  "where": "Cleveland Museum of Art, Cleveland, United States",
  "img": "https://act.library.vanderbilt.edu/download/biblia3897fbg25z0/full",
  "refs": [
   "Matthew 4:1-11",
   "Luke 11:1-13",
   "Luke 4:1-13"
  ],
  "days": [
   "Year A Lent 1st Sunday",
   "Year C Proper 12th Sunday",
   "Year C Lent 1st Sunday"
  ],
  "people": [],
  "subjects": [
   "Temptation of Christ",
   "Visual Commentary on Scripture",
   "Lords Prayer"
  ],
  "essay": "https://thevcs.org/lords-prayer/tempted-satan-and-delivered-through-christ",
  "act": "https://act.library.vanderbilt.edu/artworks/58323",
  "licence": "CC0",
  "attribution": "Bible of the Poor, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58325,
  "title": "Christ and the Woman with the Issue of Blood",
  "artist": null,
  "date": "4th century",
  "where": "Catacombs of Saints Marcellinus and Peter, Rome, Italy",
  "img": "https://act.library.vanderbilt.edu/download/woman478fh65f67g6y/full",
  "refs": [
   "Matthew 9:20-22",
   "Mark 5:21-43",
   "Luke 8:43-47"
  ],
  "days": [
   "Year B Proper 8th Sunday"
  ],
  "people": [
   "Woman who touched the cloak of Jesus (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Healing"
  ],
  "essay": "https://thevcs.org/woman-issue-blood/wide-eyed-wonder",
  "act": "https://act.library.vanderbilt.edu/artworks/58325",
  "licence": "Public domain",
  "attribution": "Christ and the Woman with the Issue of Blood, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58326,
  "title": "Adoration of the Holy Name of Jesus",
  "artist": "Greco, 1541?-1614",
  "date": "ca. 1577-1579",
  "where": "El Escorial, San Lorenzo de El Escorial, Spain",
  "img": "https://act.library.vanderbilt.edu/download/El_Greco_056-3njc78u2hbc/full",
  "refs": [],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Salvation"
  ],
  "essay": "https://thevcs.org/sign-jonah/name-salvation",
  "act": "https://act.library.vanderbilt.edu/artworks/58326",
  "licence": "Public domain",
  "attribution": "Greco, 1541?-1614. Adoration of the Holy Name of Jesus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58327,
  "title": "The Sower III (version 2)",
  "artist": "Gogh, Vincent van, 1853-1890",
  "date": "1888",
  "where": "Van Gogh Museum, Amsterdam, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/sower-gogh39uh23erf/full",
  "refs": [
   "Mark 4:1-11",
   "Luke 8:4-15",
   "Matthew 13:1-9, 18-23"
  ],
  "days": [
   "Year B Proper 6th Sunday",
   "Year A Proper 10th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Sowing seed"
  ],
  "essay": "https://thevcs.org/parable-sower/there-went-out-sower-sow",
  "act": "https://act.library.vanderbilt.edu/artworks/58327",
  "licence": "Public domain",
  "attribution": "Gogh, Vincent van, 1853-1890. The Sower III (version 2), from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58328,
  "title": "There Will Be No Miracles Here",
  "artist": "Coley, Nathan, 1967-",
  "date": "2007-2009",
  "where": "Scottish National Gallery of Modern Art, Edinburgh, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/miracles36d6t/full",
  "refs": [
   "Mark 6:1-13",
   "Luke 4:21-30"
  ],
  "days": [
   "Year B Proper 9th Sunday",
   "Year C Epiphany 4thSunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Miracles"
  ],
  "essay": "https://thevcs.org/open-unexpected/there-will-be-no-miracles-here",
  "act": "https://act.library.vanderbilt.edu/artworks/58328",
  "licence": "CC BY-SA 4.0",
  "attribution": "Coley, Nathan, 1967-. There Will Be No Miracles Here, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58329,
  "title": "Entry into Jerusalem",
  "artist": "T'oros Roslin, active 13th century",
  "date": "1262",
  "where": "Walters Art Museum, Baltimore, United States",
  "img": "https://act.library.vanderbilt.edu/download/entry-toros893uhif/full",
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
  "people": [],
  "subjects": [
   "Entry into Jerusalem",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/christs-triumphal-entry/image-and-prophecy",
  "act": "https://act.library.vanderbilt.edu/artworks/58329",
  "licence": "CC0",
  "attribution": "T'oros Roslin, active 13th century. Entry into Jerusalem, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58331,
  "title": "Wise Virgins",
  "artist": "Küng, Erhart, approximately 1420-1507",
  "date": "ca. 1460-1481",
  "where": "Bern Minster, Bern, Switzerland",
  "img": "https://act.library.vanderbilt.edu/download/virgins287g301mz0/full",
  "refs": [
   "Matthew 25:1-13"
  ],
  "days": [
   "Year A Proper 27th Sunday"
  ],
  "people": [],
  "subjects": [
   "Wise and Foolish Virgins",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/wise-and-foolish-maidens/heart-it-all",
  "act": "https://act.library.vanderbilt.edu/artworks/58331",
  "licence": "CC BY 3.0",
  "attribution": "Küng, Erhart, approximately 1420-1507. Wise Virgins, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58332,
  "title": "Allegory of Mercy",
  "artist": null,
  "date": "1342-1352",
  "where": "Bigallo Museum, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Madonna_miseri3289yd76t/full",
  "refs": [
   "Matthew 25:31-46"
  ],
  "days": [
   "Year A Reign of Christ"
  ],
  "people": [],
  "subjects": [
   "Mercy",
   "Visual Commentary on Scripture",
   "Works of Mercy"
  ],
  "essay": "https://thevcs.org/sheep-and-goats/what-you-give-what-you-get",
  "act": "https://act.library.vanderbilt.edu/artworks/58332",
  "licence": "Public domain",
  "attribution": "Allegory of Mercy, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58334,
  "title": "Institution of the Eucharist",
  "artist": "Roberti, Ercole de', -1496",
  "date": "ca. 1490-1499",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/euchar9028got98238w976e/full",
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
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Passion of Jesus Christ: Last Supper"
  ],
  "essay": "https://thevcs.org/last-supper/last-supper",
  "act": "https://act.library.vanderbilt.edu/artworks/58334",
  "licence": "Public domain",
  "attribution": "Roberti, Ercole de', -1496. Institution of the Eucharist, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58354,
  "title": "Annunciation, Mary",
  "artist": null,
  "date": "ca. 1151",
  "where": "Palatine Chapel, Palermo, Italy",
  "img": "https://act.library.vanderbilt.edu/download/annun-mary2398e6trds/full",
  "refs": [
   "Luke 1:26-38",
   "Luke 11:1-13"
  ],
  "days": [
   "Year B Advent 4th Sunday",
   "Year C Proper 12th Sunday"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)"
  ],
  "subjects": [
   "Annunciation to Mary",
   "Visual Commentary on Scripture",
   "Lords Prayer"
  ],
  "essay": "https://thevcs.org/lords-prayer/virgin-prays-thy-will-be-done",
  "act": "https://act.library.vanderbilt.edu/artworks/58354",
  "licence": "CC BY 2.0",
  "attribution": "Annunciation, Mary, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58355,
  "title": "Christ Bound and Crowned with Thorns",
  "artist": "Solario, Andrea, approximately 1465-approximately 1520",
  "date": "ca. 1509",
  "where": "Philadelphia Museum of Art, Philadelphia, United States",
  "img": "https://act.library.vanderbilt.edu/download/thorns2398ygty65tr/full",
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
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Passion of Jesus Christ",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/crowning-and-robing/christ-bound",
  "act": "https://act.library.vanderbilt.edu/artworks/58355",
  "licence": "Public domain",
  "attribution": "Solario, Andrea, approximately 1465-approximately 1520. Christ Bound and Crowned with Thorns, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58356,
  "title": "Crucifixion",
  "artist": "Mantegna, Andrea, 1431-1506",
  "date": "1457-1459",
  "where": "Louvre, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/mantegna28hu73ftvgs89ygtyfcf/full",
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
  "people": [],
  "subjects": [
   "Passion of Jesus Christ: Crucifixion of Jesus",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/casting-lots/die-cast",
  "act": "https://act.library.vanderbilt.edu/artworks/58356",
  "licence": "Public domain",
  "attribution": "Mantegna, Andrea, 1431-1506. Crucifixion, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58357,
  "title": "Passion and Crucifixion of Christ",
  "artist": "Luini, Bernardino, 1475?-1533?",
  "date": "1529",
  "where": "Church of Santa Maria degli Angeli, Lugano, Switzerland",
  "img": "https://act.library.vanderbilt.edu/download/luini39ijg782g76gvhj/full",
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
   "Year A Good Friday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/casting-lots/opposite-charity",
  "act": "https://act.library.vanderbilt.edu/artworks/58357",
  "licence": "Public domain",
  "attribution": "Luini, Bernardino, 1475?-1533?. Passion and Crucifixion of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58358,
  "title": "Lamentation over the Dead Christ",
  "artist": "Mantegna, Andrea, 1431-1506",
  "date": "ca. 1483",
  "where": "Pinacoteca di Brera, Milan, Italy",
  "img": "https://act.library.vanderbilt.edu/download/dead98jnge78tg/full",
  "refs": [
   "Matthew 27:57-66",
   "Mark 15:1-39, (40-47)",
   "John 19:38-42"
  ],
  "days": [
   "Year B Liturgy of Pass",
   "Year A Holy Saturday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Passion of Jesus Christ: Burial of Jesus"
  ],
  "essay": "https://thevcs.org/burial-christ/burial-christ",
  "act": "https://act.library.vanderbilt.edu/artworks/58358",
  "licence": "Public domain",
  "attribution": "Mantegna, Andrea, 1431-1506. Lamentation over the Dead Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58359,
  "title": "Entombment (or Christ being carried to his Tomb)",
  "artist": "Michelangelo Buonarroti, 1475-1564",
  "date": "ca. 1500-1501",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/michel3987tgyr5ft/full",
  "refs": [
   "Matthew 27:57-66",
   "John 19:38-42"
  ],
  "days": [
   "Year A Holy Saturday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Passion of Jesus Christ: Entombment of Christ"
  ],
  "essay": "https://thevcs.org/burial-christ/burial-christ",
  "act": "https://act.library.vanderbilt.edu/artworks/58359",
  "licence": "Public domain",
  "attribution": "Michelangelo Buonarroti, 1475-1564. Entombment (or Christ being carried to his Tomb), from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58360,
  "title": "St. Sisoes at the Tomb of Alexander of Macedon",
  "artist": null,
  "date": "1500-1599",
  "where": "Varlaam Monastery, Meteora, Greece",
  "img": "https://act.library.vanderbilt.edu/download/Varlaam52398hundyu78utgy/full",
  "refs": [
   "Mark 9:38-50"
  ],
  "days": [
   "Year B Proper 21st Sunday",
   "Year B Proper 28th Sunday"
  ],
  "people": [],
  "subjects": [
   "Death",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/road-oblivion/i-cannot-believe-my-eyes",
  "act": "https://act.library.vanderbilt.edu/artworks/58360",
  "licence": "Public domain",
  "attribution": "St. Sisoes at the Tomb of Alexander of Macedon, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58361,
  "title": "New Harmony",
  "artist": "Klee, Paul, 1879-1940",
  "date": "1936",
  "where": "Solomon R. Guggenheim Museum, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/klee98932hu67tf34r5f4/full",
  "refs": [
   "Mark 10:17-31"
  ],
  "days": [
   "Year B Proper 23rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Generosity",
   "Visual Commentary on Scripture",
   "Repentance"
  ],
  "essay": "https://thevcs.org/rich-young-man/hearing-colours-newly-arranged",
  "act": "https://act.library.vanderbilt.edu/artworks/58361",
  "licence": "Public domain",
  "attribution": "Klee, Paul, 1879-1940. New Harmony, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58362,
  "title": "Composite Camel with Attendant",
  "artist": null,
  "date": "ca. 1550-1575",
  "where": "Metropolitan Museum of Art, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/camel54908urfiu82t5/full",
  "refs": [
   "Mark 10:17-31"
  ],
  "days": [
   "Year B Proper 23rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Wealth"
  ],
  "essay": "https://thevcs.org/rich-young-man/visualizing-impossibility",
  "act": "https://act.library.vanderbilt.edu/artworks/58362",
  "licence": "CC0",
  "attribution": "Composite Camel with Attendant, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58363,
  "title": "Annunciation with St. Margaret and St. Ansanus",
  "artist": "Martini, Simone, 1283-1344, Lippo Memmi",
  "date": "1333",
  "where": "Uffizi Gallery, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/martini32897gh56trgf/full",
  "refs": [
   "Luke 1:26-38"
  ],
  "days": [
   "Year B Advent 4th Sunday",
   "Year C Day of Pentecost"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Gabriel (archangel)"
  ],
  "subjects": [
   "Annunciation to Mary",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/annunciation/angels-greeting",
  "act": "https://act.library.vanderbilt.edu/artworks/58363",
  "licence": "Public domain",
  "attribution": "Martini, Simone, 1283-1344, Lippo Memmi. Annunciation with St. Margaret and St. Ansanus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58364,
  "title": "Annunciation",
  "artist": "Lippi, Filippo, approximately 1406-1469",
  "date": "ca. 1450-1453",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/lippi398hubd78ytg/full",
  "refs": [
   "Luke 1:26-38"
  ],
  "days": [
   "Year B Advent 4th Sunday"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Gabriel (archangel)"
  ],
  "subjects": [
   "Annunciation to Mary",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/annunciation/openings",
  "act": "https://act.library.vanderbilt.edu/artworks/58364",
  "licence": "Public domain",
  "attribution": "Lippi, Filippo, approximately 1406-1469. Annunciation, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58365,
  "title": "Visitation",
  "artist": "Pontormo, Jacopo da, 1494-1556",
  "date": "1514-1516",
  "where": "Santissima Annunziata (Florence), Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/visit2389328987fbhj476tfcfr5/full",
  "refs": [
   "Luke 1:39-57"
  ],
  "days": [
   "Year A Visitation of Mary to Elizabeth"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Elizabeth (Biblical figure)"
  ],
  "subjects": [
   "Visitation",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/quickening-creation/mary-ark",
  "act": "https://act.library.vanderbilt.edu/artworks/58365",
  "licence": "CC BY 3.0",
  "attribution": "Pontormo, Jacopo da, 1494-1556. Visitation, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58366,
  "title": "Visitation",
  "artist": null,
  "date": "14th century",
  "where": "Timios Stavros (Pelendri), Pelendri, Cyprus",
  "img": "https://act.library.vanderbilt.edu/download/Visitation_Pelendri2389uhd78g/full",
  "refs": [
   "Luke 1:39-57"
  ],
  "days": [
   "Year A Visitation of Mary to Elizabeth",
   ""
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Elizabeth (Biblical figure)"
  ],
  "subjects": [
   "Visitation",
   "Visual Commentary on Scripture",
   "Culture: Middle Eastern"
  ],
  "essay": "https://thevcs.org/quickening-creation/re-visiting-creation",
  "act": "https://act.library.vanderbilt.edu/artworks/58366",
  "licence": "Public domain",
  "attribution": "Visitation, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58367,
  "title": "Visitation",
  "artist": "Greco, 1541?-1614",
  "date": "ca. 1610-1614",
  "where": "Dumbarton Oaks, Washington, United States",
  "img": "https://act.library.vanderbilt.edu/download/La_Visitacion_El_Greco3298uhduyu76/full",
  "refs": [
   "Luke 1:39-57"
  ],
  "days": [
   "Year A Visitation of Mary to Elizabeth"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Elizabeth (Biblical figure)"
  ],
  "subjects": [
   "Visitation",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/quickening-creation/beginning-again",
  "act": "https://act.library.vanderbilt.edu/artworks/58367",
  "licence": "Public domain",
  "attribution": "Greco, 1541?-1614. Visitation, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58368,
  "title": "Adoration of the Shepherds",
  "artist": "Maíno, Juan Bautista, 1581-1649",
  "date": "1615-1620",
  "where": "Meadows Museum, Dallas, United States",
  "img": "https://act.library.vanderbilt.edu/download/nativity079iyjg89iuyjg57utjgm/full",
  "refs": [
   "Luke 2:(1-7), 8-20"
  ],
  "days": [
   "Year A Nativity of the Lord Proper I"
  ],
  "people": [],
  "subjects": [
   "Adoration of the Child (Mary)",
   "Visual Commentary on Scripture",
   "Adoration of the Shepherds"
  ],
  "essay": "https://thevcs.org/adoration-shepherds/world-turned-upside-down",
  "act": "https://act.library.vanderbilt.edu/artworks/58368",
  "licence": "Public domain",
  "attribution": "Maíno, Juan Bautista, 1581-1649. Adoration of the Shepherds, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58369,
  "title": "Nativity with the Annunciation to the Shepherds and the Adoration of the Shepherds",
  "artist": null,
  "date": "1370-1371",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/cione84378ryu4361245e4s/full",
  "refs": [
   "Luke 2:(1-7), 8-20"
  ],
  "days": [
   "Year A Nativity of the Lord Proper I"
  ],
  "people": [],
  "subjects": [
   "Nativity",
   "Visual Commentary on Scripture",
   "Adoration of the Shepherds"
  ],
  "essay": "https://thevcs.org/adoration-shepherds/people-walked-darkness",
  "act": "https://act.library.vanderbilt.edu/artworks/58369",
  "licence": "Public domain",
  "attribution": "Nativity with the Annunciation to the Shepherds and the Adoration of the Shepherds, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58370,
  "title": "Good Samaritan",
  "artist": null,
  "date": "500-599",
  "where": "Cattedrale Maria Santissima Achiropita (Rossano), Rossano, Italy",
  "img": "https://act.library.vanderbilt.edu/download/good437847654763684hbr/full",
  "refs": [
   "Luke 10:25-37"
  ],
  "days": [
   "Year C Proper 10th Sunday"
  ],
  "people": [],
  "subjects": [
   "Good Samaritan",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/good-samaritan/samaritan-jesus",
  "act": "https://act.library.vanderbilt.edu/artworks/58370",
  "licence": "Public domain",
  "attribution": "Good Samaritan, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58373,
  "title": "Kitchen Scene with Christ at Emmaus",
  "artist": "Beuckelaer, Joachim, approximately 1533-1575",
  "date": "ca. 1560-1565",
  "where": "Mauritshuis, The Hague, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/kitchenscene4yr29o1/full",
  "refs": [
   "Luke 24:13-35"
  ],
  "days": [
   "Year A Easter 3rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Emmaus: Supper",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/road-emmaus/abundance-and-dissimulation",
  "act": "https://act.library.vanderbilt.edu/artworks/58373",
  "licence": "Public domain",
  "attribution": "Beuckelaer, Joachim, approximately 1533-1575. Kitchen Scene with Christ at Emmaus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58374,
  "title": "Christ Disappearing at Emmaus",
  "artist": "Fuseli, Henry, 1741-1825",
  "date": "1792",
  "where": "Yale Center for British Art, New Haven, United States",
  "img": "https://act.library.vanderbilt.edu/download/christdisappearing5r1mp0x8/full",
  "refs": [
   "Luke 24:13-49"
  ],
  "days": [
   "Year A Resurrection of the Lord"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "subjects": [
   "Emmaus: Road",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/road-emmaus/visible-vanishing",
  "act": "https://act.library.vanderbilt.edu/artworks/58374",
  "licence": "Public domain",
  "attribution": "Fuseli, Henry, 1741-1825. Christ Disappearing at Emmaus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58375,
  "title": "Preaching of Saint John the Baptist",
  "artist": "Bruegel, Pieter, 1564-1638",
  "date": "1566",
  "where": "Museum of Fine Arts, Budapest, Budapest, Hungary",
  "img": "https://act.library.vanderbilt.edu/download/sermon328956732huc/full",
  "refs": [
   "John 1:29-42",
   "Luke 3:7-18"
  ],
  "days": [
   "Year A Epiphany 2nd Sunday",
   "Year C Advent 3rd Sunday",
   "Year B Advent 2nd  Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "John, the Baptist (Biblical figure)"
  ],
  "subjects": [
   "Lamb of God",
   "Visual Commentary on Scripture",
   "Preaching"
  ],
  "essay": "https://thevcs.org/misidentifying-prophet/picturing-attention-and-inattention",
  "act": "https://act.library.vanderbilt.edu/artworks/58375",
  "licence": "Public domain",
  "attribution": "Bruegel, Pieter, 1564-1638. Preaching of Saint John the Baptist, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58376,
  "title": "Christ Blessing Saint John the Baptist",
  "artist": "Moretto, da Brescia, 1498?-1554",
  "date": "ca. 1520-1523",
  "where": "National Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/christblessing1r4f6d9n/full",
  "refs": [
   "John 1:29-42"
  ],
  "days": [
   "Year A Epiphany 2nd Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "John, the Baptist (Biblical figure)"
  ],
  "subjects": [
   "Lamb of God",
   "Visual Commentary on Scripture",
   "Blessing"
  ],
  "essay": "https://thevcs.org/misidentifying-prophet/postures-humility",
  "act": "https://act.library.vanderbilt.edu/artworks/58376",
  "licence": "Public domain",
  "attribution": "Moretto, da Brescia, 1498?-1554. Christ Blessing Saint John the Baptist, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58377,
  "title": "Christ and the Samaritan Woman",
  "artist": "Fontana, Lavinia, 1552-1614",
  "date": "1607",
  "where": "National Museum of Capodimonte, Naples, Italy",
  "img": "https://act.library.vanderbilt.edu/download/christsamaritan45rfvb13/full",
  "refs": [
   "John 4:5-42"
  ],
  "days": [
   "Year A Lent 3rd Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Samaritan Woman (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/woman-well/pioneer-empowered",
  "act": "https://act.library.vanderbilt.edu/artworks/58377",
  "licence": "Public domain",
  "attribution": "Fontana, Lavinia, 1552-1614. Christ and the Samaritan Woman, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58379,
  "title": "Christ at the Pool of Bethesda",
  "artist": "Hogarth, William, 1697-1764",
  "date": "1735-1736",
  "where": "St Bartholomew's Hospital, Bart Museum, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/christbethesda4r1m5g9s/full",
  "refs": [
   "John 5:1-9"
  ],
  "days": [
   "Year C Easter 6th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Healing",
   "Pool of Bethesda"
  ],
  "essay": "https://thevcs.org/pool-bethesda/healing-hospital",
  "act": "https://act.library.vanderbilt.edu/artworks/58379",
  "licence": "CC BY 4.0",
  "attribution": "Hogarth, William, 1697-1764. Christ at the Pool of Bethesda, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58381,
  "title": "Golgotha",
  "artist": "Munch, Edvard, 1863-1944",
  "date": "1900",
  "where": "Munch Museum, Oslo, Norway",
  "img": "https://act.library.vanderbilt.edu/download/golgotha92kw05vp/full",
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
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Hand of God",
   "Passion of Jesus Christ: Crucifixion of Jesus",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/imaging-trinity/rejected",
  "act": "https://act.library.vanderbilt.edu/artworks/58381",
  "licence": "Public domain",
  "attribution": "Munch, Edvard, 1863-1944. Golgotha, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58382,
  "title": "Trifacial Trinity",
  "artist": null,
  "date": "ca. 1750-1770",
  "where": "Lima Art, Lima, Peru",
  "img": "https://act.library.vanderbilt.edu/download/trifacial30vu12mw/full",
  "refs": [],
  "days": [],
  "people": [
   "Trinity"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Trinity"
  ],
  "essay": "https://thevcs.org/imaging-trinity/unnatural-knowledge",
  "act": "https://act.library.vanderbilt.edu/artworks/58382",
  "licence": "Public domain",
  "attribution": "Trifacial Trinity, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58383,
  "title": "Trinity, Book of Hours, Royal 2 B XV f. 10v",
  "artist": null,
  "date": "1500",
  "where": "British Library, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/trinityhours85hb1k9z/full",
  "refs": [
   "John 10:22-30"
  ],
  "days": [
   "Year C Easter 4th Sunday"
  ],
  "people": [
   "Trinity"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Trinity"
  ],
  "essay": "https://thevcs.org/imaging-trinity/father-and-i-are-one",
  "act": "https://act.library.vanderbilt.edu/artworks/58383",
  "licence": "Public domain",
  "attribution": "Trinity, Book of Hours, Royal 2 B XV f. 10v, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58384,
  "title": "Raising of Lazarus",
  "artist": "Piombo, Sebastiano Luciani, known as del, 1485-1547",
  "date": "1517-1519",
  "where": "National Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/raisinglazarus27bout19/full",
  "refs": [
   "John 11:1-45"
  ],
  "days": [
   "Year A Lent 5th  Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Lazarus, of Bethany (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Raising from the Dead",
   "Resurrection"
  ],
  "essay": "https://thevcs.org/i-am-resurrection-and-life/lazarus-come-out",
  "act": "https://act.library.vanderbilt.edu/artworks/58384",
  "licence": "Public domain",
  "attribution": "Piombo, Sebastiano Luciani, known as del, 1485-1547. Raising of Lazarus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58385,
  "title": "Triptych of the Micault Family",
  "artist": "Vermeyen, Jan Cornelisz, 1500-1559",
  "date": "ca. 1539-1559",
  "where": "Royal Museum of Fine Arts of Belgium, Brussels, Belgium",
  "img": "https://act.library.vanderbilt.edu/download/micaultfamily8t3n5b1v/full",
  "refs": [
   "John 11:1-45"
  ],
  "days": [
   "Year A Lent 5th  Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Lazarus, of Bethany (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Raising from the Dead",
   "Resurrection"
  ],
  "essay": "https://thevcs.org/i-am-resurrection-and-life/unbind-him-and-let-him-go",
  "act": "https://act.library.vanderbilt.edu/artworks/58385",
  "licence": "Public domain",
  "attribution": "Vermeyen, Jan Cornelisz, 1500-1559. Triptych of the Micault Family, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58386,
  "title": "Raising of Lazarus",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "ca. 1310-1311",
  "where": "Kimbell Art Museum, Fort Worth, United States",
  "img": "https://act.library.vanderbilt.edu/download/raisinglazarus5ghut193/full",
  "refs": [
   "John 11:1-45"
  ],
  "days": [
   "Year A Lent 5th  Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Lazarus, of Bethany (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Raising from the Dead",
   "Resurrection"
  ],
  "essay": "https://thevcs.org/i-am-resurrection-and-life/take-away-stone",
  "act": "https://act.library.vanderbilt.edu/artworks/58386",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Raising of Lazarus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58387,
  "title": "Vertumnus",
  "artist": "Arcimboldi, Giuseppe, 1527-1593",
  "date": "1590",
  "where": "Skokloster Castle, Habo Municipality, Sweden",
  "img": "https://act.library.vanderbilt.edu/download/vertumnus4g0h1mx8/full",
  "refs": [
   "John 15:1-8"
  ],
  "days": [
   "Year B Easter 5th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Vine",
   "Nature"
  ],
  "essay": "https://thevcs.org/subversive-horticulture/restoration",
  "act": "https://act.library.vanderbilt.edu/artworks/58387",
  "licence": "Public domain",
  "attribution": "Arcimboldi, Giuseppe, 1527-1593. Vertumnus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58388,
  "title": "Saint Sebastian",
  "artist": "Sodoma, 1477?-1549",
  "date": "1525",
  "where": "Palazzo Pitti, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/saintsebastian23edco91/full",
  "refs": [
   "John 15:18-27"
  ],
  "days": [],
  "people": [
   "Sebastian (martyr)"
  ],
  "subjects": [
   "Martyrs",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/disciples-and-world/they-will-persecute-you",
  "act": "https://act.library.vanderbilt.edu/artworks/58388",
  "licence": "Public domain",
  "attribution": "Sodoma, 1477?-1549. Saint Sebastian, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58389,
  "title": "Christ Taking Leave of the Apostles",
  "artist": "Duccio, di Buoninsegna, -1319?",
  "date": "1308-1311",
  "where": "Museo dell'Opera del Duomo, Siena, Italy",
  "img": "https://act.library.vanderbilt.edu/download/christleave35ty10px/full",
  "refs": [
   "John 16:16-24"
  ],
  "days": [],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Apostles (Biblical figures)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/presence-beyond-absence/vital-conversations",
  "act": "https://act.library.vanderbilt.edu/artworks/58389",
  "licence": "Public domain",
  "attribution": "Duccio, di Buoninsegna, -1319?. Christ Taking Leave of the Apostles, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58390,
  "title": "Mary Magdalene",
  "artist": "Savoldo, Gian Girolamo, approximately 1480-",
  "date": "ca. 1535-1540",
  "where": "National Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/marymagdalene30jp1m6v/full",
  "refs": [
   "John 20:1-18"
  ],
  "days": [
   "Year B Resurrection of the Lord"
  ],
  "people": [
   "Mary Magdalene (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/mary-magdalene-tomb/rising-light",
  "act": "https://act.library.vanderbilt.edu/artworks/58390",
  "licence": "Public domain",
  "attribution": "Savoldo, Gian Girolamo, approximately 1480-. Mary Magdalene, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58391,
  "title": "Ark of the Covenant",
  "artist": null,
  "date": "806-811",
  "where": "Oratory at Germigny-des-Prés, Germigny-des-Prés, France",
  "img": "https://act.library.vanderbilt.edu/download/arkcovenant1fgpq956/full",
  "refs": [
   "John 20:1-18"
  ],
  "days": [
   "Year A Resurrection of the Lord"
  ],
  "people": [],
  "subjects": [
   "Angels",
   "Visual Commentary on Scripture",
   "Tomb",
   "Ark of the Covenant"
  ],
  "essay": "https://thevcs.org/mary-magdalene-tomb/grave-clothes-lying-there",
  "act": "https://act.library.vanderbilt.edu/artworks/58391",
  "licence": "CC BY-SA 4.0",
  "attribution": "Ark of the Covenant, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58392,
  "title": "Noli me Tangere",
  "artist": "Titian, approximately 1488-1576",
  "date": "ca. 1514",
  "where": "National Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/nolimetangere5g1m4n7r/full",
  "refs": [
   "John 20:1-18"
  ],
  "days": [
   "Year A Resurrection of the Lord"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Mary Magdalene (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Noli me tangere"
  ],
  "essay": "https://thevcs.org/noli-me-tangere/heaven-and-earth-converge-meeting-lines",
  "act": "https://act.library.vanderbilt.edu/artworks/58392",
  "licence": "Public domain",
  "attribution": "Titian, approximately 1488-1576. Noli me Tangere, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58393,
  "title": "Christ Displaying His Wounds",
  "artist": "Galli, Giovanni Antonio, 1585-1652",
  "date": "ca. 1625-1635",
  "where": "Perth Museum and Art Gallery, Perth, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/christwounds4t8x9q1k/full",
  "refs": [
   "John 20:19-31"
  ],
  "days": [
   "Year A Easter 2nd Sunday",
   "Year C Easter 2nd Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/doubting-thomas/because-thou-hast-seen-me",
  "act": "https://act.library.vanderbilt.edu/artworks/58393",
  "licence": "Public domain",
  "attribution": "Galli, Giovanni Antonio, 1585-1652. Christ Displaying His Wounds, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58394,
  "title": "Incredulity of St. Thomas",
  "artist": "Strozzi, Bernardo, 1581-1644",
  "date": "ca. 1620",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/Bernardo_Strozzi_The_Incredulity_of_Saint_Thomas/full",
  "refs": [
   "John 20:19-31"
  ],
  "days": [
   "Year A Easter 2nd Sunday",
   "Year B Easter 2nd Sunday",
   "Year C Easter 2nd Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Thomas, the Apostle (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/doubting-thomas/blessed-are-they-have-not-seen",
  "act": "https://act.library.vanderbilt.edu/artworks/58394",
  "licence": "Public domain",
  "attribution": "Strozzi, Bernardo, 1581-1644. Incredulity of St. Thomas, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58395,
  "title": "Ascension and Pentecost",
  "artist": null,
  "date": "1050-1100",
  "where": "Monasterio de Santo Domingo de Silos, Santo Domingo de Silos, Spain",
  "img": "https://act.library.vanderbilt.edu/download/ascensionpentecost4f6s8e1o/full",
  "refs": [
   "Acts 1:1-11",
   "Luke 24:44-53",
   "Acts 2:1-21"
  ],
  "days": [
   "Year A Ascension of the Lord",
   "Year A Day of Pentecost"
  ],
  "people": [],
  "subjects": [
   "Ascension of Christ",
   "Visual Commentary on Scripture",
   "Pentecost"
  ],
  "essay": "https://thevcs.org/pentecost/ups-and-downs",
  "act": "https://act.library.vanderbilt.edu/artworks/58395",
  "licence": "Public domain",
  "attribution": "Ascension and Pentecost, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58396,
  "title": "Pentecost",
  "artist": null,
  "date": "11th century",
  "where": "Hosios Loukas Monastery, Hosios Loukas, Greece",
  "img": "https://act.library.vanderbilt.edu/download/pentecost1p7k2m4f/full",
  "refs": [
   "Acts 2:1-21"
  ],
  "days": [
   "Year A Day of Pentecost"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Pentecost"
  ],
  "essay": "https://thevcs.org/pentecost/power-preach",
  "act": "https://act.library.vanderbilt.edu/artworks/58396",
  "licence": "CC BY-SA 3.0",
  "attribution": "Pentecost, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58397,
  "title": "Saints Peter and John Healing the Lame Man",
  "artist": "Poussin, Nicolas, 1594?-1665",
  "date": "1655",
  "where": "Metropolitan Museum of Art, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/saintspeterjohn23gm9x0a/full",
  "refs": [],
  "days": [],
  "people": [
   "Peter, the Apostle (Biblical figure)",
   "John, the Apostle (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Healing",
   "Handicapping condition"
  ],
  "essay": "https://thevcs.org/beautiful-gate/turn-again",
  "act": "https://act.library.vanderbilt.edu/artworks/58397",
  "licence": "CC0",
  "attribution": "Poussin, Nicolas, 1594?-1665. Saints Peter and John Healing the Lame Man, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58398,
  "title": "Stoning of Saint Stephen",
  "artist": "Lotto, Lorenzo, 1480?-1556?",
  "date": "1513-1516",
  "where": "Accademia Carrara, Bergamo, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Lotto_Lorenzo_Stoning_of_Saint_Stephen/full",
  "refs": [
   "Acts 7:55-60"
  ],
  "days": [
   "Year A Easter 5th Sunday"
  ],
  "people": [
   "Stephen (martyr), ca.5-33"
  ],
  "subjects": [
   "Martyrs",
   "Visual Commentary on Scripture",
   "Stoning"
  ],
  "essay": "https://thevcs.org/stoning-stephen/sharing-passion-christ",
  "act": "https://act.library.vanderbilt.edu/artworks/58398",
  "licence": "Public domain",
  "attribution": "Lotto, Lorenzo, 1480?-1556?. Stoning of Saint Stephen, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58399,
  "title": "Stoning of St. Stephen",
  "artist": "Carpaccio, Vittore, 1455?-1525?",
  "date": "1520",
  "where": "Staatsgalerie Stuttgart, Stuttgart, Germany",
  "img": "https://act.library.vanderbilt.edu/download/stoningstephen2b6j1s3w/full",
  "refs": [
   "Acts 7:55-60"
  ],
  "days": [
   "Year A Easter 5th Sunday"
  ],
  "people": [
   "Stephen (martyr), ca.5-33"
  ],
  "subjects": [
   "Martyrs",
   "Visual Commentary on Scripture",
   "Stoning"
  ],
  "essay": "https://thevcs.org/stoning-stephen/incomprehension-and-seed-faith",
  "act": "https://act.library.vanderbilt.edu/artworks/58399",
  "licence": "Public domain",
  "attribution": "Carpaccio, Vittore, 1455?-1525?. Stoning of St. Stephen, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58400,
  "title": "Composition of Hagia Sophia",
  "artist": null,
  "date": "13th century",
  "where": "Hagia Sophia, Istanbul, Turkey",
  "img": "https://act.library.vanderbilt.edu/download/deesis06kh9u87/full",
  "refs": [
   "Romans 3:24-25"
  ],
  "days": [
   "Year A Ash Wednesday"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Jesus Christ (Biblical figure)",
   "John, the Baptist (Biblical figure)"
  ],
  "subjects": [
   "Mercy",
   "Visual Commentary on Scripture",
   "Love",
   "Grace"
  ],
  "essay": "https://thevcs.org/grace-works/he-might-be-just-and-justifier",
  "act": "https://act.library.vanderbilt.edu/artworks/58400",
  "licence": "Public domain",
  "attribution": "Composition of Hagia Sophia, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58401,
  "title": "Magic Apple Tree",
  "artist": "Palmer, Samuel, 1805-1881",
  "date": "ca. 1830",
  "where": "Fitzwilliam Museum, Cambridge, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/magicapple4t8b3m2p/full",
  "refs": [
   "Romans 12:1-8"
  ],
  "days": [
   "Year A Proper 16th Sunday"
  ],
  "people": [],
  "subjects": [
   "Tree",
   "Visual Commentary on Scripture",
   "Spiritual Gifts"
  ],
  "essay": "https://thevcs.org/be-transformed/fruitfulness-and-transfiguration",
  "act": "https://act.library.vanderbilt.edu/artworks/58401",
  "licence": "Public domain",
  "attribution": "Palmer, Samuel, 1805-1881. Magic Apple Tree, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58404,
  "title": "Self-Portrait with Fur-Trimmed Robe",
  "artist": "Dürer, Albrecht, 1471-1528",
  "date": "1500",
  "where": "Alte Pinakothek, Munich, Germany",
  "img": "https://act.library.vanderbilt.edu/download/durerself3916gnwr/full",
  "refs": [
   "Corinthians II, 3:12-4:2"
  ],
  "days": [
   "Year C Transfiguration Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Glory"
  ],
  "essay": "https://thevcs.org/glory-glory-advancing/paradox-portraiture",
  "act": "https://act.library.vanderbilt.edu/artworks/58404",
  "licence": "Public domain",
  "attribution": "Dürer, Albrecht, 1471-1528. Self-Portrait with Fur-Trimmed Robe, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58405,
  "title": "Jali Lattice Window",
  "artist": null,
  "date": "ca. 1572",
  "where": "Humayun's Tomb, Delhi, India",
  "img": "https://act.library.vanderbilt.edu/download/jaalilattice4h6j8a3r/full",
  "refs": [
   "Corinthians II, 3:12-4:2"
  ],
  "days": [
   "Year C Transfiguration Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Light",
   "Veil"
  ],
  "essay": "https://thevcs.org/glory-glory-advancing/beyond-veil",
  "act": "https://act.library.vanderbilt.edu/artworks/58405",
  "licence": "CC BY-SA 2.0",
  "attribution": "Jali Lattice Window, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58406,
  "title": "Processional Cross",
  "artist": null,
  "date": "ca. 1150-1175",
  "where": "Metropolitan Museum of Art, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/processionalcross12hb98xk/full",
  "refs": [
   "Ephesians 2:11-22"
  ],
  "days": [
   "Year B Proper 11th Sunday"
  ],
  "people": [],
  "subjects": [
   "Passion of Jesus Christ: Crucifixion of Jesus",
   "Visual Commentary on Scripture",
   "Cross",
   "Worship"
  ],
  "essay": "https://thevcs.org/flight-egypt/flight-night",
  "act": "https://act.library.vanderbilt.edu/artworks/58406",
  "licence": "CC BY-SA 2.5",
  "attribution": "Processional Cross, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58408,
  "title": "Woman on the Stairs",
  "artist": "Friedrich, Caspar David, 1774-1840",
  "date": "ca. 1825",
  "where": "Pomeranian State Museum, Greifswald, Germany",
  "img": "https://act.library.vanderbilt.edu/download/womanstairs5y1m9x7w/full",
  "refs": [
   "Ephesians 5:8-14"
  ],
  "days": [
   "Year A Lent 4th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Light",
   "Woman"
  ],
  "essay": "https://thevcs.org/children-light/what-kind-light",
  "act": "https://act.library.vanderbilt.edu/artworks/58408",
  "licence": "Public domain",
  "attribution": "Friedrich, Caspar David, 1774-1840. Woman on the Stairs, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58409,
  "title": "Shadow of Death",
  "artist": "Hunt, William Holman, 1827-1910",
  "date": "ca. 1870-1873",
  "where": "Manchester City Art Gallery, Manchester, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/shadowdeath2084fkqp/full",
  "refs": [
   "Philippians 2:5-11"
  ],
  "days": [
   "Year B Holy Name of Jesus"
  ],
  "people": [],
  "subjects": [
   "Humility",
   "Visual Commentary on Scripture",
   "Praise"
  ],
  "essay": "https://thevcs.org/christ-hymn/being-found-human-form",
  "act": "https://act.library.vanderbilt.edu/artworks/58409",
  "licence": "Public domain",
  "attribution": "Hunt, William Holman, 1827-1910. Shadow of Death, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58410,
  "title": "Still Life of Flowers and Grapes encircling a Monstrance in a Niche",
  "artist": "Kessel, Jan van, 1626-1679",
  "date": "ca. 1670",
  "where": "National Gallery of Scotland, Edinburgh, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/stillflowers12rewm97/full",
  "refs": [
   "Philippians 4:1-9"
  ],
  "days": [
   "Year A Proper 23rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Bread",
   "Visual Commentary on Scripture",
   "Eucharist"
  ],
  "essay": "https://thevcs.org/flight-egypt/flight-night",
  "act": "https://act.library.vanderbilt.edu/artworks/58410",
  "licence": "Public domain",
  "attribution": "Kessel, Jan van, 1626-1679. Still Life of Flowers and Grapes encircling a Monstrance in a Niche, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58411,
  "title": "Pantocrator, God the Son, as the Creator of the Universe",
  "artist": null,
  "date": "ca. 1226-1234",
  "where": "Catedral de Toledo, Toledo, Spain",
  "img": "https://act.library.vanderbilt.edu/download/pantocrator4tg7uj8/full",
  "refs": [
   "Colossians 1:1-14",
   "Colossians 1:11-20"
  ],
  "days": [
   "Year C Proper 10th Sunday",
   "Year C Reign of Christ"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/cosmic-christ-and-his-gospel/pantocrator-mother-creation",
  "act": "https://act.library.vanderbilt.edu/artworks/58411",
  "licence": "Public domain",
  "attribution": "Pantocrator, God the Son, as the Creator of the Universe, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58414,
  "title": "Angelus Novus",
  "artist": "Klee, Paul, 1879-1940",
  "date": "1920",
  "where": "Israel Museum, Jerusalem, Israel",
  "img": "https://act.library.vanderbilt.edu/download/angelusnovus53bo1c9d/full",
  "refs": [
   "Thessalonians I, 5:1-11"
  ],
  "days": [
   "Year A Proper 28th Sunday"
  ],
  "people": [],
  "subjects": [
   "Angels",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/faith-hope-and-love/angels-hinterland",
  "act": "https://act.library.vanderbilt.edu/artworks/58414",
  "licence": "Public domain",
  "attribution": "Klee, Paul, 1879-1940. Angelus Novus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58415,
  "title": "Self-Portrait between the Clock and the Bed",
  "artist": "Munch, Edvard, 1863-1944",
  "date": "1940-1943",
  "where": "Munch Museum, Oslo, Norway",
  "img": "https://act.library.vanderbilt.edu/download/selfmunch46gw19km/full",
  "refs": [
   "Thessalonians I, 5:1-11"
  ],
  "days": [
   "Year A Proper 28th Sunday"
  ],
  "people": [],
  "subjects": [
   "Death",
   "Visual Commentary on Scripture",
   "Time"
  ],
  "essay": "https://thevcs.org/faith-hope-and-love/be-alert",
  "act": "https://act.library.vanderbilt.edu/artworks/58415",
  "licence": "Public domain",
  "attribution": "Munch, Edvard, 1863-1944. Self-Portrait between the Clock and the Bed, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58425,
  "title": "Slave pen, Alexandria, Va",
  "artist": null,
  "date": "1861-1865",
  "where": "Library of Congress, Washington, United States",
  "img": "https://act.library.vanderbilt.edu/download/slavepen91vb0z4d/full",
  "refs": [
   "Timothy I, 6:6-19"
  ],
  "days": [
   "Year C Proper 21st Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Slavery",
   "Evil"
  ],
  "essay": "https://thevcs.org/slaves-and-masters-rich-and-poor/pen-mighty",
  "act": "https://act.library.vanderbilt.edu/artworks/58425",
  "licence": "Public domain",
  "attribution": "Slave pen, Alexandria, Va, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58427,
  "title": "Blood of the Redeemer",
  "artist": "Bellini, Giovanni, 1426?-1516",
  "date": "ca. 1465",
  "where": "National Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/bloodredeemer49m1t0xp/full",
  "refs": [
   "Hebrews 9:11-15"
  ],
  "days": [
   "Year B Proper 26th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Eucharist",
   "Chalice"
  ],
  "essay": "https://thevcs.org/sanctuary-not-made-hands/drink-immortality",
  "act": "https://act.library.vanderbilt.edu/artworks/58427",
  "licence": "Public domain",
  "attribution": "Bellini, Giovanni, 1426?-1516. Blood of the Redeemer, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58432,
  "title": "David is Anointed and Affirmed as King",
  "artist": null,
  "date": "3rd century",
  "where": "Dura Europos, Salhiyé, Syria",
  "img": "https://act.library.vanderbilt.edu/download/dura932jng78hjb43n/full",
  "refs": [
   "Samuel II, 5:1-5, 9-10",
   "Samuel I, 16:1-13"
  ],
  "days": [
   "Year B Proper 9th Sunday",
   "Year A Lent 4th Sunday"
  ],
  "people": [
   "David, King of Israel (Biblical figure)"
  ],
  "subjects": [
   "Elders",
   "Visual Commentary on Scripture",
   "Anointing of David"
  ],
  "essay": "https://thevcs.org/anointing-david/gods-saving-hand-history",
  "act": "https://act.library.vanderbilt.edu/artworks/58432",
  "licence": "Public domain",
  "attribution": "David is Anointed and Affirmed as King, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58433,
  "title": "Madonna Hodegetria",
  "artist": "Tedice, Enrico di",
  "date": "ca. 1250",
  "where": "Bargello, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/madw9843jhd7g/full",
  "refs": [
   "Hebrews 10:5-10"
  ],
  "days": [
   "Year C Advent 4th Sunday"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Madonna and Child",
   "Way"
  ],
  "essay": "https://thevcs.org/willing-victim-his-birth/new-way",
  "act": "https://act.library.vanderbilt.edu/artworks/58433",
  "licence": "Public domain",
  "attribution": "Tedice, Enrico di. Madonna Hodegetria, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58434,
  "title": "Coronation of the Virgin",
  "artist": "Angelico, fra, approximately 1400-1455",
  "date": "ca. 1435",
  "where": "Uffizi Gallery, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/fra9032jknf87213w4sx1a/full",
  "refs": [
   "James 1:17-27"
  ],
  "days": [
   "Year B Proper 17th Sunday"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)"
  ],
  "subjects": [
   "Coronation of the Virgin",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/movement-spheres/crown-life",
  "act": "https://act.library.vanderbilt.edu/artworks/58434",
  "licence": "Public domain",
  "attribution": "Angelico, fra, approximately 1400-1455. Coronation of the Virgin, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58435,
  "title": "Narcissus",
  "artist": "Caravaggio, Michelangelo Merisi da, 1573-1610",
  "date": "ca. 1597-1599",
  "where": "Galleria Nazionale d'Arte Antica, Rome, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Narcissus3298dhj236tgdr54/full",
  "refs": [
   "James 1:17-27"
  ],
  "days": [
   "Year B Proper 17th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Selfishness"
  ],
  "essay": "https://thevcs.org/movement-spheres/circle-self",
  "act": "https://act.library.vanderbilt.edu/artworks/58435",
  "licence": "Public domain",
  "attribution": "Caravaggio, Michelangelo Merisi da, 1573-1610. Narcissus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58436,
  "title": "Rondanini Pietà",
  "artist": "Michelangelo Buonarroti, 1475-1564",
  "date": "1553-1564",
  "where": "Sforza Castle, Milan, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Michelangelo_pi3288ydhty65/full",
  "refs": [
   "Peter I, 2:2-10"
  ],
  "days": [
   "Year A Easter 5th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Pieta"
  ],
  "essay": "https://thevcs.org/living-stone-and-chosen-people/rejected-mortals",
  "act": "https://act.library.vanderbilt.edu/artworks/58436",
  "licence": "CC BY-SA 3.0",
  "attribution": "Michelangelo Buonarroti, 1475-1564. Rondanini Pietà, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58437,
  "title": "Christ appearing to Saint Peter on the Appian Way",
  "artist": "Carracci, Annibale, 1560-1609",
  "date": "1601-1602",
  "where": "National Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/christappearing3r6h9s1d/full",
  "refs": [
   "Peter I, 4:12-14; 5:6-11"
  ],
  "days": [
   "Year A Easter 7th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Peter, the Apostle (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Suffering"
  ],
  "essay": "https://thevcs.org/finding-meaning-suffering/named-and-unashamed",
  "act": "https://act.library.vanderbilt.edu/artworks/58437",
  "licence": "Public domain",
  "attribution": "Carracci, Annibale, 1560-1609. Christ appearing to Saint Peter on the Appian Way, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58438,
  "title": "Last Judgment",
  "artist": "Lochner, Stefan, approximately 1410-1451",
  "date": "ca. 1435",
  "where": "Wallraf-Richartz-Museum, Cologne, Germany",
  "img": "https://act.library.vanderbilt.edu/download/lastjudgment6y1b9z0a/full",
  "refs": [
   "Matthew 25:31-46"
  ],
  "days": [
   "Year A New Year’s Day"
  ],
  "people": [],
  "subjects": [
   "Last Judgment",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/finding-meaning-suffering/beginning-household-god",
  "act": "https://act.library.vanderbilt.edu/artworks/58438",
  "licence": "Public domain",
  "attribution": "Lochner, Stefan, approximately 1410-1451. Last Judgment, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58439,
  "title": "Destruction of Sodom and Gomorrah",
  "artist": "Martin, John, 1789-1854",
  "date": "1852",
  "where": "Laing Art Gallery, Newcastle upon Tyne, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/destructionsodom4613gmpq/full",
  "refs": [
   "Peter II, 3:8-15a"
  ],
  "days": [
   "Year B Advent 2nd  Sunday"
  ],
  "people": [
   "Lot (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Fire",
   "Judgement"
  ],
  "essay": "https://thevcs.org/fire/inferno",
  "act": "https://act.library.vanderbilt.edu/artworks/58439",
  "licence": "Public domain",
  "attribution": "Martin, John, 1789-1854. Destruction of Sodom and Gomorrah, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58440,
  "title": "Nataraja, Shiva as the Lord of Dance",
  "artist": null,
  "date": "11th century",
  "where": "Cleveland Museum of Art, Cleveland, United States",
  "img": "https://act.library.vanderbilt.edu/download/shivadance4671bwqs/full",
  "refs": [
   "Peter II, 3:8-15a"
  ],
  "days": [
   "Year B Advent 2nd  Sunday"
  ],
  "people": [],
  "subjects": [
   "Destruction",
   "Visual Commentary on Scripture",
   "Fire"
  ],
  "essay": "https://thevcs.org/fire/ring-fire",
  "act": "https://act.library.vanderbilt.edu/artworks/58440",
  "licence": "CC0",
  "attribution": "Nataraja, Shiva as the Lord of Dance, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58441,
  "title": "Division of the Light from the Darkness",
  "artist": "Nash, Paul, 1889-1946",
  "date": "1924",
  "where": "Fine Arts Museums of San Francisco, San Francisco, United States",
  "img": "https://act.library.vanderbilt.edu/download/divisionlight845gme1k/full",
  "refs": [
   "Genesis 1:1-5"
  ],
  "days": [
   "Year B Baptism of the Lord"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Light",
   "Darkness"
  ],
  "essay": "https://thevcs.org/let-there-be-light/light-chaos",
  "act": "https://act.library.vanderbilt.edu/artworks/58441",
  "licence": "CC BY 4.0",
  "attribution": "Nash, Paul, 1889-1946. Division of the Light from the Darkness, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58442,
  "title": "Creation of Light",
  "artist": "Martin, John, 1789-1854",
  "date": "1824",
  "where": "Cleveland Museum of Art, Cleveland, United States",
  "img": "https://act.library.vanderbilt.edu/download/creationlight31jp94vw/full",
  "refs": [
   "Genesis 1:1-2:4a"
  ],
  "days": [
   "Year A Trinity Sunday"
  ],
  "people": [],
  "subjects": [
   "Hand of God",
   "Creation of the World",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/let-there-be-light/dawn-creation",
  "act": "https://act.library.vanderbilt.edu/artworks/58442",
  "licence": "Public domain",
  "attribution": "Martin, John, 1789-1854. Creation of Light, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58443,
  "title": "Pietà",
  "artist": "Vecchietta, approximately 1412-1480",
  "date": "1448-1450",
  "where": "Diocesan Museum, Oratory of the Compagnia di San Bernardino, Siena, Italy",
  "img": "https://act.library.vanderbilt.edu/download/pieta3289fh76t/full",
  "refs": [
   "Genesis 3:8-15"
  ],
  "days": [
   "Year B Proper 5th Sunday"
  ],
  "people": [],
  "subjects": [
   "Serpent",
   "Visual Commentary on Scripture",
   "Pieta"
  ],
  "essay": "https://thevcs.org/crushing-serpent/his-own-devotion",
  "act": "https://act.library.vanderbilt.edu/artworks/58443",
  "licence": "CC BY-SA 3.0",
  "attribution": "Vecchietta, approximately 1412-1480. Pietà, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58444,
  "title": "Noah's Ark on the Mount Ararat",
  "artist": "Myle, Simon de",
  "date": "1570",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/arknn5vu37dt6t/full",
  "refs": [
   "Genesis 6:9-22; 7:24; 8:14-19",
   "Genesis 7:1-5, 11-18; 8:6-18; 9:8-13"
  ],
  "days": [
   "Year A Easter Vigil",
   "Year A Proper 4th Sunday"
  ],
  "people": [],
  "subjects": [
   "Animals",
   "Visual Commentary on Scripture",
   "Noahs Ark"
  ],
  "essay": "https://thevcs.org/out-ark/life-abundance",
  "act": "https://act.library.vanderbilt.edu/artworks/58444",
  "licence": "Public domain",
  "attribution": "Myle, Simon de. Noah's Ark on the Mount Ararat, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58445,
  "title": "Madonna and Child with St Anne",
  "artist": "Caravaggio, Michelangelo Merisi da, 1573-1610",
  "date": "1606",
  "where": "Galleria Borghese, Rome, Italy",
  "img": "https://act.library.vanderbilt.edu/download/Madonna_with_the_Serpent2347/full",
  "refs": [
   "Genesis 3:8-15"
  ],
  "days": [
   "Year B Proper 5th Sunday"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)",
   "Anne (the mother of Mary, apocryphal)"
  ],
  "subjects": [
   "Serpent",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/crushing-serpent/rejected-masterpiece",
  "act": "https://act.library.vanderbilt.edu/artworks/58445",
  "licence": "Public domain",
  "attribution": "Caravaggio, Michelangelo Merisi da, 1573-1610. Madonna and Child with St Anne, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58446,
  "title": "Exit from Noah's Ark",
  "artist": "Bedford Master, active 1415-1430",
  "date": "ca. 1410-1430",
  "where": "British Library, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/exitark1048gpqm/full",
  "refs": [
   "Genesis 6:9-22; 7:24; 8:14-19",
   "Genesis 7:1-5, 11-18; 8:6-18; 9:8-13"
  ],
  "days": [
   "Year A Easter Vigil",
   "Year A Proper 4th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Noahs Ark"
  ],
  "essay": "https://thevcs.org/out-ark/new-world-miniature",
  "act": "https://act.library.vanderbilt.edu/artworks/58446",
  "licence": "Public domain",
  "attribution": "Bedford Master, active 1415-1430. Exit from Noah's Ark, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58447,
  "title": "Rainbow Dome",
  "artist": "Foppa, Vincenzo, active 1459-1490",
  "date": "ca. 1462-1468",
  "where": "Basilica of Sant'Eustorgio, Portinari Chapel, Milan, Italy",
  "img": "https://act.library.vanderbilt.edu/download/dome39gj68j5am/full",
  "refs": [
   "Genesis 7:1-5, 11-18; 8:6-18; 9:8-13"
  ],
  "days": [
   "Year A Easter Vigil",
   "Year B Easter Vigil",
   "Year C Easter Vigil"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Rainbow"
  ],
  "essay": "https://thevcs.org/first-rainbow/rainbow",
  "act": "https://act.library.vanderbilt.edu/artworks/58447",
  "licence": "CC BY 3.0",
  "attribution": "Foppa, Vincenzo, active 1459-1490. Rainbow Dome, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58465,
  "title": "Hospitality of Abraham",
  "artist": "Rublev, Andreĭ, Saint, -approximately 1430",
  "date": "ca. 1420",
  "where": "Tretyakov Gallery, Moscow, Russia",
  "img": "https://act.library.vanderbilt.edu/download/hospitalityabe298ght1y/full",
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
  "people": [
   "Angels (Biblical figures)"
  ],
  "subjects": [
   "Angels",
   "Visual Commentary on Scripture",
   "Trinity"
  ],
  "essay": "https://thevcs.org/hospitality-abraham",
  "act": "https://act.library.vanderbilt.edu/artworks/58465",
  "licence": "Public domain",
  "attribution": "Rublev, Andreĭ, Saint, -approximately 1430. Hospitality of Abraham, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58466,
  "title": "Hagar",
  "artist": "Lewis, Edmonia",
  "date": "1875",
  "where": "Smithsonian American Art Museum, Washington, United States",
  "img": "https://act.library.vanderbilt.edu/download/hagar3056gcxw/full",
  "refs": [
   "Genesis 21:8-21"
  ],
  "days": [
   "Year A Proper 7th Sunday"
  ],
  "people": [
   "Hagar (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/get-out/wilderness",
  "act": "https://act.library.vanderbilt.edu/artworks/58466",
  "licence": "CC0",
  "attribution": "Lewis, Edmonia. Hagar, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58467,
  "title": "Wooded Landscape with Abraham and Isaac",
  "artist": "Bruegel, Jan, 1568-1625",
  "date": "1599",
  "where": "National Museum of Western Art, Tokyo, Japan",
  "img": "https://act.library.vanderbilt.edu/download/woodabeisaac471bnm9x/full",
  "refs": [
   "Genesis 22:1-18"
  ],
  "days": [
   "Year A Proper 8th Sunday"
  ],
  "people": [
   "Abraham (Biblical figure)",
   "Isaac (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/journey-moriah/figures-landscape",
  "act": "https://act.library.vanderbilt.edu/artworks/58467",
  "licence": "Public domain",
  "attribution": "Bruegel, Jan, 1568-1625. Wooded Landscape with Abraham and Isaac, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58468,
  "title": "Vision of the Sermon (Jacob Wrestling with the Angel)",
  "artist": "Gauguin, Paul, 1848-1903",
  "date": "1888",
  "where": "Scottish National Gallery, Edinburgh, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/visionjacob82vo1f3s/full",
  "refs": [
   "Genesis 32:22-31"
  ],
  "days": [
   "Year A Proper 13th Sunday",
   "Year C Proper 24th Sunday"
  ],
  "people": [
   "Jacob (Biblical figure)",
   "Angel (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/jacob-wrestling-angel/one-who-wont-let-go",
  "act": "https://act.library.vanderbilt.edu/artworks/58468",
  "licence": "Public domain",
  "attribution": "Gauguin, Paul, 1848-1903. Vision of the Sermon (Jacob Wrestling with the Angel), from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58469,
  "title": "Joseph Sent to Shechem by Jacob",
  "artist": null,
  "date": "ca. 500-550",
  "where": "Austrian National Library, Vienna, Austria",
  "img": "https://act.library.vanderbilt.edu/download/josephshechem84th1k9s/full",
  "refs": [
   "Genesis 37:1-4, 12-28"
  ],
  "days": [
   "Year A Proper 14th Sunday"
  ],
  "people": [
   "Joseph, the son of Jacob (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/joseph-sold/behold-dreamer-cometh",
  "act": "https://act.library.vanderbilt.edu/artworks/58469",
  "licence": "Public domain",
  "attribution": "Joseph Sent to Shechem by Jacob, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58470,
  "title": "Roundel Illustrating Episodes from the Biblical Story of Joseph",
  "artist": null,
  "date": "7th century",
  "where": "Metropolitan Museum of Art, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/roundeljoseph3bn5j8d/full",
  "refs": [
   "Genesis 37:1-4, 12-28"
  ],
  "days": [
   "Year A Proper 14th Sunday"
  ],
  "people": [
   "Joseph, the son of Jacob (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/joseph-sold/story-comes-full-circle",
  "act": "https://act.library.vanderbilt.edu/artworks/58470",
  "licence": "CC0",
  "attribution": "Roundel Illustrating Episodes from the Biblical Story of Joseph, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58471,
  "title": "Miriam's Song of Praise",
  "artist": "Hensel, Wilhelm, 1794-1861",
  "date": "1836",
  "where": "Royal Collection of the British Royal Family, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/miriamsong8rghm143/full",
  "refs": [
   "Exodus 15:1b-11, 20-21"
  ],
  "days": [
   "Year A Proper 19th Sunday"
  ],
  "people": [
   "Miriam (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Drums"
  ],
  "essay": "https://thevcs.org/song-miriam/composer-songs",
  "act": "https://act.library.vanderbilt.edu/artworks/58471",
  "licence": "Public domain",
  "attribution": "Hensel, Wilhelm, 1794-1861. Miriam's Song of Praise, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58472,
  "title": "Dance of Miriam and Preparation for Seder",
  "artist": null,
  "date": "ca. 1320-1330",
  "where": "British Library, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/dancemiriam58df01pm/full",
  "refs": [
   "Exodus 15:1b-11, 20-21"
  ],
  "days": [
   "Year A Proper 19th Sunday"
  ],
  "people": [
   "Miriam (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/song-miriam/frame-drum",
  "act": "https://act.library.vanderbilt.edu/artworks/58472",
  "licence": "Public domain",
  "attribution": "Dance of Miriam and Preparation for Seder, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58473,
  "title": "Bread plate 'Waste Not Want Not'",
  "artist": "Pugin, Augustus Welby Northmore, 1812-1852",
  "date": "ca. 1850",
  "where": "Cleveland Museum of Art, Cleveland, United States",
  "img": "https://act.library.vanderbilt.edu/download/Augustus_Northmore_Bread_plate_waste_not_want_not/full",
  "refs": [
   "Exodus 16:2-4, 9-15",
   "Exodus 16:2-15"
  ],
  "days": [
   "Year A Proper 20th Sunday",
   "Year B Proper 13th Sunday"
  ],
  "people": [],
  "subjects": [
   "Bread",
   "Visual Commentary on Scripture",
   "Manna"
  ],
  "essay": "https://thevcs.org/manna-desert/give-us-day",
  "act": "https://act.library.vanderbilt.edu/artworks/58473",
  "licence": "Public domain",
  "attribution": "Pugin, Augustus Welby Northmore, 1812-1852. Bread plate 'Waste Not Want Not', from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58474,
  "title": "Iconoclasts and the Crucifixion",
  "artist": null,
  "date": "ca. 850",
  "where": "State Historical Museum, Moscow, Russia",
  "img": "https://act.library.vanderbilt.edu/download/crucifixiconoclast84gh5k1b/full",
  "refs": [
   "Exodus 20:1-17"
  ],
  "days": [
   "Year B Lent 3rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Iconoclasm"
  ],
  "essay": "https://thevcs.org/second-commandment/vandalizing-byzantine-iconoclasts",
  "act": "https://act.library.vanderbilt.edu/artworks/58474",
  "licence": "Public domain",
  "attribution": "Iconoclasts and the Crucifixion, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58475,
  "title": "Icon on the Triumph of Orthodoxy",
  "artist": null,
  "date": "ca. 1400",
  "where": "British Museum, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/triumphorthodoxy4912dfvc/full",
  "refs": [
   "Exodus 20:1-17"
  ],
  "days": [
   "Year B Lent 3rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/second-commandment/victorious-icons",
  "act": "https://act.library.vanderbilt.edu/artworks/58475",
  "licence": "Public domain",
  "attribution": "Icon on the Triumph of Orthodoxy, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58476,
  "title": "Adoration of the Golden Calf",
  "artist": "Poussin, Nicolas, 1594?-1665",
  "date": "1633-1634",
  "where": "National Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/adorationcalf4t2y3h8p/full",
  "refs": [
   "Exodus 32:1-14"
  ],
  "days": [
   "Year A Proper 23rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Golden Calf"
  ],
  "essay": "https://thevcs.org/golden-calf/danger-and-therapy",
  "act": "https://act.library.vanderbilt.edu/artworks/58476",
  "licence": "Public domain",
  "attribution": "Poussin, Nicolas, 1594?-1665. Adoration of the Golden Calf, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58477,
  "title": "Israelites Worship the Golden Calf and Moses Breaks the Tablets",
  "artist": "William, de Brailes, active 13th century",
  "date": "ca. 1250",
  "where": "Walters Art Museum, Baltimore, United States",
  "img": "https://act.library.vanderbilt.edu/download/israelcalf3nvwx915/full",
  "refs": [
   "Exodus 32:1-14"
  ],
  "days": [
   "Year A Proper 23rd Sunday"
  ],
  "people": [
   "Moses (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Golden Calf"
  ],
  "essay": "https://thevcs.org/golden-calf/imaging-word",
  "act": "https://act.library.vanderbilt.edu/artworks/58477",
  "licence": "Public domain",
  "attribution": "William, de Brailes, active 13th century. Israelites Worship the Golden Calf and Moses Breaks the Tablets, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58478,
  "title": "Twilight in the Wilderness",
  "artist": "Church, Frederic Edwin, 1826-1900",
  "date": "1860",
  "where": "Cleveland Museum of Art, Cleveland, United States",
  "img": "https://act.library.vanderbilt.edu/download/twilightwilderness24ga01km/full",
  "refs": [
   "Deuteronomy 8:7-18",
   "isaiah 43:18-25"
  ],
  "days": [
   "Year B Epiphany 7th Sunday",
   "Year A Thanksgiving Day"
  ],
  "people": [],
  "subjects": [
   "Wilderness",
   "Visual Commentary on Scripture",
   "Covenant"
  ],
  "essay": "https://thevcs.org/remember-do-not-forget/complexity-land",
  "act": "https://act.library.vanderbilt.edu/artworks/58478",
  "licence": "Public domain",
  "attribution": "Church, Frederic Edwin, 1826-1900. Twilight in the Wilderness, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58604,
  "title": "Story of David and Goliath",
  "artist": "Pesellino, approximately 1422-1457",
  "date": "ca. 1445-1455",
  "where": "National Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/goli290fjn79u8tr54edrfv/full",
  "refs": [
   "Samuel I, 17:(1a, 4-11, 19-23), 32-49"
  ],
  "days": [
   "Year B Proper 7th Sunday"
  ],
  "people": [
   "David, King of Israel (Biblical figure)",
   "Goliath (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/david-and-goliath/alls-fair-love-and-war",
  "act": "https://act.library.vanderbilt.edu/artworks/58604",
  "licence": "Public domain",
  "attribution": "Pesellino, approximately 1422-1457. Story of David and Goliath, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58605,
  "title": "David",
  "artist": "Bernini, Gian Lorenzo, 1598-1680",
  "date": "1623-1624",
  "where": "Galleria Borghese, Rome, Italy",
  "img": "https://act.library.vanderbilt.edu/download/david9348ijh970hlljn/full",
  "refs": [
   "Samuel I, 17:(1a, 4-11, 19-23), 32-49"
  ],
  "days": [
   "Year B Proper 7th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/david-and-goliath/never-alone",
  "act": "https://act.library.vanderbilt.edu/artworks/58605",
  "licence": "CC0",
  "attribution": "Bernini, Gian Lorenzo, 1598-1680. David, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58613,
  "title": "Plate with the Battle of David and Goliath",
  "artist": null,
  "date": "629-630",
  "where": "Metropolitan Museum of Art, New York City, United States",
  "img": "https://act.library.vanderbilt.edu/download/davidsamuel3729tvbx/full",
  "refs": [
   "Samuel I, 17:(1a, 4-11, 19-23), 32-49"
  ],
  "days": [
   "Year B Proper 7th Sunday"
  ],
  "people": [
   "David, King of Israel (Biblical figure)",
   "Goliath (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/david-and-goliath/head-plate",
  "act": "https://act.library.vanderbilt.edu/artworks/58613",
  "licence": "CC BY-SA 3.0",
  "attribution": "Plate with the Battle of David and Goliath, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58614,
  "title": "Prophet Elijah in the Desert",
  "artist": "Bouts, Dieric, 1415-1475",
  "date": "1464-1468",
  "where": "St. Peter's Church, Leuven, Belgium",
  "img": "https://act.library.vanderbilt.edu/download/elijahdieric48jg92od/full",
  "refs": [
   "Kings I, 19:1-4, (5-7), 8-15a"
  ],
  "days": [
   "Year C Proper 7th Sunday",
   "Year B Proper 14th Sunday"
  ],
  "people": [
   "Elijah (Biblical figure)",
   "Angel (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Desert"
  ],
  "essay": "https://thevcs.org/prophet-elijah-wilderness/heavenly-food",
  "act": "https://act.library.vanderbilt.edu/artworks/58614",
  "licence": "Public domain",
  "attribution": "Bouts, Dieric, 1415-1475. Prophet Elijah in the Desert, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58615,
  "title": "Man in Oriental Costume (King Uzziah Stricken by Leprosy)",
  "artist": "Rembrandt Harmenszoon van Rijn, 1606-1669",
  "date": "1639",
  "where": "Chatsworth House, Bakewell, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/uzziah12is45or/full",
  "refs": [
   "Kings II, 5:1-14"
  ],
  "days": [
   "Year C Proper 9th Sunday",
   "Year B Epiphany 6th Sunday"
  ],
  "people": [
   "Uzziah, King of Israel (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Leprosy"
  ],
  "essay": "https://thevcs.org/healing-naaman/gehazis-kindred",
  "act": "https://act.library.vanderbilt.edu/artworks/58615",
  "licence": "Public domain",
  "attribution": "Rembrandt Harmenszoon van Rijn, 1606-1669. Man in Oriental Costume (King Uzziah Stricken by Leprosy), from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58618,
  "title": "Solomon and the Queen of Sheba",
  "artist": "Ghiberti, Lorenzo, 1378-1455",
  "date": "1425-1452",
  "where": "Florence Baptistery, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/ghibertiSolomon38gh56ao/full",
  "refs": [
   "Kings I, 10:1-13",
   "Chronicles II, 9:1-12"
  ],
  "days": [],
  "people": [
   "Solomon, King of Israel (Biblical figure)",
   "Queen of Sheba (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/arrival-queen-sheba/match-made-heaven",
  "act": "https://act.library.vanderbilt.edu/artworks/58618",
  "licence": "CC BY-SA 3.0",
  "attribution": "Ghiberti, Lorenzo, 1378-1455. Solomon and the Queen of Sheba, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58619,
  "title": "Ezra Reads the Law",
  "artist": "Schnorr von Carolsfeld, Julius, 1794-1872",
  "date": "1860",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/ezrapreaches043jk2i8/full",
  "refs": [
   "Nehemiah 8:1-3, 5-6, 8-10"
  ],
  "days": [
   "Year C Epiphany 3rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/meet-with-joy-sweet-jerusalem/words-words-words",
  "act": "https://act.library.vanderbilt.edu/artworks/58619",
  "licence": "Public domain",
  "attribution": "Schnorr von Carolsfeld, Julius, 1794-1872. Ezra Reads the Law, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58620,
  "title": "Hiker Above the Sea of Fog",
  "artist": "Friedrich, Caspar David, 1774-1840",
  "date": "ca. 1817",
  "where": "Hamburger Kunsthalle, Hamburg, Germany",
  "img": "https://act.library.vanderbilt.edu/download/wanderer043gil8f/full",
  "refs": [
   "Psalm 19"
  ],
  "days": [
   "Year B Lent 3rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Nature"
  ],
  "essay": "https://thevcs.org/heavens-are-telling/contemplating-gods-creation",
  "act": "https://act.library.vanderbilt.edu/artworks/58620",
  "licence": "Public domain",
  "attribution": "Friedrich, Caspar David, 1774-1840. Hiker Above the Sea of Fog, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58621,
  "title": "Pass at Faido",
  "artist": "Turner, J. M. W. (Joseph Mallord William), 1775-1851",
  "date": "ca. 1800-1845",
  "where": "Morgan Library & Museum, New York City, United States",
  "img": "https://act.library.vanderbilt.edu/download/gotthard1849aft5/full",
  "refs": [
   "Psalm 19"
  ],
  "days": [
   "Year B Lent 3rd Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Nature"
  ],
  "essay": "https://thevcs.org/heavens-are-telling/all-great-art-praise",
  "act": "https://act.library.vanderbilt.edu/artworks/58621",
  "licence": "Public domain",
  "attribution": "Turner, J. M. W. (Joseph Mallord William), 1775-1851. Pass at Faido, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58622,
  "title": "What Our Lord Saw from the Cross",
  "artist": "Tissot, James, 1836-1902",
  "date": "1886-1894",
  "where": "Brooklyn Museum, Brooklyn, United States",
  "img": "https://act.library.vanderbilt.edu/download/tissotCross04352jkl/full",
  "refs": [
   "John 18:1-19:42",
   "Psalm 22"
  ],
  "days": [
   "Year A Good Friday"
  ],
  "people": [],
  "subjects": [
   "Passion of Jesus Christ: Crucifixion of Jesus",
   "Visual Commentary on Scripture",
   "Suffering"
  ],
  "essay": "https://thevcs.org/great-cry/participation-suffering",
  "act": "https://act.library.vanderbilt.edu/artworks/58622",
  "licence": "Public domain",
  "attribution": "Tissot, James, 1836-1902. What Our Lord Saw from the Cross, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58623,
  "title": "Isenheim Altarpiece",
  "artist": "Grünewald, Matthias, active 16th century",
  "date": "ca. 1512-1516",
  "where": "Unterlinden Museum, Colmar, France",
  "img": "https://act.library.vanderbilt.edu/download/isenheim453fst89/full",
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
  "people": [],
  "subjects": [
   "Passion of Jesus Christ: Crucifixion of Jesus",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/great-cry/loneliness-desolation",
  "act": "https://act.library.vanderbilt.edu/artworks/58623",
  "licence": "Public domain",
  "attribution": "Grünewald, Matthias, active 16th century. Isenheim Altarpiece, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58624,
  "title": "Under the Wave off Kanagawa",
  "artist": "Katsushika, Hokusai, 1760-1849",
  "date": "ca. 1830-1832",
  "where": "Metropolitan Museum of Art, New York City, United States",
  "img": "https://act.library.vanderbilt.edu/download/kanagawa0934dhko/full",
  "refs": [
   "Psalm 43",
   "Psalm 42"
  ],
  "days": [
   "Year C Proper 7th Sunday"
  ],
  "people": [],
  "subjects": [
   "Despair",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/thirsting-god/terror-transience-transcendence",
  "act": "https://act.library.vanderbilt.edu/artworks/58624",
  "licence": "Public domain",
  "attribution": "Katsushika, Hokusai, 1760-1849. Under the Wave off Kanagawa, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58822,
  "title": "Impenetrable",
  "artist": "Hatoum, Mona, 1952-",
  "date": "2009",
  "where": "Solomon R. Guggenheim Museum, New York City, United States",
  "img": "https://act.library.vanderbilt.edu/download/impenetrable38gy9a1q/full",
  "refs": [
   "Ruth 3:1-5; 4:13-17"
  ],
  "days": [
   "Year B Proper 27th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Outcast"
  ],
  "essay": "https://thevcs.org/outsider-source-new-life/borders-and-boundaries",
  "act": "https://act.library.vanderbilt.edu/artworks/58822",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Hatoum, Mona, 1952-. Impenetrable, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.flickr.com/photos/sarahseverson/6109206931."
 },
 {
  "id": 58823,
  "title": "Visit of the Queen of Sheba to Solomon",
  "artist": "Tintoretto, Jacopo, 1518-1594",
  "date": "ca. 1545-1546",
  "where": "Bob Jones University Museum and Gallery, Greenville, United States",
  "img": "https://act.library.vanderbilt.edu/download/shebasolomon3gb1os98/full",
  "refs": [
   "Kings I, 10:1-13",
   "Chronicles II, 9:1-12"
  ],
  "days": [],
  "people": [
   "Solomon, King of Israel (Biblical figure)",
   "Queen of Sheba (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/arrival-queen-sheba/stage-set",
  "act": "https://act.library.vanderbilt.edu/artworks/58823",
  "licence": "CC BY-SA 4.0",
  "attribution": "Tintoretto, Jacopo, 1518-1594. Visit of the Queen of Sheba to Solomon, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58825,
  "title": "Marriage Feast at Cana",
  "artist": null,
  "date": "ca. 1310-1320",
  "where": "British Library, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/marriagecana30bw4m1p/full",
  "refs": [
   "John 2:1-11",
   "Psalm 69:7-10, (11-15), 16-18"
  ],
  "days": [
   "Year C Epiphany 2nd Sunday",
   "Year A Proper 7th Sunday"
  ],
  "people": [],
  "subjects": [
   "Marriage at Cana",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/cry-deliverance/neck",
  "act": "https://act.library.vanderbilt.edu/artworks/58825",
  "licence": "Public domain",
  "attribution": "Marriage Feast at Cana, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58826,
  "title": "Cueva de las Manos",
  "artist": null,
  "date": "11000-7000",
  "where": "Cueva de las Manos (Cave of the Hands), Santa Cruz, Argentina",
  "img": "https://act.library.vanderbilt.edu/download/cuevamanos85gh1tb3/full",
  "refs": [
   "Psalm 90:1-6, 13-17"
  ],
  "days": [
   "Year A Proper 25th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Hands"
  ],
  "essay": "https://thevcs.org/handwork/dwelling-place-all-generations",
  "act": "https://act.library.vanderbilt.edu/artworks/58826",
  "licence": "Public domain",
  "attribution": "Cueva de las Manos, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58828,
  "title": "Cottage",
  "artist": "Gogh, Vincent van, 1853-1890",
  "date": "1885",
  "where": "Van Gogh Museum, Amsterdam, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/cottage3nbuw928/full",
  "refs": [
   "Psalm 133"
  ],
  "days": [
   "Year B Proper 7th Sunday",
   "Year B Easter 2nd Sunday",
   "Year A Proper 15th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Family",
   "Dwelling",
   "Home"
  ],
  "essay": "https://thevcs.org/one/when-kindred-live-together?first=5091",
  "act": "https://act.library.vanderbilt.edu/artworks/58828",
  "licence": "Public domain",
  "attribution": "Gogh, Vincent van, 1853-1890. Cottage, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58829,
  "title": "Burghers of Calais",
  "artist": "Rodin, Auguste, 1840-1917",
  "date": "1884-1895",
  "where": "In front of the town hall of Calais, Calais, France",
  "img": "https://act.library.vanderbilt.edu/download/burgherscalais32gj94xp/full",
  "refs": [
   "Psalm 133"
  ],
  "days": [
   "Year B Proper 7th Sunday",
   "Year B Easter 2nd Sunday",
   "Year A Proper 15th Sunday"
  ],
  "people": [],
  "subjects": [
   "Martyrs",
   "Visual Commentary on Scripture",
   "Unity",
   "Selflessness"
  ],
  "essay": "https://thevcs.org/one/together-even-one?first=5091",
  "act": "https://act.library.vanderbilt.edu/artworks/58829",
  "licence": "CC BY-SA 3.0",
  "attribution": "Rodin, Auguste, 1840-1917. Burghers of Calais, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58847,
  "title": "St. Albans Psalter Initial S",
  "artist": null,
  "date": "ca. 1120-1130",
  "where": "Dombibliothek Hildesheim, Hildesheim, Germany",
  "img": "https://act.library.vanderbilt.edu/download/albanspsalter83rw25ns/full",
  "refs": [
   "Psalm 137"
  ],
  "days": [
   "Year C Proper 22nd Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Weeping",
   "Suffering",
   "Babylonian Exile"
  ],
  "essay": "https://thevcs.org/rivers-babylon/singing-and-scheming?first=2616",
  "act": "https://act.library.vanderbilt.edu/artworks/58847",
  "licence": "Public domain",
  "attribution": "St. Albans Psalter Initial S, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58848,
  "title": "Animalia Rationalia et Insecta (Ignis): Plate XII",
  "artist": "Hoefnagel, Joris, 1542-1601",
  "date": "ca. 1575-1580",
  "where": "National Gallery of Art (U.S.), Washington, United States",
  "img": "https://act.library.vanderbilt.edu/download/animalia93fpgk17/full",
  "refs": [
   "Psalm 145"
  ],
  "days": [
   "Year A Proper 13th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Nature"
  ],
  "essay": "https://thevcs.org/joris-hoefnagels-insects/double-take?first=2341",
  "act": "https://act.library.vanderbilt.edu/artworks/58848",
  "licence": "CC0",
  "attribution": "Hoefnagel, Joris, 1542-1601. Animalia Rationalia et Insecta (Ignis): Plate XII, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58849,
  "title": "Animalia Rationalia et Insecta (Ignis): Plate XI",
  "artist": "Hoefnagel, Joris, 1542-1601",
  "date": "ca. 1575-1580",
  "where": "National Gallery of Art (U.S.), Washington, United States",
  "img": "https://act.library.vanderbilt.edu/download/insecta3612vwtx/full",
  "refs": [
   "Psalm 145"
  ],
  "days": [
   "Year A Proper 13th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Nature",
   "Butterfly"
  ],
  "essay": "https://thevcs.org/joris-hoefnagels-insects/unusual-encounter?first=2341",
  "act": "https://act.library.vanderbilt.edu/artworks/58849",
  "licence": "CC0",
  "attribution": "Hoefnagel, Joris, 1542-1601. Animalia Rationalia et Insecta (Ignis): Plate XI, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58850,
  "title": "Animalia Rationalia et Insecta (Ignis): Plate XIV",
  "artist": "Hoefnagel, Joris, 1542-1601",
  "date": "ca. 1575-1580",
  "where": "National Gallery of Art (U.S.), Washington, United States",
  "img": "https://act.library.vanderbilt.edu/download/insectaxiv45tgpa19/full",
  "refs": [
   "Psalm 145"
  ],
  "days": [
   "Year A Proper 13th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Nature"
  ],
  "essay": "https://thevcs.org/thevcs.org/joris-hoefnagels-insects/words-and-deeds?first=2341",
  "act": "https://act.library.vanderbilt.edu/artworks/58850",
  "licence": "CC0",
  "attribution": "Hoefnagel, Joris, 1542-1601. Animalia Rationalia et Insecta (Ignis): Plate XIV, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58856,
  "title": "Wisdom Window",
  "artist": "Denny, Tom, 1956-",
  "date": "2012",
  "where": "St. Catherine's College, Cambridge, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/Tom_Denny_Wisdom_Window/full",
  "refs": [
   "Proverbs 8:1-4, 22-31"
  ],
  "days": [
   "Year C Trinity Sunday"
  ],
  "people": [
   "Wisdom"
  ],
  "subjects": [
   "Wisdom",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/whoever-finds-me-finds-life/road-wisdom?first=2971",
  "act": "https://act.library.vanderbilt.edu/artworks/58856",
  "licence": "Used by permission of the artist (non-commercial, with attribution)",
  "attribution": "Denny, Tom, 1956-. Wisdom Window, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: https://www.flickr.com/photos/8767316@N08/49575706062."
 },
 {
  "id": 58857,
  "title": "Portrait of Giovanna Tornabuoni",
  "artist": "Ghirlandaio, Domenico, 1449-1494",
  "date": "1489-1490",
  "where": "Thyssen-Bornemisza Museum, Madrid, Spain",
  "img": "https://act.library.vanderbilt.edu/download/Domenico_Ghirlandaio_Portrait_of_Giovanna_Tornabuoni/full",
  "refs": [
   "Proverbs 31:10-31"
  ],
  "days": [
   "Year B Proper 20th Sunday"
  ],
  "people": [],
  "subjects": [
   "Virtues",
   "Visual Commentary on Scripture",
   "Woman",
   "Beauty",
   "Good Works"
  ],
  "essay": "https://thevcs.org/wife-noble-character/more-precious-jewels?first=761",
  "act": "https://act.library.vanderbilt.edu/artworks/58857",
  "licence": "Public domain",
  "attribution": "Ghirlandaio, Domenico, 1449-1494. Portrait of Giovanna Tornabuoni, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58858,
  "title": "Katharina von Bora",
  "artist": "Koch, Nina",
  "date": "1999",
  "where": "Lutherhaus, Wittenberg, Germany",
  "img": "https://act.library.vanderbilt.edu/download/Nina_Koch_Katharina_Von_Bora/full",
  "refs": [
   "Proverbs 31:10-31"
  ],
  "days": [
   "Year B Proper 20th Sunday"
  ],
  "people": [],
  "subjects": [
   "Virtues",
   "Visual Commentary on Scripture",
   "Marriage",
   "Woman",
   "Good Works"
  ],
  "essay": "https://thevcs.org/wife-noble-character/breaking-new-ground?first=771",
  "act": "https://act.library.vanderbilt.edu/artworks/58858",
  "licence": "CC BY-SA 2.0",
  "attribution": "Koch, Nina. Katharina von Bora, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58859,
  "title": "Extensive Landscape with Ruins",
  "artist": "Ruisdael, Jacob van, 1628 or 1629-1682",
  "date": "ca. 1665-1670",
  "where": "National Gallery (Great Britain), London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/Jacob_Isaacksz_van_Ruisdael_An_Extensive_Landscape_with_a_Ruined_Castle_and_a_Village_Church/full",
  "refs": [
   "Ecclesiastes 1:2, 12-14; 2:18-23"
  ],
  "days": [
   "Year C Proper 13th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Vanitas"
  ],
  "essay": "https://thevcs.org/vanity-vanities/life-under-sun?first=2001",
  "act": "https://act.library.vanderbilt.edu/artworks/58859",
  "licence": "Public domain",
  "attribution": "Ruisdael, Jacob van, 1628 or 1629-1682. Extensive Landscape with Ruins, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58860,
  "title": "Vanitas Still Life with Self-Portrait",
  "artist": "Bailly, David, 1584-1657",
  "date": "1651",
  "where": "Museum De Lakenhal, Leiden, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/David_Bailly_Self_Portrait_with_Vanitas_Symbols/full",
  "refs": [
   "Ecclesiastes 1:2, 12-14; 2:18-23"
  ],
  "days": [
   "Year C Proper 13th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Vanitas",
   "Time",
   "Aging"
  ],
  "essay": "https://thevcs.org/vanity-vanities/recounting-time?first=2001",
  "act": "https://act.library.vanderbilt.edu/artworks/58860",
  "licence": "Public domain",
  "attribution": "Bailly, David, 1584-1657. Vanitas Still Life with Self-Portrait, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58861,
  "title": "Self-Portrait at the Easel",
  "artist": "Rembrandt Harmenszoon van Rijn, 1606-1669",
  "date": "1660",
  "where": "Louvre, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/Rembrandt_Self_Portrait_at_The_Easel/full",
  "refs": [
   "Ecclesiastes 3:1-13"
  ],
  "days": [
   "Year A New Year’s Day",
   "Year B New Year’s Day",
   "Year C New Year’s Day"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Work",
   "Time"
  ],
  "essay": "https://thevcs.org/everything-season/business-god-has-given?first=1471",
  "act": "https://act.library.vanderbilt.edu/artworks/58861",
  "licence": "Public domain",
  "attribution": "Rembrandt Harmenszoon van Rijn, 1606-1669. Self-Portrait at the Easel, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58862,
  "title": "Allegory of the City of Madrid",
  "artist": "Goya, Francisco, 1746-1828",
  "date": "1810",
  "where": "Museo de Historia de Madrid, Madrid, Spain",
  "img": "https://act.library.vanderbilt.edu/download/Goya_y_Lucientes,_Francisco_de_Allegory_of_the_City_of_Madrid_1810/full",
  "refs": [
   "Ecclesiastes 3:1-13"
  ],
  "days": [
   "Year A New Year’s Day",
   "Year B New Year’s Day",
   "Year C New Year’s Day"
  ],
  "people": [],
  "subjects": [
   "Angels",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/everything-season/reversals-fortune?first=1466",
  "act": "https://act.library.vanderbilt.edu/artworks/58862",
  "licence": "Public domain",
  "attribution": "Goya, Francisco, 1746-1828. Allegory of the City of Madrid, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58863,
  "title": "Parable of the Labourers in the Vineyard",
  "artist": "Rembrandt Harmenszoon van Rijn, 1606-1669",
  "date": "1637",
  "where": "Hermitage Museum, Saint Petersburg, Russia",
  "img": "https://act.library.vanderbilt.edu/download/labourersvineyard3m8g91wo/full",
  "refs": [
   "Isaiah 5:1-7"
  ],
  "days": [
   "Year C Proper 15th Sunday",
   "Year A Proper 22nd Sunday"
  ],
  "people": [],
  "subjects": [
   "Justice",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/song-vineyard/just-wages?first=5131",
  "act": "https://act.library.vanderbilt.edu/artworks/58863",
  "licence": "Public domain",
  "attribution": "Rembrandt Harmenszoon van Rijn, 1606-1669. Parable of the Labourers in the Vineyard, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58864,
  "title": "Saint Francis Receiving the Stigmata",
  "artist": "Giotto, 1266?-1337",
  "date": "1337",
  "where": "Basilica of Saint Francis of Assisi, Assisi, Italy",
  "img": "https://act.library.vanderbilt.edu/download/legendfrancis5gj1m0a8/full",
  "refs": [
   "Isaiah 6:1-8"
  ],
  "days": [
   "Year B Trinity Sunday"
  ],
  "people": [
   "Francis, of Assisi, 1182-1226"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/holy-holy-holy/theatre-divine-life?first=4386",
  "act": "https://act.library.vanderbilt.edu/artworks/58864",
  "licence": "Public domain",
  "attribution": "Giotto, 1266?-1337. Saint Francis Receiving the Stigmata, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58865,
  "title": "Throne of the Third Heaven of the Nations' Millennium General Assembly",
  "artist": "Hampton, James, 1909-1964",
  "date": "1950-1964",
  "where": "Smithsonian American Art Museum, Washington, United States",
  "img": "https://act.library.vanderbilt.edu/download/thirdheaven4ty8w2k/full",
  "refs": [
   "Isaiah 6:1-8"
  ],
  "days": [
   "Year B Trinity Sunday"
  ],
  "people": [],
  "subjects": [
   "Prophets",
   "Vision",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/holy-holy-holy/found-glory?first=4386",
  "act": "https://act.library.vanderbilt.edu/artworks/58865",
  "licence": "CC BY-SA 4.0",
  "attribution": "Hampton, James, 1909-1964. Throne of the Third Heaven of the Nations' Millennium General Assembly, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58866,
  "title": "Rue de l'Épicerie in Rouen, Effect of Sunlight",
  "artist": "Pissarro, Camille, 1830-1903",
  "date": "1898",
  "where": "Metropolitan Museum of Art, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/ruelepicerie8t9g4n5b/full",
  "refs": [
   "Isaiah 55:1-9"
  ],
  "days": [
   "Year A Proper 13th Sunday"
  ],
  "people": [],
  "subjects": [
   "Church",
   "City",
   "Visual Commentary on Scripture",
   "Covenant"
  ],
  "essay": "https://thevcs.org/return-again/economy-god?first=4661",
  "act": "https://act.library.vanderbilt.edu/artworks/58866",
  "licence": "Public domain",
  "attribution": "Pissarro, Camille, 1830-1903. Rue de l'Épicerie in Rouen, Effect of Sunlight, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58867,
  "title": "Christ in the Winepress",
  "artist": "Pinaigrier, Nicholas",
  "date": "1585-1606",
  "where": "Saint-Étienne-du-Mont, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/christwinepress7ty4f32d/full",
  "refs": [
   "Isaiah 63:7-9"
  ],
  "days": [
   "Year A Christmas 1st Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Transubstantiation"
  ],
  "essay": "https://thevcs.org/winepress/be-ready-pressing?first=1236",
  "act": "https://act.library.vanderbilt.edu/artworks/58867",
  "licence": "CC0",
  "attribution": "Pinaigrier, Nicholas. Christ in the Winepress, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58874,
  "title": "Altarpiece No. 1",
  "artist": "Klint, Hilma af, 1862-1944",
  "date": "1915",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/altarpiece18ugnc36/full",
  "refs": [
   "Thessalonians I, 5:1-11"
  ],
  "days": [
   "Year A Proper 28th Sunday"
  ],
  "people": [],
  "subjects": [
   "Spirituality"
  ],
  "essay": "https://thevcs.org/faith-hope-and-love/behold-i-tell-you-secret",
  "act": "https://act.library.vanderbilt.edu/artworks/58874",
  "licence": "Public domain",
  "attribution": "Klint, Hilma af, 1862-1944. Altarpiece No. 1, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 58894,
  "title": "Landscape with the Destruction of Sodom and Gomorrah",
  "artist": "Patinir, Joachim, approximately 1485-1524",
  "date": "c. 1520",
  "where": "Museum Boijmans Van Beuningen, Rotterdam, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/Joachim_Patinir_Landscape_with_the_Destruction_of_Sodom_and_Gomorrah/full",
  "refs": [
   "Genesis 19:1-29"
  ],
  "days": [],
  "people": [
   "Lot's Wife (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Fire",
   "RCL Daily Reading",
   "Judgement"
  ],
  "essay": "https://thevcs.org/lots-wife/lots-wife?first=4861",
  "act": "https://act.library.vanderbilt.edu/artworks/58894",
  "licence": "Public domain",
  "attribution": "Patinir, Joachim, approximately 1485-1524. Landscape with the Destruction of Sodom and Gomorrah, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59105,
  "title": "Valley of Dry Bones, Ezekiel",
  "artist": null,
  "date": "ca. 250",
  "where": "National Museum of Damascus, Damascus, Syria",
  "img": "https://act.library.vanderbilt.edu/download/ezekielValley48g01pdq/full",
  "refs": [
   "Ezekiel 37:1-14"
  ],
  "days": [
   "Year A Easter Vigil",
   "Year B Easter Vigil",
   "Year C Easter Vigil",
   "Year A Lent 5th  Sunday",
   "Year B Day of Pentecost"
  ],
  "people": [
   "Ezekiel (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/dry-bones/ancient-messianic-hope?first=1796",
  "act": "https://act.library.vanderbilt.edu/artworks/59105",
  "licence": "Public domain",
  "attribution": "Valley of Dry Bones, Ezekiel, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59106,
  "title": "Hymn to the Virgin",
  "artist": "Poulakēs, Theodōros, approximately 1622-1692",
  "date": "1650-1699",
  "where": "Benaki Museum, Athens, Greece",
  "img": "https://act.library.vanderbilt.edu/download/hymnvirgin1j0s9v4m/full",
  "refs": [
   "Daniel 7:1-3, 15-18"
  ],
  "days": [
   "Year B All Saints Day"
  ],
  "people": [
   "Mary, the mother of Jesus (Biblical figure)"
  ],
  "subjects": [
   "Prophecy",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/daniels-four-beasts/game?first=6471",
  "act": "https://act.library.vanderbilt.edu/artworks/59106",
  "licence": "Public domain",
  "attribution": "Poulakēs, Theodōros, approximately 1622-1692. Hymn to the Virgin, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59107,
  "title": "Slave Ship",
  "artist": "Turner, J. M. W. (Joseph Mallord William), 1775-1851",
  "date": "1840",
  "where": "Museum of Fine Arts, Boston, United States",
  "img": "https://act.library.vanderbilt.edu/download/slaveship7b1p92sx/full",
  "refs": [
   "Amos 5:18-24"
  ],
  "days": [
   "Year A Proper 27th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Slavery",
   "Sea",
   "Storm"
  ],
  "essay": "https://thevcs.org/dark-days/rolling-down-waters?first=4356",
  "act": "https://act.library.vanderbilt.edu/artworks/59107",
  "licence": "Public domain",
  "attribution": "Turner, J. M. W. (Joseph Mallord William), 1775-1851. Slave Ship, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59109,
  "title": "Downtrodden",
  "artist": "Kollwitz, Käthe Schmidt, 1867-1945",
  "date": "1900",
  "where": "Honolulu Museum of Art, Honolulu, United States",
  "img": "https://act.library.vanderbilt.edu/download/downtrodden6yuzk913/full",
  "refs": [
   "Amos 5:18-24"
  ],
  "days": [
   "Year A Proper 27th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Poverty",
   "Motherhood",
   "Injustice"
  ],
  "essay": "https://thevcs.org/flight-egypt/flight-night",
  "act": "https://act.library.vanderbilt.edu/artworks/59109",
  "licence": "Public domain",
  "attribution": "Kollwitz, Käthe Schmidt, 1867-1945. Downtrodden, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59110,
  "title": "Battle of Issus between Alexander and Darius III",
  "artist": null,
  "date": "ca. 100 BCE",
  "where": "National Archaeological Museum, Naples, Italy",
  "img": "https://act.library.vanderbilt.edu/download/battleissus5rf29pj8/full",
  "refs": [
   "Zechariah 9:9-12"
  ],
  "days": [
   "Year A Proper 9th Sunday"
  ],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Soldier",
   "War"
  ],
  "essay": "https://thevcs.org/oracle-worried-people/beware-greeks-bearing-arms?first=4991",
  "act": "https://act.library.vanderbilt.edu/artworks/59110",
  "licence": "Public domain",
  "attribution": "Battle of Issus between Alexander and Darius III, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59112,
  "title": "Landscape with the Destruction of Sodom and Gomorrah",
  "artist": "Patinir, Joachim, approximately 1485-1524",
  "date": "ca. 1520",
  "where": "Museum Boijmans Van Beuningen, Rotterdam, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/sodomgomorrah37tb10km/full",
  "refs": [
   "Genesis 19:1-29"
  ],
  "days": [],
  "people": [
   "Lot's Wife (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Fire",
   "RCL Daily Reading",
   "Judgement"
  ],
  "essay": "https://thevcs.org/lots-wife/lots-wife?first=4861",
  "act": "https://act.library.vanderbilt.edu/artworks/59112",
  "licence": "Public domain",
  "attribution": "Patinir, Joachim, approximately 1485-1524. Landscape with the Destruction of Sodom and Gomorrah, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59113,
  "title": "Dresden After the Bombardment",
  "artist": "Peter, Richard, 1895-1977",
  "date": "1945",
  "where": "View from the town hall tower with the allegory of kindness (sculpture by August Schreitmüller, 1908-10) (Image archived in Deutsche Fotothek in the Saxon State Library), Dresden, Germany",
  "img": "https://act.library.vanderbilt.edu/download/dresdenbombardment9ce2k18s/full",
  "refs": [
   "Genesis 19:1-29"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Fire",
   "RCL Daily Reading",
   "Judgement"
  ],
  "essay": "https://thevcs.org/lots-wife/lots-wife?first=4861",
  "act": "https://act.library.vanderbilt.edu/artworks/59113",
  "licence": "CC BY-SA 3.0 de",
  "attribution": "Peter, Richard, 1895-1977. Dresden After the Bombardment, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59114,
  "title": "Moses Rescued from the Waters",
  "artist": "Poussin, Nicolas, 1594?-1665",
  "date": "1638",
  "where": "Louvre, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/findingmoses74rg81mx/full",
  "refs": [
   "Exodus 2:1-10"
  ],
  "days": [],
  "people": [
   "Moses (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Finding of Moses",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/finding-moses/tranquility-restored?first=86",
  "act": "https://act.library.vanderbilt.edu/artworks/59114",
  "licence": "Public domain",
  "attribution": "Poussin, Nicolas, 1594?-1665. Moses Rescued from the Waters, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59115,
  "title": "Moses's Journey into Egypt and the Circumcision of His Son Eliezar",
  "artist": "Perugino, approximately 1450-1523",
  "date": "ca. 1482",
  "where": "Sistine Chapel, Vatican City",
  "img": "https://act.library.vanderbilt.edu/download/mosesjourney5t9d2m1k/full",
  "refs": [
   "Exodus 4:10-31"
  ],
  "days": [],
  "people": [
   "Moses (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/bridegroom-blood/unpacking-narrative?first=1",
  "act": "https://act.library.vanderbilt.edu/artworks/59115",
  "licence": "Public domain",
  "attribution": "Perugino, approximately 1450-1523. Moses's Journey into Egypt and the Circumcision of His Son Eliezar, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59116,
  "title": "Agnus-Dei: The Scapegoat",
  "artist": "Tissot, James, 1836-1902",
  "date": "ca. 1886-1894",
  "where": "Brooklyn Museum, Brooklyn, United States",
  "img": "https://act.library.vanderbilt.edu/download/agnusdei6h2k1s9p/full",
  "refs": [
   "Leviticus 16:1-5, 20-28"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Sacrifice",
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Sin"
  ],
  "essay": "https://thevcs.org/scaping-sin/painful-transference?first=756",
  "act": "https://act.library.vanderbilt.edu/artworks/59116",
  "licence": "Public domain",
  "attribution": "Tissot, James, 1836-1902. Agnus-Dei: The Scapegoat, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59117,
  "title": "Solomon Making a Sacrifice to the Idols",
  "artist": "Bourdon, Sebastien, 1616-1671",
  "date": "ca. 1646-1647",
  "where": "Louvre, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/solomonidols3trcj917/full",
  "refs": [
   "Deuteronomy 11:1-17"
  ],
  "days": [],
  "people": [
   "Solomon, King of Israel (Biblical figure)"
  ],
  "subjects": [
   "Idols",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/solomon-shadows/flagrante?first=2266",
  "act": "https://act.library.vanderbilt.edu/artworks/59117",
  "licence": "Public domain",
  "attribution": "Bourdon, Sebastien, 1616-1671. Solomon Making a Sacrifice to the Idols, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59118,
  "title": "Liberation of a Beleaguered City",
  "artist": null,
  "date": "ca. 400",
  "where": "Skulpturensammlung und das Museum für Byzantinische Kunst, Berlin, Germany",
  "img": "https://act.library.vanderbilt.edu/download/liberationcity3t8g9v2m/full",
  "refs": [
   "Joshua 10:16-27"
  ],
  "days": [],
  "people": [
   "Joshua (Biblical figure)"
  ],
  "subjects": [
   "Saints",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/longest-day/be-strong-and-good-courage?first=826",
  "act": "https://act.library.vanderbilt.edu/artworks/59118",
  "licence": "CC BY 3.0",
  "attribution": "Liberation of a Beleaguered City, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59119,
  "title": "Samson and Delilah",
  "artist": "Van Dyck, Anthony, 1599-1641",
  "date": "ca. 1628-1630",
  "where": "Kunsthistorisches Museum, Vienna, Austria",
  "img": "https://act.library.vanderbilt.edu/download/samsondelilah3t8m0s1i/full",
  "refs": [
   "Judges 16:1-22"
  ],
  "days": [],
  "people": [
   "Samson (Biblical figure)",
   "Delilah (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/samson-and-delilah/tragic-lovers?first=1111",
  "act": "https://act.library.vanderbilt.edu/artworks/59119",
  "licence": "Public domain",
  "attribution": "Van Dyck, Anthony, 1599-1641. Samson and Delilah, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59120,
  "title": "Judgment of Solomon",
  "artist": "Poussin, Nicolas, 1594?-1665",
  "date": "1649",
  "where": "Louvre, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/judgmentsolomon5b3f9s1x/full",
  "refs": [
   "Kings I, 3:16-28"
  ],
  "days": [],
  "people": [
   "Solomon, King of Israel (Biblical figure)"
  ],
  "subjects": [
   "Justice",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/wisdom-solomon/justice-or-compassion?first=6251",
  "act": "https://act.library.vanderbilt.edu/artworks/59120",
  "licence": "Public domain",
  "attribution": "Poussin, Nicolas, 1594?-1665. Judgment of Solomon, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59121,
  "title": "Queen Vashti Leaving the Royal Palace",
  "artist": "Lippi, Filippino, -1504",
  "date": "ca. 1480",
  "where": "Museo Home, Florence, Italy",
  "img": "https://act.library.vanderbilt.edu/download/queenvashti6hb01de4/full",
  "refs": [
   "Esther 1:1-21"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Disobedience",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/banished-vashti/what-price-dignity?first=3256",
  "act": "https://act.library.vanderbilt.edu/artworks/59121",
  "licence": "Public domain",
  "attribution": "Lippi, Filippino, -1504. Queen Vashti Leaving the Royal Palace, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59122,
  "title": "Esther",
  "artist": "Millais, John Everett, 1829-1896",
  "date": "ca. 1863-1865",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/esthermillais5y83vm9s/full",
  "refs": [
   "Esther 8:1-17"
  ],
  "days": [],
  "people": [
   "Esther (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/esther-pleads-her-people/turncoat?first=421",
  "act": "https://act.library.vanderbilt.edu/artworks/59122",
  "licence": "Public domain",
  "attribution": "Millais, John Everett, 1829-1896. Esther, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59123,
  "title": "Nocturne: Blue and Silver - Cremorne Lights",
  "artist": "Whistler, James McNeill, 1834-1903",
  "date": "1872",
  "where": "Tate, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/nocturneblue7360viwu/full",
  "refs": [
   "Job 28:12-28"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Suffering",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/where-shall-wisdom-be-found/long-rumours-wisdom?first=1036",
  "act": "https://act.library.vanderbilt.edu/artworks/59123",
  "licence": "Public domain",
  "attribution": "Whistler, James McNeill, 1834-1903. Nocturne: Blue and Silver - Cremorne Lights, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59124,
  "title": "Ships in Distress off a Rocky Coast",
  "artist": "Backhuysen, Ludolf, approximately 1630-1708",
  "date": "1867",
  "where": "National Gallery of Art, Washington, United States",
  "img": "https://act.library.vanderbilt.edu/download/shipsdistress38yt91jv/full",
  "refs": [
   "Job 28:12-28"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Danger"
  ],
  "essay": "https://thevcs.org/where-shall-wisdom-be-found/precarity?first=1036",
  "act": "https://act.library.vanderbilt.edu/artworks/59124",
  "licence": "Public domain",
  "attribution": "Backhuysen, Ludolf, approximately 1630-1708. Ships in Distress off a Rocky Coast, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59125,
  "title": "Study of Cirrus Clouds",
  "artist": "Constable, John, 1776-1837",
  "date": "ca. 1822",
  "where": "Victoria and Albert Museum, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/cirrusclouds2j9d0w1m/full",
  "refs": [
   "Job 28:12-28"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Clouds"
  ],
  "essay": "https://thevcs.org/where-shall-wisdom-be-found/stage-sun?first=1036",
  "act": "https://act.library.vanderbilt.edu/artworks/59125",
  "licence": "Public domain",
  "attribution": "Constable, John, 1776-1837. Study of Cirrus Clouds, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59126,
  "title": "Lady with Her Maidservant Holding a Letter",
  "artist": "Vermeer, Johannes, 1632-1675",
  "date": "1666-1667",
  "where": "Frick Collection, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/ladymaidservant46th19ab/full",
  "refs": [
   "Song of Solomon 3:1-11"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Woman",
   "RCL Daily Reading",
   "Mystery"
  ],
  "essay": "https://thevcs.org/soul-desire/nocturnal-movements?first=2126",
  "act": "https://act.library.vanderbilt.edu/artworks/59126",
  "licence": "Public domain",
  "attribution": "Vermeer, Johannes, 1632-1675. Lady with Her Maidservant Holding a Letter, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59127,
  "title": "Susanna and the Elders",
  "artist": "Tintoretto, 1518-1594",
  "date": "ca. 1555-1556",
  "where": "Kunsthistorisches Museum, Vienna, Austria",
  "img": "https://act.library.vanderbilt.edu/download/susannaelders73rf91qw/full",
  "refs": [
   "Song of Solomon 4:9-5:1"
  ],
  "days": [],
  "people": [
   "Susannah (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Garden",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/garden-earthly-and-heavenly-delights",
  "act": "https://act.library.vanderbilt.edu/artworks/59127",
  "licence": "Public domain",
  "attribution": "Tintoretto, 1518-1594. Susanna and the Elders, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59128,
  "title": "Story of Daniel and the Three Youths in the Fiery Furnace",
  "artist": "Konstantinos, Adrianoupolitis",
  "date": "ca. 1750-1799",
  "where": "Benaki Museum, Athens, Greece",
  "img": "https://act.library.vanderbilt.edu/download/danielyouths3921ghew/full",
  "refs": [
   "Daniel 3"
  ],
  "days": [],
  "people": [
   "Daniel (Biblical figure)",
   "Shadrach (Biblical figure)",
   "Meshach (Biblical figure)",
   "Abednego (Biblical figure)"
  ],
  "subjects": [
   "Martyrs",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/fiery-furnace/shelter-most-high?first=4791",
  "act": "https://act.library.vanderbilt.edu/artworks/59128",
  "licence": "Public domain",
  "attribution": "Konstantinos, Adrianoupolitis. Story of Daniel and the Three Youths in the Fiery Furnace, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59129,
  "title": "Belshazzar's Feast",
  "artist": "Martin, John, 1789-1854",
  "date": "1820",
  "where": "Yale Center for British Art, New Haven, United States",
  "img": "https://act.library.vanderbilt.edu/download/belshazzarsfeast1945gapd/full",
  "refs": [
   "Daniel 5:1-12",
   "Daniel 5:13-31"
  ],
  "days": [],
  "people": [
   "Daniel (Biblical figure)",
   "Belshazzar (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/writing-wall/writing-wall?first=4676",
  "act": "https://act.library.vanderbilt.edu/artworks/59129",
  "licence": "Public domain",
  "attribution": "Martin, John, 1789-1854. Belshazzar's Feast, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59130,
  "title": "Belshazzar's Feast",
  "artist": "Rembrandt Harmenszoon van Rijn, 1606-1669",
  "date": "ca. 1635-1638",
  "where": "National Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/belshazzarrembrandt36tghw21/full",
  "refs": [
   "Daniel 5:1-12"
  ],
  "days": [],
  "people": [
   "Belshazzar (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/writing-wall/writing-wall?first=4676",
  "act": "https://act.library.vanderbilt.edu/artworks/59130",
  "licence": "Public domain",
  "attribution": "Rembrandt Harmenszoon van Rijn, 1606-1669. Belshazzar's Feast, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59131,
  "title": "Meat Stall with the Holy Family Giving Alms",
  "artist": "Aertsen, Pieter, 1508-1575",
  "date": "1551",
  "where": "North Carolina Museum of Art, Raleigh, United States",
  "img": "https://act.library.vanderbilt.edu/download/meatstall5tyvc193/full",
  "refs": [
   "Hosea 4:1-19"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/time-change/they-shall-eat-not-be-satisfied?first=2296",
  "act": "https://act.library.vanderbilt.edu/artworks/59131",
  "licence": "Public domain",
  "attribution": "Aertsen, Pieter, 1508-1575. Meat Stall with the Holy Family Giving Alms, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59132,
  "title": "Fragment of the Alps",
  "artist": "Ruskin, John, 1819-1900",
  "date": "1854-1856",
  "where": "Harvard Art Museums, Cambridge, United States",
  "img": "https://act.library.vanderbilt.edu/download/fragmentsalps38fi10ax/full",
  "refs": [
   "Hosea 14:1-9"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Nature",
   "RCL Daily Reading",
   "Spirituality"
  ],
  "essay": "https://thevcs.org/gardened-god/divinity-detail?first=6116",
  "act": "https://act.library.vanderbilt.edu/artworks/59132",
  "licence": "Public domain",
  "attribution": "Ruskin, John, 1819-1900. Fragment of the Alps, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59134,
  "title": "Summer",
  "artist": "Wertinger, Hans, approximately 1465-1533",
  "date": "ca. 1525",
  "where": "National Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/summerwertinger392eds1b/full",
  "refs": [
   "Hosea 14:1-9"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Nature",
   "RCL Daily Reading",
   "Faithfulness"
  ],
  "essay": "https://thevcs.org/gardened-god/rendering-fruit?first=6111",
  "act": "https://act.library.vanderbilt.edu/artworks/59134",
  "licence": "Public domain",
  "attribution": "Wertinger, Hans, approximately 1465-1533. Summer, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59135,
  "title": "Forest Fire",
  "artist": "Piero, di Cosimo, 1462-1521",
  "date": "ca. 1505",
  "where": "Ashmolean Museum of Art and Archaeology, Oxford, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/forestfire35rgow19/full",
  "refs": [
   "Joel 1:1-20"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Animals",
   "Visual Commentary on Scripture",
   "Fire",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/landscapes-devastation/devouring-flames?first=116",
  "act": "https://act.library.vanderbilt.edu/artworks/59135",
  "licence": "Public domain",
  "attribution": "Piero, di Cosimo, 1462-1521. Forest Fire, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59136,
  "title": "Jonah",
  "artist": "Lorenzetto",
  "date": "ca. 1520",
  "where": "Chigi Chapel in the Basilica of Santa Maria del Popolo, Rome, Italy",
  "img": "https://act.library.vanderbilt.edu/download/jonahlorenzetto48fgt12d/full",
  "refs": [
   "Jonah 2:1-10"
  ],
  "days": [],
  "people": [
   "Jonah (Biblical figure)"
  ],
  "subjects": [
   "Hope",
   "Visual Commentary on Scripture",
   "Resurrection",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/jonah-and-whale/o-death-where-thy-sting?first=2586",
  "act": "https://act.library.vanderbilt.edu/artworks/59136",
  "licence": "CC BY 3.0",
  "attribution": "Lorenzetto. Jonah, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59137,
  "title": "Jonah and the Whale",
  "artist": "Lastman, Pieter, 1583-1633",
  "date": "1621",
  "where": "Museum Kunstpalast, Düsseldorf, Germany",
  "img": "https://act.library.vanderbilt.edu/download/jonahwhale3gbtu127/full",
  "refs": [
   "Jonah 2:1-10"
  ],
  "days": [],
  "people": [
   "Jonah (Biblical figure)"
  ],
  "subjects": [
   "Hope",
   "Visual Commentary on Scripture",
   "Resurrection",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/jonah-and-whale/deliverance-belongs-lord?first=2586",
  "act": "https://act.library.vanderbilt.edu/artworks/59137",
  "licence": "Public domain",
  "attribution": "Lastman, Pieter, 1583-1633. Jonah and the Whale, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59138,
  "title": "Jonah and the Whale",
  "artist": null,
  "date": "ca. 1400",
  "where": "Metropolitan Museum of Art, New York City, United States",
  "img": "https://act.library.vanderbilt.edu/download/jonahwhale10ryxm72/full",
  "refs": [
   "Jonah 2:1-10"
  ],
  "days": [],
  "people": [
   "Jonah (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Repentance",
   "Faithfulness"
  ],
  "essay": "https://thevcs.org/jonah-and-whale/faithful-repentance?first=2586",
  "act": "https://act.library.vanderbilt.edu/artworks/59138",
  "licence": "Public domain",
  "attribution": "Jonah and the Whale, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59140,
  "title": "Triptych with the Life Story of Solomon",
  "artist": null,
  "date": "ca. 1521",
  "where": "Mauritshuis, The Hague, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/triptychsolomon1497gyqc/full",
  "refs": [
   "Kings I, 11:26-40"
  ],
  "days": [],
  "people": [
   "Solomon, King of Israel (Biblical figure)"
  ],
  "subjects": [
   "Idolatry",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/solomons-idolatry",
  "act": "https://act.library.vanderbilt.edu/artworks/59140",
  "licence": "Public domain",
  "attribution": "Triptych with the Life Story of Solomon, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59141,
  "title": "Suicide of Saul",
  "artist": "Bruegel, Pieter, approximately 1525-1569",
  "date": "1562",
  "where": "Kunsthistorisches Museum, Vienna, Austria",
  "img": "https://act.library.vanderbilt.edu/download/suicidesaul35tp91sd/full",
  "refs": [
   "Chronicles I, 10:1-14"
  ],
  "days": [],
  "people": [
   "Saul (Biblical figure)"
  ],
  "subjects": [
   "Suicide",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/decisions-decisions/alone-again-naturally?first=2811",
  "act": "https://act.library.vanderbilt.edu/artworks/59141",
  "licence": "Public domain",
  "attribution": "Bruegel, Pieter, approximately 1525-1569. Suicide of Saul, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59142,
  "title": "Esther before Ahasuerus",
  "artist": "Guercino, 1591-1666",
  "date": "1639",
  "where": "University of Michigan Museum of Art, Ann Arbor, United States",
  "img": "https://act.library.vanderbilt.edu/download/estherahasuerus75tg92so/full",
  "refs": [
   "Esther 8:1-17"
  ],
  "days": [],
  "people": [
   "Esther (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/esther-pleads-her-people/paradoxes-power?first=416",
  "act": "https://act.library.vanderbilt.edu/artworks/59142",
  "licence": "Public domain",
  "attribution": "Guercino, 1591-1666. Esther before Ahasuerus, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59143,
  "title": "Christ as the Man of Sorrows",
  "artist": "Cranach, Lucas, 1472-1553",
  "date": "1537",
  "where": "Ludwig Roselius Museum, Bremen, Germany",
  "img": "https://act.library.vanderbilt.edu/download/christmansorrows64gm1q0a/full",
  "refs": [
   "Psalm 88"
  ],
  "days": [],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Man of Sorrows"
  ],
  "essay": "https://thevcs.org/psalters-darkest-hour/opening-darkness?first=2416",
  "act": "https://act.library.vanderbilt.edu/artworks/59143",
  "licence": "Public domain",
  "attribution": "Cranach, Lucas, 1472-1553. Christ as the Man of Sorrows, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59154,
  "title": "Prophet Zechariah",
  "artist": "Michelangelo Buonarroti, 1475-1564",
  "date": "1508-1512",
  "where": "Sistine Chapel, Vatican City",
  "img": "https://act.library.vanderbilt.edu/download/prophetzechariah39bu14sw/full",
  "refs": [
   "Zechariah 1:1-17"
  ],
  "days": [],
  "people": [
   "Zechariah (Biblical figure, Hebrew Bible)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/index.php/exalted-return-jerusalem/prophet?first=3796",
  "act": "https://act.library.vanderbilt.edu/artworks/59154",
  "licence": "Public domain",
  "attribution": "Michelangelo Buonarroti, 1475-1564. Prophet Zechariah, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59155,
  "title": "Re-building of the Temple in Jerusalem",
  "artist": "Doré, Gustave, 1832-1883",
  "date": "1886",
  "where": "Dore Bible",
  "img": "https://act.library.vanderbilt.edu/download/rebuildingtemple4781gtqp/full",
  "refs": [
   "Zechariah 1:1-17"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Temple",
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Labor"
  ],
  "essay": "https://thevcs.org/index.php/exalted-return-jerusalem/reconstruction?first=3796",
  "act": "https://act.library.vanderbilt.edu/artworks/59155",
  "licence": "Public domain",
  "attribution": "Doré, Gustave, 1832-1883. Re-building of the Temple in Jerusalem, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59156,
  "title": "Genealogy of Christ",
  "artist": "Herrad, of Landsberg, Abbess of Hohenburg, approximately 1130-1195",
  "date": "ca. 1175-1195",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/treejesse9012rtoc/full",
  "refs": [
   "Matthew 1:1-17"
  ],
  "days": [],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Tree of Jesse",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/genealogies-jesus/abraham-and-his-seed?first=6986",
  "act": "https://act.library.vanderbilt.edu/artworks/59156",
  "licence": "Public domain",
  "attribution": "Herrad, of Landsberg, Abbess of Hohenburg, approximately 1130-1195. Genealogy of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59157,
  "title": "Saint Matthew and the Angel",
  "artist": "Caravaggio, Michelangelo Merisi da, 1573-1610",
  "date": "1602",
  "where": "Formerly part of the Kaiser Friedrich Museum, Berlin, destroyed in WWII, 1945",
  "img": "https://act.library.vanderbilt.edu/download/matthewangel4r9d2m0x/full",
  "refs": [
   "Matthew 1:1-17"
  ],
  "days": [],
  "people": [
   "Angel (Biblical figure)",
   "Matthew, the Apostle (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/genealogies-jesus/caravaggios-first-inspiration?first=6996",
  "act": "https://act.library.vanderbilt.edu/artworks/59157",
  "licence": "Public domain",
  "attribution": "Caravaggio, Michelangelo Merisi da, 1573-1610. Saint Matthew and the Angel, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59158,
  "title": "Mosaic of Jesus and his ancestors (Genealogy of Christ)",
  "artist": null,
  "date": "1315-1321",
  "where": "Chora Church, Istanbul, Turkey",
  "img": "https://act.library.vanderbilt.edu/download/genealogyjesus35tg06mz/full",
  "refs": [
   "Matthew 1:1-17"
  ],
  "days": [],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/genealogies-jesus/descendants-christ-pantocrator?first=6996",
  "act": "https://act.library.vanderbilt.edu/artworks/59158",
  "licence": "CC BY-SA 3.0",
  "attribution": "Mosaic of Jesus and his ancestors (Genealogy of Christ), from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59338,
  "title": "Flight into Egypt",
  "artist": "Carpaccio, Vittore, 1455?-1525?",
  "date": "ca. 1515",
  "where": "National Gallery of Art, Washington, United States",
  "img": "https://act.library.vanderbilt.edu/download/Vittore_Carpaccio_The_Flight_into_Egypt-1500/full",
  "refs": [
   "Matthew 2:13-18"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Flight into Egypt",
   "Holy Family",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/flight-egypt/reading-landscape?first=316",
  "act": "https://act.library.vanderbilt.edu/artworks/59338",
  "licence": "Public domain",
  "attribution": "Carpaccio, Vittore, 1455?-1525?. Flight into Egypt, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59340,
  "title": "Triumph of the Innocents",
  "artist": "Hunt, William Holman, 1827-1910",
  "date": "ca. 1883",
  "where": "Tate Britain, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/William_Holman_Hunt_The_Triumph_of_the_Innocents/full",
  "refs": [
   "Matthew 2:13-23"
  ],
  "days": [
   "Year A Christmas 1st Sunday"
  ],
  "people": [],
  "subjects": [
   "Flight into Egypt",
   "Holy Family",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/light-egypt/revelation-dream?first=316",
  "act": "https://act.library.vanderbilt.edu/artworks/59340",
  "licence": "Public domain",
  "attribution": "Hunt, William Holman, 1827-1910. Triumph of the Innocents, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59341,
  "title": "Return of the Holy Family from Egypt",
  "artist": "Poussin, Nicolas, 1594?-1665",
  "date": "ca. 1628",
  "where": "Dulwich Picture Gallery, London, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/Nicolas_Poussin_The_Return_of_the_Holy_Family_from_Egypt/full",
  "refs": [
   "Matthew 2:13-23"
  ],
  "days": [
   "Year A Christmas 1st Sunday"
  ],
  "people": [],
  "subjects": [
   "Holy Family",
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/return-egypt/fateful-crossing?first=141",
  "act": "https://act.library.vanderbilt.edu/artworks/59341",
  "licence": "Public domain",
  "attribution": "Poussin, Nicolas, 1594?-1665. Return of the Holy Family from Egypt, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59343,
  "title": "Wheatfield with Crows",
  "artist": "Gogh, Vincent van, 1853-1890",
  "date": "1890",
  "where": "Van Gogh Museum, Amsterdam, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/Vincent_van_Gogh_Wheatfield_with_crows/full",
  "refs": [
   "Matthew 6:19-24",
   "Luke 12:22-31"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Birds",
   "RCL Daily Reading",
   "Field"
  ],
  "essay": "https://thevcs.org/seek-ye-first-kingdom-god/look-birds-air?first=6916",
  "act": "https://act.library.vanderbilt.edu/artworks/59343",
  "licence": "Public domain",
  "attribution": "Gogh, Vincent van, 1853-1890. Wheatfield with Crows, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59344,
  "title": "Vase of Tulips",
  "artist": "Cézanne, Paul, 1839-1906",
  "date": "ca. 1890",
  "where": "Art Institute of Chicago, Chicago, United States",
  "img": "https://act.library.vanderbilt.edu/download/Paul_Ce%CC%81zanne_The_Vase_of_Tulips/full",
  "refs": [
   "Matthew 6:19-24",
   "Luke 12:22-31"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Flowers",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/seek-ye-first-kingdom-god/consider-lilies-field?first=6916",
  "act": "https://act.library.vanderbilt.edu/artworks/59344",
  "licence": "Public domain",
  "attribution": "Cézanne, Paul, 1839-1906. Vase of Tulips, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59345,
  "title": "Christ Asleep during the Tempest",
  "artist": "Delacroix, Eugène, 1798-1863",
  "date": "ca. 1853",
  "where": "Metropolitan Museum of Art, New York, United States",
  "img": "https://act.library.vanderbilt.edu/download/Eugene_Delacroix_Christ_Asleep_During_the_Tempest/full",
  "refs": [
   "Luke 8:22-25",
   "Matthew 8:23-27"
  ],
  "days": [],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Disciples (Biblical figures)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Sea",
   "RCL Daily Reading",
   "Storm"
  ],
  "essay": "https://thevcs.org/calming-storm/interior-tempest?first=7121",
  "act": "https://act.library.vanderbilt.edu/artworks/59345",
  "licence": "Public domain",
  "attribution": "Delacroix, Eugène, 1798-1863. Christ Asleep during the Tempest, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59346,
  "title": "Healing of the Possessed Man of Gerasa",
  "artist": "Bril, Paul, 1554-1626",
  "date": "1601",
  "where": "Alte Pinakothek, Munich, Germany",
  "img": "https://act.library.vanderbilt.edu/download/Anonymous_Christ_healing_the_possessed_of_Gerasa_Milanese_workshop_c._968_AD/full",
  "refs": [
   "Mark 5:1-20",
   "Luke 8:26-39",
   "Matthew 8:28-9:1"
  ],
  "days": [
   "Year C Proper 7th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Demons",
   "Visual Commentary on Scripture",
   "Healing",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/gerasene-demoniac/whimsical-landscape?first=5756",
  "act": "https://act.library.vanderbilt.edu/artworks/59346",
  "licence": "Public domain",
  "attribution": "Bril, Paul, 1554-1626. Healing of the Possessed Man of Gerasa, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59347,
  "title": "Healing of the Possessed Man of Gerasa",
  "artist": null,
  "date": "ca. 962-968",
  "where": "Hessisches Landesmuseum Darmstadt, Darmstadt, Germany",
  "img": "https://act.library.vanderbilt.edu/download/healingpossessed45ghix90/full",
  "refs": [
   "Mark 5:1-20",
   "Luke 8:26-39",
   "Matthew 8:28-9:1"
  ],
  "days": [
   "Year C Proper 7th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Demons",
   "Visual Commentary on Scripture",
   "Healing",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/gerasene-demoniac/jesus-heals-gerasene-demoniac?first=5761",
  "act": "https://act.library.vanderbilt.edu/artworks/59347",
  "licence": "Public domain",
  "attribution": "Healing of the Possessed Man of Gerasa, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59349,
  "title": "Daughters of Edward Darley Boit",
  "artist": "Sargent, John Singer, 1856-1925",
  "date": "1882",
  "where": "Museum of Fine Arts, Boston, Boston, United States",
  "img": "https://act.library.vanderbilt.edu/download/John_Singer_Sargent_Daughters_of_Edward_Boit/full",
  "refs": [
   "Matthew 12:46-50"
  ],
  "days": [],
  "people": [],
  "subjects": [
   "Visual Commentary on Scripture",
   "Family",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/who-are-my-mother-and-my-brothers/unrelated-relations?first=7221",
  "act": "https://act.library.vanderbilt.edu/artworks/59349",
  "licence": "Public domain",
  "attribution": "Sargent, John Singer, 1856-1925. Daughters of Edward Darley Boit, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59350,
  "title": "Salome Dancing for Herod",
  "artist": "Horions, Hans",
  "date": "ca. 1634-1672",
  "where": "Rijksmuseum, Amsterdam, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/Hans_Horions_Salome_danst_voor_Herodes_Rijksmuseum_SK-A-804/full",
  "refs": [
   "Matthew 14:1-12"
  ],
  "days": [
   "Year A Proper 24th Sunday"
  ],
  "people": [
   "Herod Antipas, tetrarch of Galilee, ca.20 BC-40 AD",
   "Salome (Biblical figure)",
   "Herodias, wife of Herod Antipas, died ca.39"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading",
   "Dance"
  ],
  "essay": "https://thevcs.org/salomes-dance/piercing-gazes?first=6536",
  "act": "https://act.library.vanderbilt.edu/artworks/59350",
  "licence": "Public domain",
  "attribution": "Horions, Hans. Salome Dancing for Herod, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59351,
  "title": "Christ Walking on the Water",
  "artist": "Runge, Philipp Otto, 1777-1810",
  "date": "ca. 1806-1807",
  "where": "Hamburger Kunsthalle, Hamburg, Germany",
  "img": "https://act.library.vanderbilt.edu/download/Philipp_Otto_Runge_Petrus_auf_dem_Meer_Christ_walks_on_the_water_ca1806/full",
  "refs": [
   "Matthew 14:22-33"
  ],
  "days": [
   "Year A Proper 14th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)",
   "Peter, the Apostle (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Jesus Walks on Water"
  ],
  "essay": "https://thevcs.org/walking-water/those-peril-sea?first=5546",
  "act": "https://act.library.vanderbilt.edu/artworks/59351",
  "licence": "Public domain",
  "attribution": "Runge, Philipp Otto, 1777-1810. Christ Walking on the Water, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59352,
  "title": "Carrying of the Cross",
  "artist": "Martini, Simone, 1283-1344",
  "date": "ca. 1335",
  "where": "Louvre, Paris, France",
  "img": "https://act.library.vanderbilt.edu/download/Simone_Martini_Carrying_of_the_Cross/full",
  "refs": [
   "Matthew 16:21-28",
   "Luke 9:21-27"
  ],
  "days": [
   "Year A Proper 17th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Passion of Jesus Christ: Carrying the Cross",
   "Cross",
   "RCL Daily Reading",
   "Discipleship"
  ],
  "essay": "https://thevcs.org/forfeit-and-gain/if-any-would-come-after-me?first=6441",
  "act": "https://act.library.vanderbilt.edu/artworks/59352",
  "licence": "Public domain",
  "attribution": "Martini, Simone, 1283-1344. Carrying of the Cross, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59353,
  "title": "Christ Carrying the Cross",
  "artist": "Hemessen, Jan Sanders van, approximately 1500-approximately 1563",
  "date": "1553",
  "where": "Christian Museum, Esztergom, Hungary",
  "img": "https://act.library.vanderbilt.edu/download/Jan_van_Hemessen_Christ_Carrying_the_Cross_WGA11350/full",
  "refs": [
   "Matthew 16:21-28",
   "Luke 9:21-27"
  ],
  "days": [
   "Year A Proper 17th Sunday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Passion of Jesus Christ: Carrying the Cross",
   "Cross",
   "RCL Daily Reading",
   "Discipleship"
  ],
  "essay": "https://thevcs.org/forfeit-and-gain/son-man-will-also-be-ashamed?first=6446",
  "act": "https://act.library.vanderbilt.edu/artworks/59353",
  "licence": "Public domain",
  "attribution": "Hemessen, Jan Sanders van, approximately 1500-approximately 1563. Christ Carrying the Cross, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59354,
  "title": "Saint Peter Paying the Tribute with a Piece of Silver Found in a Fish",
  "artist": "Hayter, George Sir, 1792-1871",
  "date": "1817",
  "where": null,
  "img": "https://act.library.vanderbilt.edu/download/George_Hayter_SAINT_PETER_PAYING_THE_TRIBUTE_WITH_A_PIECE_OF_SILVER_FOUND_IN_A_FISH/full",
  "refs": [
   "Matthew 17:22-27"
  ],
  "days": [],
  "people": [
   "Peter, the Apostle (Biblical figure)"
  ],
  "subjects": [
   "RCL Daily Reading",
   "Tribute Money"
  ],
  "essay": "https://thevcs.org/tribute-money/hijacking-scripture?first=6596",
  "act": "https://act.library.vanderbilt.edu/artworks/59354",
  "licence": "Public domain",
  "attribution": "Hayter, George Sir, 1792-1871. Saint Peter Paying the Tribute with a Piece of Silver Found in a Fish, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59716,
  "title": "Samson",
  "artist": "Solomon Joseph Solomon",
  "date": "1886-1887",
  "where": "Walker Art Gallery, Liverpool, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/samsonsolomon4569vtaw/full",
  "refs": [
   "Judges 16:1-22"
  ],
  "days": [],
  "people": [
   "Samson (Biblical figure)",
   "Delilah (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/samson-and-delilah/exposed?first=1106",
  "act": "https://act.library.vanderbilt.edu/artworks/59716",
  "licence": "Public domain",
  "attribution": "Solomon Joseph Solomon. Samson, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59717,
  "title": "Betrayal of Christ",
  "artist": "Van Dyck, Anthony, 1599-1641",
  "date": "1618-1620",
  "where": "Bristol City Museum and Art Gallery, Bristol, United Kingdom",
  "img": "https://act.library.vanderbilt.edu/download/betrayaldyck39gb10me/full",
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
  "people": [
   "Jesus Christ (Biblical figure)",
   "Judas Iscariot (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Kiss of Judas"
  ],
  "essay": "https://thevcs.org/betrayal-christ/judas-must-you-betray-me-with-kiss?first=6006",
  "act": "https://act.library.vanderbilt.edu/artworks/59717",
  "licence": "Public domain",
  "attribution": "Van Dyck, Anthony, 1599-1641. Betrayal of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59718,
  "title": "Scenes from the Passion of Christ: The Agony in the Garden, the Crucifixion, and the Descent into Limbo triptych",
  "artist": "Andrea di Vanni d'Andrea, approximately 1332-approximately 1414",
  "date": "1380-1389",
  "where": "National Gallery of Art, Washington, United States",
  "img": "https://act.library.vanderbilt.edu/download/scenespassion5t9d2k3l/full",
  "refs": [
   "Matthew 27:11-54"
  ],
  "days": [
   "Year A Liturgy of Pass"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Passion of Jesus Christ: Crucifixion of Jesus",
   "Visual Commentary on Scripture"
  ],
  "essay": "https://thevcs.org/casting-lots/drawing-straws?first=5271",
  "act": "https://act.library.vanderbilt.edu/artworks/59718",
  "licence": "CC0",
  "attribution": "Andrea di Vanni d'Andrea, approximately 1332-approximately 1414. Scenes from the Passion of Christ: The Agony in the Garden, the Crucifixion, and the Descent into Limbo triptych, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59719,
  "title": "Lamentation of Christ",
  "artist": "Mantegna, Andrea, 1431-1506",
  "date": "ca. 1490",
  "where": "Pinacoteca di Brera, Milan, Italy",
  "img": "https://act.library.vanderbilt.edu/download/lamentationchrist4r9g02sp/full",
  "refs": [
   "Matthew 27:57-66"
  ],
  "days": [
   "Year A Holy Saturday",
   "Year B Holy Saturday",
   "Year C Holy Saturday"
  ],
  "people": [
   "Jesus Christ (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Passion of Jesus Christ: Entombment of Christ"
  ],
  "essay": "https://thevcs.org/flight-egypt/flight-night",
  "act": "https://act.library.vanderbilt.edu/artworks/59719",
  "licence": "Public domain",
  "attribution": "Mantegna, Andrea, 1431-1506. Lamentation of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59720,
  "title": "Ascension of Christ",
  "artist": "Mistr vyšebrodského cyklu",
  "date": "ca. 1350",
  "where": "National Gallery Prague, Prague, Czech Republic",
  "img": "https://act.library.vanderbilt.edu/download/ascensionmistr39ty10kx/full",
  "refs": [
   "Luke 24:44-53",
   "Mark 16:19-20"
  ],
  "days": [
   "Year A Lent 5th  Sunday",
   "Year B Easter 6th Sunday"
  ],
  "people": [],
  "subjects": [
   "Ascension of Christ",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/ascension/feet-last?first=5831",
  "act": "https://act.library.vanderbilt.edu/artworks/59720",
  "licence": "Public domain",
  "attribution": "Mistr vyšebrodského cyklu. Ascension of Christ, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59721,
  "title": "Transfiguration",
  "artist": "Theophanes the Greek and workshop",
  "date": "1400-1425",
  "where": "Tretyakov Gallery, Moscow, Russia",
  "img": "https://act.library.vanderbilt.edu/download/transfigurationtheophanes52th96sd/full",
  "refs": [
   "Mark 9:2-9",
   "Mark 9:2-8",
   "Luke 9:28-36"
  ],
  "days": [
   "Year B Lent 2nd Sunday",
   "Year B Transfiguration Sunday",
   "Year C Transfiguration Sunday",
   "Year C Lent 2nd Sunday"
  ],
  "people": [
   "Moses (Biblical figure)",
   "Jesus Christ (Biblical figure)",
   "Elijah (Biblical figure)"
  ],
  "subjects": [
   "Visual Commentary on Scripture",
   "Transfiguration of Jesus",
   "RCL Daily Reading"
  ],
  "essay": "https://thevcs.org/transfiguration-0/the-transfiguration",
  "act": "https://act.library.vanderbilt.edu/artworks/59721",
  "licence": "Public domain",
  "attribution": "Theophanes the Greek and workshop. Transfiguration, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 },
 {
  "id": 59753,
  "title": "Field with Flowers Near Arles",
  "artist": "Gogh, Vincent van, 1853-1890",
  "date": "1888",
  "where": "Van Gogh Museum, Amsterdam, Netherlands",
  "img": "https://act.library.vanderbilt.edu/download/Vincent_van_Gogh_Veld_met_bloemen_bij_Arles/full",
  "refs": [
   "Matthew 6:25-33",
   "Matthew 6:24-34"
  ],
  "days": [
   "Year A Epiphany 8th Sunday"
  ],
  "people": [],
  "subjects": [
   "Nature",
   "Flowers"
  ],
  "essay": "https://thevcs.org/parable-sower/there-went-out-sower-sow",
  "act": "https://act.library.vanderbilt.edu/artworks/59753",
  "licence": "Public domain",
  "attribution": "Gogh, Vincent van, 1853-1890. Field with Flowers Near Arles, from Art in the Christian Tradition, a project of the Vanderbilt University Divinity Library, Nashville, TN. Original source: Wikimedia Commons."
 }
];
