// All game text and data: prompts, phrase kit, cue lists and drill pools.
// Phrases adapted for writing from Cord's STAR Phrase Bank and Mastery Guide.

export const PART_A_Q = "List up to five meaningful activities outside your academics. For each one, give its full name (no acronyms), the dates you took part and your hours per week.";
export const PART_B_Q = "Discuss your activities. Focus on what you learned and the choices or contributions you made.";

export const QUAL = {
  collab: 'Collaboration',
  init: 'Initiative',
  impact: 'Impact',
  biz: 'Passion for business',
  self: 'Self-awareness'
};
export const DIFF = { 1: 'Core', 2: 'Stretch', 3: 'Boss' };

// Original prompts in the style of Part B. d: 1 core, 2 stretch, 3 boss.
export const PROMPTS = [
  { q: "Tell us about a time one of your activities required you to work closely with others toward a goal. What was your part?", t: 'collab', d: 1 },
  { q: "Describe a time you helped a group in one of your activities get past a disagreement. What did you do?", t: 'collab', d: 1 },
  { q: "Describe a time you had to rely on someone else to get something done in one of your activities. How did you make it work?", t: 'collab', d: 2 },
  { q: "Tell us about a time you had to persuade people in one of your activities who did not have to listen to you.", t: 'collab', d: 2 },
  { q: "Describe a time a team you were part of was falling short. What did you see that others missed, and what did you do about it?", t: 'collab', d: 3 },
  { q: "Describe a moment in one of your activities when you took initiative without being asked. What happened as a result?", t: 'init', d: 1 },
  { q: "Tell us about something you started, improved or fixed in one of your activities. Why did you take it on?", t: 'init', d: 1 },
  { q: "Describe how your role in one activity grew over time. What did you do to earn more responsibility?", t: 'init', d: 2 },
  { q: "Tell us about a time you noticed a problem nobody else was dealing with. What did you do?", t: 'init', d: 2 },
  { q: "Describe the hardest thing you have taken on outside school. Why did you choose it, and what did it ask of you?", t: 'init', d: 3 },
  { q: "Describe a contribution you made in one of your activities that you are proud of. What changed because of it?", t: 'impact', d: 1 },
  { q: "Tell us about a time you helped someone in one of your activities get better at something. What changed for them?", t: 'impact', d: 1 },
  { q: "Which activity on your list has made the biggest difference to other people? Use one moment to show it.", t: 'impact', d: 2 },
  { q: "Describe a time your work in one activity had an effect you did not expect. What did you learn from it?", t: 'impact', d: 2 },
  { q: "Choose the activity where you made the biggest difference. How would it be different today if you had never joined?", t: 'impact', d: 3 },
  { q: "Which of your activities taught you the most about how an organization works? What did you notice?", t: 'biz', d: 1 },
  { q: "Describe a time in one of your activities when you had to manage money, time or people. What choices did you make?", t: 'biz', d: 1 },
  { q: "Tell us about a time you found a better, faster or cheaper way to do something in one of your activities.", t: 'biz', d: 2 },
  { q: "Describe a time you had to think about what a customer, audience or member actually wanted. What did you change?", t: 'biz', d: 2 },
  { q: "Describe a decision in one of your activities that involved a real trade-off. How did you weigh it, and would you make it again?", t: 'biz', d: 3 },
  { q: "Choose one activity from your list. Describe a choice you made in it and what you learned from that choice.", t: 'self', d: 1 },
  { q: "Which activity on your list has shaped you the most? Use one specific moment to show why.", t: 'self', d: 1 },
  { q: "Describe a time something did not go as planned in one of your activities. What did you do next?", t: 'self', d: 2 },
  { q: "Tell us about a decision you made in one of your activities that you would make differently now. Why?", t: 'self', d: 2 },
  { q: "Describe a time your commitments competed for your time. What trade-off did you make, and how did it turn out?", t: 'self', d: 2 },
  { q: "Choose two activities from your list. What is one lesson that carried over from one to the other?", t: 'self', d: 2 },
  { q: "Describe a time you received criticism in one of your activities. What did you do with it, and what did it change about you?", t: 'self', d: 3 },
  { q: "What is one thing you believed about yourself before one of your activities that turned out to be wrong?", t: 'self', d: 3 }
];

// Phrase kit, written-register versions.
export const SLOTS = [
  { k: 'open', p: 'S', label: 'Open the scene', hint: 'A time, a place and your role, in one sentence.', ph: ["In Grade [11], ...", "During my first few weeks at [activity], ...", "A few weeks into [the season], ...", "The first time I [did something new], ...", "At the time, I was [your role] ...", "I had just been named [role] when ...", "As the youngest [person on the team], ..."] },
  { k: 'stakes', p: 'S', label: 'Raise the stakes', hint: 'Name the problem so the reader cares.', ph: ["The problem was ...", "What made it hard was ...", "It got to the point where ...", "That's when I noticed ...", "If nothing changed, ..."] },
  { k: 'task', p: 'T', label: 'Put it on you', hint: 'One sentence: what was yours to solve.', ph: ["My job was to ...", "As [role], it was on me to ...", "I knew I had to ...", "My goal was to ...", "I wanted to make sure ...", "..., even though I was [the constraint].", "Nobody asked me to, but ...", "It wasn't my job, but ..."] },
  { k: 'steps', p: 'A', label: 'Order your steps', hint: 'On the page, time phrases carry the order.', ph: ["I started by ...", "Within a [week], I ...", "From there, I ...", "Over the next few [months], I ...", "Once that was working, I ...", "That didn't work at first, so I ..."] },
  { k: 'why', p: 'A', label: 'Show your thinking', hint: 'Get at least one "because" into every answer.', ph: ["I did that because ...", "My thinking was that ...", "Instead of [the easy option], I ...", "I knew that if I didn't [act], ...", "The way I saw it, ..."] },
  { k: 'people', p: 'A', label: 'Bring people with you', hint: 'Quote yourself once. It works in writing too.', ph: ["I told the team, \"...\"", "I made a point of ...", "I showed them how to ...", "I recommended [someone] for ...", "I checked in with [them] every ..."] },
  { k: 'outcome', p: 'R', label: 'Name the outcome', hint: 'Concrete, and honest about credit.', ph: ["By the end of [the season], ...", "[Someone] went from [before] to [after].", "Now, I'm the one who ...", "I can't take credit for all of it, but my part was ...", "We didn't win, but what changed was ...", "It didn't go the way I wanted, and what I did next was ..."] },
  { k: 'lesson', p: 'R', label: 'Land the lesson', hint: 'One sentence, then stop.', ph: ["Looking back, what I took from it was ...", "[Your lesson], and I still [how you use it].", "Before that, I thought ... Now I ...", "It showed me the difference between ... and ...", "That's something I still do when ..."] },
  { k: 'bridge', p: '', label: 'Bridges between parts', hint: 'Never name the parts. Bridge them.', ph: ["So it was on me to ...", "To do that, I ...", "Because of that, ...", "It paid off when ...", "The bigger lesson for me was ...", "That's why I ..."] },
  { k: 'recover', p: '', label: 'Recovery lines', hint: 'For when you stall with the clock running.', ph: ["The clearest example of my [quality] is ...", "What mattered most was ...", "Looking back, what I took from it was ...", "What I'd do differently now is ...", "There are two parts to this. First, ..."] }
];

export const PASSAGE = "Preparation does not look like much from the outside. It looks like a list of five activities you can type without stopping, a story you have told yourself enough times that the details come back on cue, and a first sentence that is ready before the timer starts. When the clock runs, you do not rise to the moment. You fall back on what you practised. That is why two students who know the same things can turn in very different answers. One spends the first two minutes deciding what to say. The other spends it saying it. Typing speed matters less than people think. Most students can type far more than three hundred words in ten minutes. What slows them down is the pause between sentences, when they are still choosing which story to tell. Choose it before you sit down, and the pause shrinks. Know how your answer will end, and you will not run out of time before you get there.";

// Weighted cues for sentence-level STAR scoring. L = lesson (counts toward Result).
export const CW = {
  S: { 2: ["the problem was", "what made it hard", "it got to the point", "that's when i noticed", "if nothing changed", "at the time", "a few weeks into", "a few months into", "near the end of", "the first time i", "one moment that stands out", "when i started", "when i joined", "when i first", "in my first", "i had just been", "i'd just been", "as the youngest"], 1: ["last year", "last summer", "last fall", "last spring", "last winter", "this past", "during my", "during the", "one day", "i'd been", "i had been", "there was", "we were"] },
  T: { 2: ["my job was", "my role was", "my responsibility", "it was on me", "it was up to me", "i knew i had to", "i felt responsible", "my goal was", "the goal i set", "i wanted to make sure", "what i needed to do", "nobody asked me", "no one asked me", "it wasn't my job", "i saw a chance", "i saw an opportunity", "i set out to"], 1.2: ["i needed to", "i had to", "i wanted to", "i was asked to", "i decided to take"] },
  A: { 2: ["the first thing i did", "i started by", "i began by", "from there", "once that was working", "i did that because", "my thinking was", "the way i saw it", "i knew that if i didn't", "i changed my approach", "that didn't work", "when i realized", "when i realised", "the harder part", "to do that", "to approach this", "instead of"], 1.2: ["over the next", "after that, i", "next, i", "then i", "i decided", "i told", "i talked to", "i spoke", "i asked", "i made a point", "i showed", "i taught", "i trained", "i recommended", "i checked in", "i reached out", "i organized", "i organised", "i created", "i built", "i set up", "i led", "i called", "i planned", "i proposed", "i suggested", "i designed", "i launched", "i recruited", "i coached", "i wrote", "i scheduled", "i introduced", "i convinced", "i volunteered", "i took on", "i stepped"] },
  R: { 2: ["as a result", "by the end", "that's how i", "it paid off", "we didn't win", "it didn't go", "went from", "in the end", "because of that"], 1.2: ["now, i", "now i'm", "now i am", "we ended up", "we finished", "we raised", "i raised", "we won", "increased", "grew", "doubled", "improved", "which meant", "that led to", "the outcome"] },
  L: { 2.2: ["looking back", "what i took from", "i learned", "i've learned", "taught me", "showed me", "made me realize", "made me realise", "before that, i thought", "now i understand", "now i know", "the bigger lesson", "the biggest lesson", "something i still", "differently now", "changed how i"], 1.2: ["the lesson", "i realized that", "i realised that", "i still", "i now", "next time", "going forward"] }
};

export const TRANS = ["so it was on me", "that's when", "to do that", "the first thing", "from there", "after that", "once that", "at the same time", "because of that", "by the end", "it paid off", "looking back", "what i took from", "the bigger lesson", "that's why", "at first", "within a", "by the time", "over the next", "as a result", "in the end", "eventually", "instead"];
export const CUTS = ["basically", "kind of", "sort of", "and stuff", "stuff like that", "so yeah", "natural leader", "a really hard time", "everyone was happy", "helped out", "i guess", "just a", "honestly", "super", "like an hour", "not great"];

// ---------- drill pools ----------
export const BRIDGE_CATS = {
  T: { label: 'Bridge into your Task', cues: ["so it was on me", "that's when i realized", "it was up to me", "i knew i had to", "my job was", "my goal was", "i needed to", "as captain", "as the", "it was my job"] },
  A: { label: 'Bridge into your Action', cues: ["to do that", "so the first thing", "the first thing i did", "i started by", "i began by", "first, i", "so i"] },
  A2: { label: 'Bridge to your next step', cues: ["from there", "after that", "once that", "at the same time", "next,", "then i", "within a", "over the next"] },
  R: { label: 'Bridge into your Result', cues: ["because of that", "by the end", "it paid off", "as a result", "in the end", "within a", "by the time", "that led to"] },
  L: { label: 'Bridge into your lesson', cues: ["looking back", "what i took from", "the bigger lesson", "that taught me", "i learned", "it showed me", "before that, i thought", "that's something i still"] }
};
export const BRIDGES = [
  { a: "Three weeks before our food drive, the main sponsor pulled out.", to: 'T' },
  { a: "By midseason, half the team had stopped coming to practice.", to: 'T' },
  { a: "My goal was to get new members to stay past their first month.", to: 'A' },
  { a: "I needed to train three new hires before the summer rush.", to: 'A' },
  { a: "The first thing I did was ask each player why they had stopped coming.", to: 'A2' },
  { a: "I started by rewriting our sponsorship pitch so it led with last year's attendance numbers.", to: 'A2' },
  { a: "I set up a weekly study group for the younger members before each competition.", to: 'R' },
  { a: "I split check-in into two tables and made the signs myself.", to: 'R' },
  { a: "By the end of the season, attendance was back above ninety percent.", to: 'L' },
  { a: "We did not win the tournament, but every player finished the season.", to: 'L' }
];
export const CUT_PARAS = [
  { t: "Basically, in Grade 11, I was kind of the captain of our soccer team, and it was a really hard time because we had lost four games in a row and stuff like that. The problem was that people had sort of stopped coming to practice. I knew I had to do something about it, so I basically called a players-only meeting and I told everyone that we were losing because we stopped showing up. After that, I texted every player the night before practice to remind them. By the end of the season, attendance was back to almost everyone and we won three of our last four games. Looking back, what I took from it was that leading means saying the hard thing early.", target: 80, keys: ["captain", "practice", "meeting", "texted", "attendance", "won", "leading"] },
  { t: "When I first started working at the hardware store, I was the youngest person on staff and honestly I just kind of did the basic jobs like stocking shelves and stuff. My goal was basically to show my manager that I could be trusted with more than that. I started by learning where every product was, and I asked to shadow the cashiers on my breaks, which was something nobody really asked me to do. Within two months, I was running the till on my own on weekends. When we needed more staff, I recommended two friends and I trained them on the register. Looking back, I learned that trust is earned in small, boring moments.", target: 85, keys: ["youngest", "manager", "shadow", "months", "till", "recommended", "trained", "trust"] },
  { t: "So, at the food bank where I volunteer every Saturday, there was a really big problem with the line getting super long and people waiting outside in the cold for like an hour, which was not great at all. I noticed that most of the wait came from everyone checking in at one single table. I suggested to the coordinator that we split check-in into two tables by last name, and I made the signs myself. The first week we tried it, the average wait dropped from about an hour to twenty minutes, which was honestly amazing. That experience taught me that the best fixes are often small changes to how a process works.", target: 80, keys: ["food bank", "table", "two tables", "signs", "twenty minutes", "process"] }
];
export const WE_LINES = [
  "We decided to hold a car wash, and we raised $400 for the trip.",
  "We organized a bake sale and we sold out in two hours.",
  "Our team came up with a new practice schedule that everyone liked.",
  "We trained the new volunteers and they started running shifts on their own.",
  "We noticed the club was losing members, so we changed the meeting time.",
  "We made a sponsorship pitch and we got three local businesses to sign on.",
  "We planned the whole tournament in three weeks and 120 students came."
];
export const MESSY_LISTS = [
  "DECA, grade 10-now\nSAC rep, 2025\nFootball\nMUN club 2 hrs/wk\nPart-time job at a hardware store, 12 hours a week",
  "HOSA, 2024\nVP of SAC 2025-2026, 3 hrs\nCYO basketball\nIB CAS project, 10 hrs\nJr. counsellor, summer 2024"
];
