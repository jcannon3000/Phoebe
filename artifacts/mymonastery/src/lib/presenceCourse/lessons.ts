/**
 * The course's path: the book's own sections, one lesson each, in four units.
 * Plain data with no imports, so scripts/presence-course-pages.mts can read it
 * as well as the app (lib/presenceCourse).
 */
export type PresenceLesson = {
  slug: string;
  /** As the path and the reader name it. */
  name: string;
  /** Its section of the book (scripts/presence-course-text.json). */
  section: string;
  /** What this section is, as Phoebe says it on the lesson's opening slide after
   *  "This lesson is the First Letter." A sentence of its own. */
  about: string;
};
export type PresenceUnit = { key: string; title: string; emoji: string; blurb: string; lessons: PresenceLesson[] };

const L = (slug: string, name: string, section: string, about: string): PresenceLesson => ({ slug, name, section, about });

export const PRESENCE_UNITS: PresenceUnit[] = [
  {
    key: "conversations", title: "The Conversations", emoji: "🌳",
    blurb: "The preface, then four talks with Brother Lawrence, the cook of a Paris monastery, thought to have been written down by M. Beaufort. The first was on August 3, 1666.",
    lessons: [
      L("preface", "Preface", "preface", "It tells who Brother Lawrence was: a footman and a soldier who became a lay brother of the Carmelites in Paris."),
      L("first-conversation", "First Conversation", "c1", "It is their first meeting, on August 3, 1666: a bare tree in winter, and a great awkward fellow who broke everything."),
      L("second-conversation", "Second Conversation", "c2", "It is about doing little things for the love of God, from a straw picked up off the ground to a boat full of wine casks."),
      L("third-conversation", "Third Conversation", "c3", "It is about the foundation of his spiritual life, and why our trust in God honors Him."),
      L("fourth-conversation", "Fourth Conversation", "c4", "It is about how he went to God in the middle of his work, in the noise and clatter of the kitchen."),
    ],
  },
  {
    key: "letters-practice", title: "Letters on the Practice", emoji: "✉️",
    blurb: "His first letters: how he came to live in God's presence, told to friends who asked, and the hard years at the start.",
    lessons: [
      L("first-letter", "First Letter", "l1", "In it he tells the way he followed, on condition that the letter be shown to nobody."),
      L("second-letter", "Second Letter", "l2", "He asks a priest for his opinion: ten hard years, then peace, and a King who seats him at His table."),
      L("third-letter", "Third Letter", "l3", "It is for a soldier in danger: a little lifting up of the heart."),
      L("fourth-letter", "Fourth Letter", "l4", "It tells the joys of a brother who has lived with God for forty years, and of the torrent of grace we hold back."),
      L("fifth-letter", "Fifth Letter", "l5", "In it he says what he would preach, if he were a preacher."),
    ],
  },
  {
    key: "letters-beginning", title: "Letters for Beginning", emoji: "🕯️",
    blurb: "Counsel for anyone starting out, at any age: a little remembrance of God, wandering thoughts, and never leaving Him alone.",
    lessons: [
      L("sixth-letter", "Sixth Letter", "l6", "He writes to a friend in old age: better late than never."),
      L("seventh-letter", "Seventh Letter", "l7", "God asks no great matters of us, he says, and we can make an oratory of the heart."),
      L("eighth-letter", "Eighth Letter", "l8", "It is about wandering thoughts in prayer."),
      L("ninth-letter", "Ninth Letter", "l9", "It is about a sister who would go faster than grace, and why he always says the same thing."),
      L("tenth-letter", "Tenth Letter", "l10", "It is about a friend’s loss, and why we should never leave God alone."),
    ],
  },
  {
    key: "last-letters", title: "His Last Letters", emoji: "🕊️",
    blurb: "Written near the end of his life, mostly to a friend in a long illness. The last was sent days before he died.",
    lessons: [
      L("eleventh-letter", "Eleventh Letter", "l11", "He writes to a friend in pain: God is often nearer in sickness than in health."),
      L("twelfth-letter", "Twelfth Letter", "l12", "It is about suffering a little, as a child before a father."),
      L("thirteenth-letter", "Thirteenth Letter", "l13", "Love sweetens pains, he says."),
      L("fourteenth-letter", "Fourteenth Letter", "l14", "Knock, he says, and keep knocking."),
      L("fifteenth-letter", "Fifteenth Letter", "l15", "It is his last letter: seek God within."),
    ],
  },
];
