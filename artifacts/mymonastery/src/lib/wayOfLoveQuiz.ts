import { useEffect, useState } from "react";
import type { QuizQuestion } from "@/lib/studyWeek";
import { WOL_LESSONS } from "@/lib/wayOfLoveCourse";

/**
 * THE WAY OF LOVE, WITH QUESTIONS — A DEMO (owner, 2026-12-15: "Let's do a
 * demo of a course with questions … think about the copyright, but do it for
 * The Way of Love for Bishop Budde Season 1 … transcribe the episodes and come
 * up with 7 questions").
 *
 * Seven questions for each of Season 1's eight talks ("Experiencing Jesus
 * with Bishop Mariann", Diocese of Washington, 2018), keyed by the course's
 * lesson keys (lib/wayOfLoveCourse).
 *
 * COPYRIGHT. The talks were transcribed on a development Mac (Apple's
 * on-device speech recognizer) only to write these; no transcript is kept in
 * the repo or shipped. Every question is in Phoebe's own words and tests an
 * idea or a fact from the talk, not her phrasing; the only words quoted are
 * scripture's and a few-word phrase where the phrase is the point (Buechner's
 * "gladness", Samuel's "listening"). Before this leaves the admin-only demo,
 * ask the Diocese of Washington.
 *
 * Open to everyone since 2026-12-15 (pages/way-of-love-course).
 */
const QUIZ: Record<string, QuizQuestion[]> = {
  // Ep. 1 — Spiritual Practices for a Jesus-Focused Life
  intro: [
    {
      type: "choice",
      prompt: "Who first invited the whole Episcopal Church to take up the Way of Love as a rule of life?",
      options: ["Bishop Mariann Budde", "Presiding Bishop Michael Curry", "The Methodist pastor Adam Hamilton", "The writer Brian McLaren"],
      answer: 1,
      explain: "Presiding Bishop Michael Curry put the seven practices before the whole church; Bishop Budde took them up for her diocese.",
    },
    {
      type: "choice",
      prompt: "At a gathering of church leaders, what worry of Bishop Curry's left the room silent?",
      options: [
        "That Sunday attendance had fallen too far",
        "That worship had become too formal",
        "That too few Episcopalians had known God's love as real for themselves",
        "That the church spent too much on its buildings",
      ],
      answer: 2,
      explain: "He wondered whether people hesitate to speak of Jesus because they don't yet know him as real for them. You can't share what you don't have.",
    },
    {
      type: "truefalse",
      statement: "Bishop Budde admits that on most days her default is to act as though everything depends on her.",
      answer: true,
      explain: "She confesses that she often tries to live and lead by her own power and wisdom, and sees the same habit across the diocese.",
    },
    {
      type: "choice",
      prompt: "Which image of Jesus does she turn to, to say we aren't meant to do this on our own strength?",
      options: ["The good shepherd", "The vine and its branches", "The light of the world", "The bread of life"],
      answer: 1,
      explain: "Jesus is the vine, the source of our strength; we are branches who pass on what we receive from him.",
    },
    {
      type: "truefalse",
      statement: "She says the seven practices mostly call for dramatic gestures.",
      answer: false,
      explain: "Mostly they are small daily steps whose effect is felt over time, like a habit kept for the sake of lifelong health.",
    },
    {
      type: "choice",
      prompt: "How much time does she say the first three practices (turn, learn, pray) can take each day?",
      options: ["About an hour", "Two or three minutes", "Ten to fifteen minutes", "A whole morning once a week"],
      answer: 2,
      explain: "Ten to fifteen minutes is where she starts again whenever she has strayed, working up to about twenty.",
    },
    {
      type: "blank",
      before: "Rest isn't something we earn by finishing our work. She calls Sabbath our",
      after: "as children of God.",
      answer: "birthright",
      bank: ["reward", "duty", "birthright", "privilege"],
      explain: "Sabbath is given, not earned: a birthright of God's children.",
    },
  ],

  // Ep. 2 — Turn
  turn: [
    {
      type: "choice",
      prompt: "In her telling, which comes first in our relationship with God?",
      options: ["Our decision to follow Jesus", "Learning what the church teaches", "God's love for us", "Being confirmed"],
      answer: 2,
      explain: "The relationship begins from God's side, the way a parent loves a child long before the child can love back. Our response comes second.",
    },
    {
      type: "choice",
      prompt: "Which Gospel story does she tell to show how Jesus turns toward us first?",
      options: [
        "Simon letting down his nets after a night of catching nothing",
        "Zacchaeus climbing a tree",
        "The woman at the well",
        "The prodigal son coming home",
      ],
      answer: 0,
      explain: "In Luke, Jesus borrows Simon's boat, then asks him to put out into deep water; the catch is more than the nets can hold.",
    },
    {
      type: "truefalse",
      statement: "Simon's first response to the huge catch was to celebrate.",
      answer: false,
      explain: "He felt unworthy to be in the presence of someone holy. Jesus knew all about him and wanted Simon himself, not his boat.",
    },
    {
      type: "choice",
      prompt: "About how old was she when a kind friend took her to church and she first turned toward Jesus?",
      options: ["Eight", "Fifteen", "Twenty-five", "Forty"],
      answer: 1,
      explain: "At about fifteen, a friend who spoke of Jesus as someone kind invited her to church, and she went forward.",
    },
    {
      type: "choice",
      prompt: "What rule of thumb did her Episcopal priest give her for thinking about God?",
      options: [
        "Read a chapter of the Bible before deciding anything",
        "Trust whatever the church has always taught",
        "If you wouldn't do something because it isn't loving, God wouldn't either",
        "Pray about every question for a week",
      ],
      answer: 2,
      explain: "God is the source of all love, so what isn't loving or kind isn't God's way. Bishop Curry says something similar: if it's not about love, it's not about God.",
    },
    {
      type: "choice",
      prompt: "When does she suggest a daily turn toward Jesus?",
      options: ["Only on Sundays", "Just before sleep", "At lunch", "After waking and before checking your phone"],
      answer: 3,
      explain: "A breath, a word of thanks and a request for guidance, before the day's screens take over.",
    },
    {
      type: "truefalse",
      statement: "She describes turning to Jesus as a decision made once and for all.",
      answer: false,
      explain: "Turning is a daily commitment, and a journey that changes and grows as we do. We turn again for forgiveness and for help.",
    },
  ],

  // Ep. 3 — Learn
  learn: [
    {
      type: "choice",
      prompt: "Which prayer from the Book of Common Prayer does she walk through, line by line?",
      options: ["The Lord's Prayer", "A General Thanksgiving", "The Collect for Purity", "The Prayer of St. Francis"],
      answer: 1,
      explain: "She knows the General Thanksgiving (BCP p. 836) by heart, and uses it to show how much of life God teaches us through.",
    },
    {
      type: "truefalse",
      statement: "She says that what is not loving is not of God, even when someone speaks in God's name.",
      answer: true,
      explain: "God is love, so a lack of love doesn't come from God, whoever claims to speak for God.",
    },
    {
      type: "choice",
      prompt: "In Joan Chittister's childhood story, why was young Joan sure her teacher was wrong?",
      options: [
        "She had read otherwise in the Bible",
        "The teacher didn't know her father",
        "Her priest had told her so",
        "She had dreamed about it",
      ],
      answer: 1,
      explain: "Told that everyone who wasn't Catholic was damned, she knew her Protestant father, and so knew it couldn't be true.",
    },
    {
      type: "choice",
      prompt: "What is her husband's lifelong passion, the work she calls his vocation?",
      options: ["Gardening", "Studying birds", "Playing music", "Woodworking"],
      answer: 1,
      explain: "He can identify thousands of birds by sight and song; it is the work that satisfies and delights him.",
    },
    {
      type: "choice",
      prompt: "If you've never read a Gospel from start to finish, which does she suggest beginning with?",
      options: ["Matthew", "Mark", "Luke", "John"],
      answer: 2,
      explain: "Luke. She warns that John is the most complex, though any is fine read with openness and prayer.",
    },
    {
      type: "choice",
      prompt: "After her time on a food bank's board, which Gospel story became part of her own story?",
      options: ["The loaves and the fish", "The wedding at Cana", "Calming the storm", "The widow's mite"],
      answer: 0,
      explain: "Her offering felt far too small, yet others received far more. Jesus asks only for what we have and does with it what only he can do.",
    },
    {
      type: "truefalse",
      statement: "She recommends reading several chapters of scripture each day.",
      answer: false,
      explain: "A paragraph or two, a story, no more than a chapter. Read the text, and then let the text read you.",
    },
  ],

  // Ep. 4 — Pray
  pray: [
    {
      type: "choice",
      prompt: "How does the Book of Common Prayer describe prayer, as she quotes it?",
      options: [
        "Reciting the appointed prayers",
        "Responding to God, by thought and by deeds, with or without words",
        "A solemn request for help",
        "A duty owed each morning and evening",
      ],
      answer: 1,
      explain: "It is a reminder that God begins the conversation, and we respond.",
    },
    {
      type: "choice",
      prompt: "On her way to bless a family's new house, why did she turn the car around?",
      options: [
        "She had forgotten the prayer book and didn't feel she could pray without it",
        "She had forgotten the holy water",
        "The family wasn't home",
        "She had the wrong address",
      ],
      answer: 0,
      explain: "Embarrassed, she resolved to grow more comfortable praying aloud without a text.",
    },
    {
      type: "choice",
      prompt: "Who said he felt he was praying with his feet on the march from Selma to Montgomery?",
      options: ["C.S. Lewis", "Abraham Joshua Heschel", "Richard Foster", "Martin Luther King Jr."],
      answer: 1,
      explain: "Rabbi Heschel answered Dr. King's call in 1965. We pray with our actions as well as our words.",
    },
    {
      type: "choice",
      prompt: "How long does she suggest a daily prayer time be at the start?",
      options: ["About ten minutes", "Two minutes", "Forty-five minutes", "An hour"],
      answer: 0,
      explain: "Start small. Prayer's fruit comes from faithfulness, not length.",
    },
    {
      type: "blank",
      before: "After saying all that's on your heart, she suggests young Samuel's prayer: Speak, Lord, your servant is",
      after: "— and then wait in silence.",
      answer: "listening",
      bank: ["waiting", "ready", "listening", "here"],
      explain: "From 1 Samuel 3. Then wait, in silence, for whatever comes, now or later.",
    },
    {
      type: "truefalse",
      statement: "She says prayer most often works by giving us what we ask for.",
      answer: false,
      explain: "More often the answer is grace to accept what we can't change. As C.S. Lewis put it, prayer changes us.",
    },
    {
      type: "choice",
      prompt: "What advice does she pass on from the pastor Adam Weber about how to pray?",
      options: [
        "Keep it formal and use the prayer book",
        "Keep it simple, honest and short",
        "Pray only when you feel close to God",
        "Write every prayer down first",
      ],
      answer: 1,
      explain: "Nothing you say will shock God. There's nothing to gain from being more religious than you are.",
    },
  ],

  // Ep. 5 — Worship
  worship: [
    {
      type: "choice",
      prompt: "What does the Greek word Eucharist mean?",
      options: ["Communion", "Thanksgiving", "Remembrance", "Supper"],
      answer: 1,
      explain: "At the Eucharist we remember and take part in Jesus' last meal with his disciples.",
    },
    {
      type: "choice",
      prompt: "Which Gospel story sits at the heart of this talk?",
      options: [
        "The feeding of the five thousand",
        "The wedding at Cana",
        "Two disciples on the road to Emmaus",
        "Jesus washing the disciples' feet",
      ],
      answer: 2,
      explain: "A stranger walks with them, opens the scriptures, and is known to them in the breaking of bread.",
    },
    {
      type: "truefalse",
      statement: "On the road to Emmaus, the two disciples knew Jesus as soon as he began to walk with them.",
      answer: false,
      explain: "They didn't recognize him until he took the bread and blessed it. Not recognizing him is, she says, the classic Christian experience.",
    },
    {
      type: "choice",
      prompt: "Which practice did Marcus Borg call the single most important?",
      options: [
        "Reading the Bible daily",
        "Fasting",
        "Belonging to a congregation that nourishes you even as it stretches you",
        "Giving away a tenth of your income",
      ],
      answer: 2,
      explain: "If your church leaves you hungry, Borg advised, find one that makes your heart glad.",
    },
    {
      type: "choice",
      prompt: "What were Jesus' first followers called, before they were known as Christians?",
      options: ["People of the Way", "Nazarenes", "The Twelve", "Children of light"],
      answer: 0,
      explain: "Christianity is first a way of life, she says, more than a system of belief.",
    },
    {
      type: "truefalse",
      statement: "The church she finally chose had every quality on the list she had made.",
      answer: false,
      explain: "It had none of them. She simply knew, walking in, that she was home.",
    },
    {
      type: "blank",
      before: "She says weekly worship is important but rarely",
      after: ", so other claims often seem to come first.",
      answer: "urgent",
      bank: ["easy", "urgent", "convenient", "enjoyable"],
      explain: "What's lost when the weekly rhythm goes is hard to notice at first, but it takes its toll.",
    },
  ],

  // Ep. 6 — Bless
  bless: [
    {
      type: "choice",
      prompt: "Who is believed to have first said \"God bless you\" after a sneeze?",
      options: ["St. Benedict", "Pope Gregory the Great", "St. Patrick", "Martin Luther"],
      answer: 1,
      explain: "In the sixth century, when sneezing could be a sign of the plague.",
    },
    {
      type: "truefalse",
      statement: "She notes that people often call themselves blessed even in the hardest circumstances.",
      answer: true,
      explain: "Saying I'm blessed depends less on what's happening than on how we receive it.",
    },
    {
      type: "choice",
      prompt: "Lying on a bike trail after a fall, which parable came to her mind?",
      options: ["The lost sheep", "The prodigal son", "The good Samaritan", "The sower"],
      answer: 2,
      explain: "People passed by until one woman stopped. What she remembers most is her kindness.",
    },
    {
      type: "choice",
      prompt: "The blessing that begins \"The Lord bless you and keep you\" is named for whom?",
      options: ["Moses", "Aaron", "David", "Abraham"],
      answer: 1,
      explain: "Moses' brother Aaron speaks it, in the book of Numbers.",
    },
    {
      type: "choice",
      prompt: "How did the poet John O'Donohue describe a blessing?",
      options: [
        "A promise of good fortune",
        "A prayer only clergy may say",
        "A circle of light drawn around a person, to protect and strengthen",
        "A reward for faithfulness",
      ],
      answer: 2,
      explain: "Anyone can bless. She tries to say a word of affirmation whenever she says goodbye.",
    },
    {
      type: "blank",
      before: "Wrestling through the night in Genesis, Jacob will not let the stranger go unless he",
      after: "him.",
      answer: "blesses",
      bank: ["forgives", "names", "frees", "blesses"],
      explain: "We wrestle with hard things we wouldn't choose until the blessing shows itself.",
    },
    {
      type: "truefalse",
      statement: "She believes God sends hardship in order to bless us.",
      answer: false,
      explain: "She finds that hard to believe. But God sends lifelines in the hardest times, and naming them can change us.",
    },
  ],

  // Ep. 7 — Go
  go: [
    {
      type: "choice",
      prompt: "Which reluctant prophet ran the other way when God told him where to go?",
      options: ["Elijah", "Jeremiah", "Jonah", "Amos"],
      answer: 2,
      explain: "Jonah fled from Nineveh, ended up inside a great fish, and said yes the second time.",
    },
    {
      type: "truefalse",
      statement: "Jonah was glad when God showed mercy to Nineveh.",
      answer: false,
      explain: "It irritated him. Still, he went, and the people were spared.",
    },
    {
      type: "choice",
      prompt: "Whose prayer begins by admitting he has no idea where he is going?",
      options: ["Thomas Merton", "C.S. Lewis", "Frederick Buechner", "Henri Nouwen"],
      answer: 0,
      explain: "Merton warns that thinking we follow God's will doesn't mean we do. Too much certainty can be dangerous.",
    },
    {
      type: "choice",
      prompt: "Which parable ends with Jesus telling the questioner to go and do likewise?",
      options: ["The talents", "The good Samaritan", "The rich fool", "The mustard seed"],
      answer: 1,
      explain: "Asked which of the three was a neighbor, the lawyer named the one who showed compassion.",
    },
    {
      type: "blank",
      before: "When God leads us where we most want to go, Frederick Buechner calls it following the voice of our own",
      after: "— a desire that is of God.",
      answer: "gladness",
      bank: ["conscience", "calling", "longing", "gladness"],
      explain: "Our deep desires are of God; when that path opens, we're meant to take it.",
    },
    {
      type: "truefalse",
      statement: "She says a call to go can be a call to go deeper while staying right where we are.",
      answer: true,
      explain: "It may be the neighborhood or the job we already have that makes us more human.",
    },
    {
      type: "choice",
      prompt: "What does she call the greatest truth about going?",
      options: [
        "We must answer yes the first time",
        "Only clergy are truly called",
        "The road ahead is always clear",
        "We never go alone",
      ],
      answer: 3,
      explain: "Jesus is always with us, and God doesn't expect us to get it right every time.",
    },
  ],

  // Ep. 8 — Rest
  rest: [
    {
      type: "choice",
      prompt: "When she asked people in her diocese, which practice did nearly everyone find hardest?",
      options: ["Go", "Pray", "Rest", "Learn"],
      answer: 2,
      explain: "Some felt guilty resting; some said they had been raised to work.",
    },
    {
      type: "choice",
      prompt: "Our word Sabbath comes from which Hebrew word?",
      options: ["Shalom", "Shabbat", "Selah", "Hesed"],
      answer: 1,
      explain: "Shabbat is patterned on the seventh day of creation, when God rested.",
    },
    {
      type: "truefalse",
      statement: "She says the call to rest always comes before acts of compassion.",
      answer: false,
      explain: "Jesus healed on the Sabbath. The Sabbath was made for people, not people for the Sabbath.",
    },
    {
      type: "choice",
      prompt: "After teaching and feeding the crowd all day, what did Jesus do?",
      options: [
        "Preached on into the night",
        "Sent the disciples on and went off alone to rest and pray",
        "Went straight to Jerusalem",
        "Fed another crowd the next morning",
      ],
      answer: 1,
      explain: "He set aside his rest when the need was real, and then returned to it.",
    },
    {
      type: "choice",
      prompt: "What did her spiritual director warn her about?",
      options: [
        "Choosing work over rest so habitually that every call seems urgent",
        "Praying too long each morning",
        "Taking too many days off",
        "Reading too much about prayer",
      ],
      answer: 0,
      explain: "She calls it the tyranny of the urgent: tired, we lose perspective, and those closest to us pay for it.",
    },
    {
      type: "blank",
      before: "Rabbi Heschel speaks of Sabbath rest as the",
      after: "of time.",
      answer: "redemption",
      bank: ["keeping", "redemption", "measure", "spending"],
      explain: "Spacious time, not killed or filled to the brim, where we can be present to ourselves, each other and God.",
    },
    {
      type: "truefalse",
      statement: "She says she already keeps a full weekly day of Sabbath.",
      answer: false,
      explain: "Not yet. She hopes to one day; for now, small restful practices like a candle at dinner, a walk or a bike ride.",
    },
  ],
};

/** The course page's way back. */
export const WOL_COURSE_PATH = "/way-of-love-course";

/** One lesson's quiz, named for its practice, or null if it has none. */
export function wolQuizFor(key: string): { name: string; questions: QuizQuestion[] } | null {
  const qs = QUIZ[key];
  if (!qs?.length) return null;
  const lesson = WOL_LESSONS.find((l) => l.key === key);
  const name = lesson ? (key === "intro" ? "The Way of Love" : `To ${lesson.practice}`) : "The Way of Love";
  return { name, questions: qs };
}

/**
 * EACH QUIZ'S OWN RESULT (owner, 2026-12-15: "each episode has 2 vertical
 * cards. First it's the episode, and then it's the quiz"). Listening still
 * completes the lesson (lib/courseProgress); the quiz keeps its own record,
 * under the course prefix that logout wipes (guestSeed), shared between
 * devices by lib/courseSync.
 */
const RESULTS_KEY = "phoebe:course:way-of-love:quiz:v1";
const RESULTS_EVENT = "phoebe:wol-quiz";
export type WolQuizResult = { right: number; total: number; at: string };

export function readWolQuizResults(): Record<string, WolQuizResult> {
  try {
    const v = JSON.parse(localStorage.getItem(RESULTS_KEY) || "{}");
    return v && typeof v === "object" ? (v as Record<string, WolQuizResult>) : {};
  } catch { return {}; }
}

/** The latest try stands (a retake replaces it). */
export function recordWolQuiz(key: string, right: number, total: number): void {
  try {
    const all = readWolQuizResults();
    all[key] = { right, total, at: new Date().toISOString() };
    localStorage.setItem(RESULTS_KEY, JSON.stringify(all));
    window.dispatchEvent(new Event(RESULTS_EVENT));
  } catch { /* private mode: the quiz still ran */ }
}

export function useWolQuizResults(): Record<string, WolQuizResult> {
  const [r, setR] = useState(readWolQuizResults);
  useEffect(() => {
    const sync = () => setR(readWolQuizResults());
    window.addEventListener(RESULTS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(RESULTS_EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return r;
}
