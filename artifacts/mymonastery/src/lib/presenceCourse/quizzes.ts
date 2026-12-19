/**
 * Each lesson's four questions, written by hand from the Revell translation:
 * a choice, a word to fill in, true or false, a choice — the Saints lessons'
 * pattern. The right option is written FIRST; lib/presenceCourse shuffles the
 * order once per lesson. Names and facts are the book's own.
 */
import type { QuizQuestion } from "@/lib/studyWeek";

export const PRESENCE_QUIZZES: Record<string, QuizQuestion[]> = {
  preface: [
    { type: "choice", prompt: "Before he became a lay brother, Nicholas Herman had been…", options: ["a footman and a soldier", "a priest and a teacher", "a farmer and a monk", "a merchant and a sailor"], answer: 0, explain: "He was admitted a lay brother among the barefooted Carmelites at Paris in 1666, and afterwards known as Brother Lawrence." },
    { type: "blank", before: "His conversion came from the sight, in midwinter, of a dry and leafless", after: ".", answer: "tree", bank: ["tree", "field", "river", "garden"], explain: "He was about eighteen. The thought of the leaves and fruit spring would bring showed him the providence and power of God." },
    { type: "truefalse", statement: "The preface says he lived his life as an owner, not as a steward.", answer: false, explain: "The reverse: he lived it “as a pilgrim, as a steward and not as an owner.”" },
    { type: "choice", prompt: "Who is thought to have written down the Conversations?", options: ["M. Beaufort, a grand vicar", "Brother Lawrence himself", "the prior of his monastery", "a lay brother in the kitchen"], answer: 0, explain: "The preface says they are supposed to have been written by M. Beaufort, a grand vicar, on whose cardinal’s recommendation the letters were first published." },
  ],
  "first-conversation": [
    { type: "choice", prompt: "What did he say he was like as a footman?", options: ["a great awkward fellow who broke everything", "the most careful servant in the house", "a proud man who refused orders", "a quiet man who never spoke"], answer: 0, explain: "He had been footman to M. Fieubert, the treasurer." },
    { type: "blank", before: "He said it was a shameful thing to quit God’s conversation, to think of", after: "and fooleries.", answer: "trifles", bank: ["trifles", "money", "tomorrow", "others"], explain: "We should establish ourselves in a sense of God’s presence by continually conversing with Him." },
    { type: "truefalse", statement: "He entered the monastery expecting to suffer for his faults, but found nothing but satisfaction there.", answer: true, explain: "He thought he would be made to smart for his awkwardness. God disappointed him: he met with nothing but satisfaction." },
    { type: "choice", prompt: "When he heard of the sins and miseries of the world, what did he do?", options: ["prayed for sinners, then gave himself no further trouble", "wrote to the king about them", "left the monastery to preach", "fasted until he was ill"], answer: 0, explain: "Knowing God could remedy the mischief when He pleased, he prayed and left it with Him. He was only surprised there was not more." },
  ],
  "second-conversation": [
    { type: "choice", prompt: "What small thing did he say it pleased him to do for the love of God?", options: ["take up a straw from the ground", "light the chapel candles", "wash the brothers’ feet", "ring the morning bell"], answer: 0, explain: "Seeking God only, and nothing else, not even His gifts." },
    { type: "blank", before: "Sent to Burgundy to buy wine, he was lame, and could only get about the boat by rolling himself over the", after: ".", answer: "casks", bank: ["casks", "oars", "sacks", "ropes"], explain: "An unwelcome task, but he told God it was His business he was about, and found it very well performed." },
    { type: "truefalse", statement: "For four years he was troubled by the belief that he would be damned.", answer: true, explain: "He resolved to act purely for the love of God whatever became of him. At last he saw the trouble came from want of faith." },
    { type: "choice", prompt: "How long had he worked in the kitchen, which he naturally disliked?", options: ["fifteen years", "one year", "five years", "forty years"], answer: 0, explain: "Doing everything there for the love of God, and praying for grace to do his work well, he had found everything easy." },
  ],
  "third-conversation": [
    { type: "choice", prompt: "What did he say was the foundation of his spiritual life?", options: ["a high notion and esteem of God in faith", "strict fasting and penance", "long study of theology", "obedience to a director"], answer: 0, explain: "Once he had that, his only care was to reject every other thought and do all his actions for the love of God." },
    { type: "blank", before: "The trust we put in God", after: "Him much, and draws down great graces.", answer: "honors", bank: ["honors", "costs", "tests", "surprises"], explain: "One of the shortest lines in the Conversations." },
    { type: "truefalse", statement: "He felt more united to God in his outward work than when he left it for devotion in retirement.", answer: true, explain: "His work did not divert him from God; it was where he was most united to Him." },
    { type: "choice", prompt: "Why, he said, do many people not advance in the Christian life?", options: ["they stick in penances and exercises and neglect the love of God", "they read too many books", "they do not go to church enough", "they live too far from a monastery"], answer: 0, explain: "They mistake the means for the end, which is the love of God." },
  ],
  "fourth-conversation": [
    { type: "choice", prompt: "Where did he possess God as tranquilly as if he were on his knees at the blessed sacrament?", options: ["in the noise and clatter of his kitchen", "in the chapel at night", "in the garden at dawn", "in his cell, alone"], answer: 0, explain: "“The time of business does not with me differ from the time of prayer,” with several people calling for different things at once." },
    { type: "blank", before: "Our sanctification did not depend upon", after: "our works, but on doing for God’s sake what we commonly do for our own.", answer: "changing", bank: ["changing", "multiplying", "hiding", "finishing"], explain: "Many mistake the means for the end, he said, addicting themselves to certain works." },
    { type: "truefalse", statement: "He thought the times of prayer ought to be very different from other times.", answer: false, explain: "He called that a great delusion: we are bound to adhere to God by action in the time of action as by prayer in the time of prayer." },
    { type: "choice", prompt: "When he found he had done his work badly, what did he do?", options: ["asked pardon, and set his mind right again without being discouraged", "did penance for a week", "stopped working until he felt holy", "confessed it to the whole community"], answer: 0, explain: "He went on with the practice of the presence of God as if he had never left it." },
  ],
  "first-letter": [
    { type: "choice", prompt: "On what condition did he agree to write this letter?", options: ["that it be shown to nobody", "that it be published", "that his friend visit him", "that it be read aloud"], answer: 0, explain: "He wrote only because his friend asked so earnestly." },
    { type: "blank", before: "Finding many different methods in books, he resolved to give the all for the", after: ".", answer: "all", bank: ["all", "few", "best", "rest"], explain: "He gave himself wholly to God, and renounced for the love of Him everything that was not He." },
    { type: "truefalse", statement: "He began to live as if there were none but God and himself in the world.", answer: true, explain: "He worshipped Him as often as he could, and recalled his mind whenever it wandered." },
    { type: "choice", prompt: "How did he sometimes see himself before God?", options: ["as a poor criminal at the feet of his judge", "as a soldier before his captain", "as a student before a teacher", "as a stranger at an inn"], answer: 0, explain: "At other times he beheld God in his heart as his Father." },
  ],
  "second-letter": [
    { type: "choice", prompt: "For how long did he say he suffered at the start?", options: ["ten years", "two years", "twenty years", "forty years"], answer: 0, explain: "Afraid he was not devoted enough, with his past sins always before him. Then he found himself changed all at once, with a profound inward peace." },
    { type: "blank", before: "Sometimes I consider myself there as a stone before a", after: ", whereof he is to make a statue.", answer: "carver", bank: ["carver", "king", "potter", "painter"], explain: "He asks God to form His perfect image in his soul." },
    { type: "truefalse", statement: "In his picture of the King, the King punishes him for his crimes.", answer: false, explain: "Far from chastising him, the King embraces him, seats him at His table, serves him with His own hands and gives him the key of His treasures." },
    { type: "choice", prompt: "Why did he write to this priest?", options: ["he hadn’t found his way of life in books, and wanted his opinion", "to ask for money for the monastery", "to leave the kitchen", "to invite him to visit"], answer: 0, explain: "“For greater security, I shall be glad to know your thoughts concerning it.”" },
  ],
  "third-letter": [
    { type: "choice", prompt: "Who is this letter mostly concerned for?", options: ["a soldier, daily in danger", "a sick sister", "a young priest", "a grieving widow"], answer: 0, explain: "Mr. —, who had a good will, “a little of the world, and a great deal of youth.”" },
    { type: "blank", before: "A little lifting up of the", after: "suffices.", answer: "heart", bank: ["heart", "voice", "hands", "eyes"], explain: "One act of inward worship, even on a march, is a prayer very acceptable to God." },
    { type: "truefalse", statement: "He thought short prayers on a march would weaken a soldier’s courage.", answer: false, explain: "Far from lessening a soldier’s courage, they best serve to fortify it." },
    { type: "choice", prompt: "What did he say no one would notice?", options: ["little inward acts of worship, repeated often in the day", "a soldier leaving his post to pray", "a prayer book in his pack", "a long fast"], answer: 0, explain: "“Nothing is easier than to repeat often in the day these little internal adorations.”" },
  ],
  "fourth-letter": [
    { type: "choice", prompt: "Whose experience does this letter describe?", options: ["“one of our society,” about forty years in religion", "a famous bishop", "a hermit in the desert", "the king’s chaplain"], answer: 0, explain: "He tells it of a brother, but it is very likely his own." },
    { type: "blank", before: "When God finds a soul with a lively faith, His graces flow there like a", after: ".", answer: "torrent", bank: ["torrent", "breeze", "candle", "song"], explain: "And we stop that torrent by the little value we set on it." },
    { type: "truefalse", statement: "He wrote that not to advance in the spiritual life is to go back.", answer: true, explain: "“But those who have the gale of the Holy Spirit go forward even in sleep.”" },
    { type: "choice", prompt: "If the vessel of our soul is tossed with winds and storms, what should we do?", options: ["awake the Lord, who reposes in it", "row harder", "turn back to shore", "wait for morning"], answer: 0, explain: "“He will quickly calm the sea.”" },
  ],
  "fifth-letter": [
    { type: "choice", prompt: "If he were a preacher, what would he preach above all other things?", options: ["the practice of the presence of God", "the fear of hell", "the duty of almsgiving", "the lives of the saints"], answer: 0, explain: "And were he a director, he would advise all the world to do it, “so necessary do I think it, and so easy too.”" },
    { type: "blank", before: "For the right practice of it, the heart must be", after: "of all other things.", answer: "empty", bank: ["empty", "full", "tired", "afraid"], explain: "God will possess the heart alone." },
    { type: "truefalse", statement: "He advised the practice mainly because it is so pleasant.", answer: false, explain: "Nothing is sweeter, he says, but “it is not pleasure which we ought to seek”: do it from love, and because God would have us." },
    { type: "choice", prompt: "Who had asked for prayers?", options: ["a sister preparing to make her profession", "his friend’s mother", "a sick soldier", "a novice in his kitchen"], answer: 0, explain: "He asks that she make her sacrifice in the view of God’s love alone." },
  ],
  "sixth-letter": [
    { type: "choice", prompt: "What does he tell his friend about starting the practice in old age?", options: ["it is better late than never", "it is too late to begin", "only the young can learn it", "wait until you are well"], answer: 0, explain: "He had sent a little book on it, and wanted to hear what his friend thought." },
    { type: "blank", before: "We must serve God in a holy", after: ", recalling our mind to Him mildly and with tranquility.", answer: "freedom", bank: ["freedom", "fear", "silence", "order"], explain: "No violent constraint: do our business faithfully, without trouble or disquiet." },
    { type: "truefalse", statement: "He says that once we are with God, our end, it is useless to return to the means.", answer: true, explain: "Forms of devotion are means; when we are with Him, we can go on with Him in praise, adoration, desire or thanks." },
    { type: "choice", prompt: "What if the practice feels like lost time at first?", options: ["go on, and resolve to persevere in it to death", "stop and try another method", "ask a director’s permission", "keep it for Sundays"], answer: 0, explain: "“You must do yourself violence” against the reluctance of nature." },
  ],
  "seventh-letter": [
    { type: "choice", prompt: "What does he say God requires of us?", options: ["no great matters: a little remembrance of Him from time to time", "long hours in church every day", "giving away all we own", "a pilgrimage"], answer: 0, explain: "A little adoration; asking His grace; offering Him our sufferings; thanking Him. Even at meals, and in company." },
    { type: "blank", before: "We may make an", after: "of our heart, to retire into from time to time and converse with Him.", answer: "oratory", bank: ["oratory", "altar", "library", "garden"], explain: "An oratory is a small chapel. Everyone is capable of this conversation with God, some more, some less." },
    { type: "truefalse", statement: "He tells his friend that to be with God we must always be at church.", answer: false, explain: "“It is not necessary for being with God to be always at church.”" },
    { type: "choice", prompt: "How old does he say they are?", options: ["his friend nearly sixty-four, himself almost eighty", "both about forty", "his friend thirty, himself fifty", "both over ninety"], answer: 0, explain: "“We have but little time to live… Let us live and die with God.”" },
  ],
  "eighth-letter": [
    { type: "choice", prompt: "How does he tell us to hold ourselves in prayer before God?", options: ["like a dumb or paralytic beggar at a rich man’s gate", "like a soldier at attention", "like a child reciting a lesson", "like a judge weighing a case"], answer: 0, explain: "Not with many words: long discourses are often what makes the mind wander." },
    { type: "blank", before: "As the will is", after: "of all our faculties, she must recall them, and carry them to God.", answer: "mistress", bank: ["mistress", "servant", "enemy", "guest"], explain: "Our mind is extremely roving; the will brings it back." },
    { type: "truefalse", statement: "He advises many words in prayer, to keep the mind from wandering.", answer: false, explain: "“Many words and long discourses being often the occasions of wandering.”" },
    { type: "choice", prompt: "What is one way to keep the mind calm in the time of prayer?", options: ["not to let it wander too far at other times", "to pray only at night", "to read before praying", "to pray standing up"], answer: 0, explain: "Think of God often through the day, and it is easy to keep the mind still when you pray." },
  ],
  "ninth-letter": [
    { type: "choice", prompt: "What does he say of the sister who seemed full of good will?", options: ["she would go faster than grace", "she was too slow", "she should leave the convent", "she prayed too little"], answer: 0, explain: "“One does not become holy all at once.”" },
    { type: "blank", before: "We must", after: "before we can love.", answer: "know", bank: ["know", "suffer", "work", "wait"], explain: "To know God we must often think of Him; and when we love Him, we will think of Him often, for our heart will be with our treasure." },
    { type: "truefalse", statement: "He admits he is always saying the same thing.", answer: true, explain: "“It is true, for this is the best and easiest method I know.”" },
    { type: "choice", prompt: "How long had he and his friend lived the religious life?", options: ["about forty years", "about ten years", "about twenty years", "about sixty years"], answer: 0, explain: "He is filled with shame at how little he has advanced, and says: let us begin in earnest." },
  ],
  "tenth-letter": [
    { type: "choice", prompt: "What would we think rude to do to a friend who came to visit?", options: ["leave them alone", "offer them nothing to eat", "talk too much", "ask them to leave early"], answer: 0, explain: "“Why then must God be neglected?” He is always near us: leave Him not alone." },
    { type: "blank", before: "We ought to love our friends, but without encroaching upon the love due to", after: ", which must be the principal.", answer: "God", bank: ["God", "family", "country", "ourselves"], explain: "Written of Mr. —, who had lost a friend he was perhaps too attached to." },
    { type: "truefalse", statement: "He found the letter to Mr. — easy to write.", answer: false, explain: "“I have had a good deal of difficulty to bring myself to write to Mr. —.”" },
    { type: "choice", prompt: "When does he ask his friend to think of God?", options: ["by day, by night, at work and even at play", "only at the hours of prayer", "only on Sundays and feasts", "only in trouble"], answer: 0, explain: "“This is the glorious employment of a Christian.”" },
  ],
  "eleventh-letter": [
    { type: "choice", prompt: "What does he pray for his suffering friend?", options: ["strength and patience to bear the pains as long as God pleases", "to be delivered from the pains at once", "a better physician", "a long life"], answer: 0, explain: "“I do not pray that you may be delivered from your pains.”" },
    { type: "blank", before: "God is often, in some sense, nearer to us in", after: "than in health.", answer: "sickness", bank: ["sickness", "church", "youth", "sleep"], explain: "He calls God the sovereign Physician of both soul and body." },
    { type: "truefalse", statement: "He tells his sick friend, “I envy you.”", answer: true, explain: "Pains would be a paradise to him if he suffered with God, and the greatest pleasures hell without Him." },
    { type: "choice", prompt: "What comforts him in this life, near its end?", options: ["that he sees God by faith", "that his work is finished", "that he is well thought of", "that he has few pains"], answer: 0, explain: "So clearly that he could sometimes say, “I believe no more, but I see.”" },
  ],
  "twelfth-letter": [
    { type: "choice", prompt: "How should his friend ask God, in the height of suffering, to be made like His will?", options: ["humbly and affectionately, as a child his father", "boldly, as a lawyer before a judge", "quietly, as a servant to a master", "once, and never again"], answer: 0, explain: "Offer Him your pains; adore Him in your infirmities." },
    { type: "blank", before: "God never forsakes us until we have first", after: "Him.", answer: "forsaken", bank: ["forsaken", "found", "known", "thanked"], explain: "“Let us fear to leave Him. Let us be always with Him.”" },
    { type: "truefalse", statement: "He says that while all the world suffers, he feels joys so great he can scarce contain them.", answer: true, explain: "And he, he says, deserves the severest discipline." },
    { type: "choice", prompt: "Why does God often let us suffer a little, he says?", options: ["to purify our souls and keep us with Him", "to punish us for our sins", "to test whether we will leave", "to teach us medicine"], answer: 0, explain: "“GOD often permits that we should suffer a little to purify our souls and oblige us to continue with Him.”" },
  ],
  "thirteenth-letter": [
    { type: "choice", prompt: "What does he say his friend’s griefs are proofs of?", options: ["God’s love", "God’s anger", "a lack of faith", "bad medicine"], answer: 0, explain: "“See them in that view and you will bear them more easily.”" },
    { type: "blank", before: "Love sweetens", after: ".", answer: "pains", bank: ["pains", "bread", "work", "prayer"], explain: "When one loves God, one suffers for His sake with joy and courage." },
    { type: "truefalse", statement: "He tells his friend to ask God to take the pains away.", answer: false, explain: "“Ask of God, not deliverance from your pains, but strength to bear resolutely, for the love of Him, all that He should please.”" },
    { type: "choice", prompt: "What does he call God in this letter?", options: ["the Father of the afflicted", "the Judge of the dead", "the King of armies", "the Keeper of the gate"], answer: 0, explain: "“Always ready to help us. He loves us infinitely more than we imagine.”" },
  ],
  "fourteenth-letter": [
    { type: "choice", prompt: "When he was often near death, what did he pray for?", options: ["strength to suffer with courage, humility and love", "relief from the pain", "a quick death", "a visit from his family"], answer: 0, explain: "“I never was so much satisfied as then.”" },
    { type: "blank", before: "Knock, persevere in", after: ", and I answer for it that He will open to you in His due time.", answer: "knocking", bank: ["knocking", "praying", "waiting", "asking"], explain: "And grant you all at once what He has deferred for many years." },
    { type: "truefalse", statement: "He says the beginning of this practice is easy.", answer: false, explain: "“The beginning is very difficult, for we must act purely in faith.” But God never refuses grace to those who ask it earnestly." },
    { type: "choice", prompt: "What does he say we must make of our heart?", options: ["a spiritual temple, to adore Him in without ceasing", "a fortress against the world", "a quiet garden", "an open book"], answer: 0, explain: "So that, even in this life, we may enjoy the peace of paradise." },
  ],
  "fifteenth-letter": [
    { type: "choice", prompt: "Where does he tell us to seek God?", options: ["within us: seek Him not elsewhere", "in places of pilgrimage", "in great books", "in the monastery alone"], answer: 0, explain: "“Let us seek Him often by faith. He is within us.”" },
    { type: "blank", before: "The more one knows Him, the more one", after: "to know Him.", answer: "desires", bank: ["desires", "fears", "forgets", "needs"], explain: "Knowledge is commonly the measure of love." },
    { type: "truefalse", statement: "He says feelings of God’s favor bring us nearer to Him than one simple act of faith.", answer: false, explain: "Such favors, however great, “cannot bring us so near to Him as faith does in one simple act.”" },
    { type: "choice", prompt: "What happened soon after this last letter?", options: ["he took to his bed two days later, and died within the week", "he became prior of the monastery", "he went back to Burgundy", "he wrote a book"], answer: 0, explain: "In it he hoped “to see Him within a few days.”" },
  ],
};
