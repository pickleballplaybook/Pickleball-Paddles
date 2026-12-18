export interface StoryChoice {
  label: string;
  skill: string;
  drillName?: string; // drill name (drill polls) or omitted (fix polls)
  description?: string; // what the drill does / why the fix works (shown in UI + sent to Claude)
}

export interface StoryEpisode {
  day: number;
  act: 1 | 2 | 3 | 4;
  title: string;
  storyBeat: string;
  choiceA?: StoryChoice;
  choiceB?: StoryChoice;
  hasVote: boolean;
  pollType?: "drill" | "fix"; // drill = which drill should Cal do; fix = which technical cue fixes the flaw
  drillFlaw?: string; // fix polls only: the specific mistake Cal noticed while drilling
  pollQuestion?: string;
  skillFocus?: string;
  notes?: string;
  mentalGameItem?: string;
}

export const CAL_EPISODES: StoryEpisode[] = [
  // ── ACT 1: The Setup (Days 1–5) ──────────────────────────────────────────
  {
    day: 1,
    act: 1,
    title: "The Text",
    storyBeat:
      "OPEN on Ben Johns (silhouette, from behind) scrolling his contacts, trying to reach Gabe Tardio to confirm their Masters partnership — dials one digit wrong. The text sends to Cal Mitchell. The audience knows immediately: wrong number. Cal has no idea. Cal's phone buzzes. He reads: 'You in for the Masters? Need to lock in my partner. — Ben Johns.' Cal laughs out loud. Texts back: 'Ha — good one. Not falling for this 😂.' Ben replies again — dead serious. Cal keeps roasting him. Ben sends something that finally convinces Cal it's real. Cal stares at his phone. He has no idea who the text was meant for. Before he can even decide what to reply, he opens the Pickleball Playbook Drills app and starts a workout — almost on autopilot, like his hands already know what he wants to do. He drills while he thinks. Then he makes his decision. The vote: tell him the truth, or train for 90 days and show up ready.",
    hasVote: true,
    pollQuestion: "Cal just confirmed it's actually Ben Johns. What does he do?",
    choiceA: {
      label: "Tell him the truth",
      skill: "mindset",
      description:
        "Text back 'Wrong number, man. I'm a 4.0 rec player. Good luck finding your guy.' The right thing to do.",
    },
    choiceB: {
      label: "Train and show up",
      skill: "mindset",
      description:
        "Close the text. Open the Playbook Drills app. Train every day for 90 days. Show up ready. Say nothing.",
    },
    skillFocus: "mindset",
    mentalGameItem:
      "Reframe nerves as excitement — Olympians say 'I'm excited' instead of 'I'm nervous.' Same body signals, completely different performance.",
    notes:
      "SERIES OPENER — the most important episode. Open from Ben's POV so the audience immediately understands he meant to text Gabe Tardio and dialed wrong. The audience is in on it from second one — Cal is not. That dramatic irony runs for 25 episodes. The prank back-and-forth is the hook: Cal genuinely thinks someone is messing with him, and the moment he realizes it's actually Ben Johns is the turning point. This vote is a fake choice — everyone picks B, and that's the point. Cal already typed 'See you there' before the audience even votes. Episode ends on that — phone closes, screen goes black. Funny, cinematic, sets the entire tone.",
  },
  {
    day: 2,
    act: 1,
    title: "The Plan",
    storyBeat:
      "Opens with Day 1 comment vote result — the audience overwhelmingly said train and show up. Cal already knew. He typed 'See you there' before anyone voted. Now he has to actually do it. Cal calculates what 5.0+ means. He has 90 days. Makes his plan — what to train, in what order, every day until the Masters.",
    hasVote: true,
    pollQuestion: "What should Cal work on first?",
    choiceA: {
      label: "Dinking",
      skill: "dinking",
      drillName: "Kitchen Consistency Drill",
    },
    choiceB: {
      label: "Third-Shot Drops",
      skill: "third-shot drop",
      drillName: "Third-Shot Drop Reps",
    },
    skillFocus: "fundamentals",
  },
  {
    day: 3,
    act: 1,
    title: "First Day on Court",
    storyBeat:
      "Cal hits the court for his first real training session using the app. He's not as good as he thought. Gets humiliated by a 4.5 player who shows up.",
    hasVote: true,
    pollType: "fix",
    drillFlaw: "third-shot drops sailing high — 50 reps and every single one floated long",
    pollQuestion: "50 drops in a row and they all sail high. Which fix does Cal try tomorrow?",
    choiceA: {
      label: "Lock the wrist, hinge from the shoulder",
      skill: "drops",
      description:
        "When your wrist flips even slightly through contact, the paddle face opens and the ball goes high. Lock the wrist in one position and hinge the whole arm from the shoulder — no wrist action at all through the shot.",
    },
    choiceB: {
      label: "Lean forward through contact",
      skill: "drops",
      description:
        "When you stay upright and reach down to the ball, your natural swing path sends it up. Lean your body weight forward into the shot — your weight drives the ball down, not your arm.",
    },
    skillFocus: "third-shot drop",
  },
  {
    day: 4,
    act: 1,
    title: "The Partner",
    storyBeat:
      "Cal recruits a drilling partner — a friend. Now has accountability. Drilling montage begins.",
    hasVote: true,
    pollType: "fix",
    drillFlaw: "dinks keep popping up — partner is picking off every third ball at the net",
    pollQuestion: "Cal's dinks keep popping up and his partner is picking them all off. Which fix does he try?",
    choiceA: {
      label: "Soften grip pressure to a 3 out of 10",
      skill: "dinking",
      description:
        "A tight grip creates a scooping motion through contact and launches the ball up. Loosening to barely holding the paddle stops the pop-up reflex — the ball just rolls off the face instead of launching.",
    },
    choiceB: {
      label: "Get below the ball — bend the knees",
      skill: "dinking",
      description:
        "Popped dinks happen when you're reaching down to the ball instead of being at ball level. Bend your knees until your eyes are at net height — when you're below the ball, the only direction it can go is across.",
    },
    skillFocus: "dinking",
  },
  {
    day: 5,
    act: 1,
    title: "One Week In",
    storyBeat:
      "Cal checks his rating. 4.1. Small improvement but behind schedule. He needs to go faster.",
    hasVote: true,
    pollQuestion: "What does Cal add to his 2-hour sessions?",
    choiceA: {
      label: "Add Fitness",
      skill: "footwork",
      drillName: "Footwork and Movement Drill",
    },
    choiceB: {
      label: "Pure Pickleball",
      skill: "fundamentals",
      drillName: "Fundamentals Bootcamp",
    },
    skillFocus: "footwork",
    mentalGameItem:
      "The 80/20 rule — pickleball is 80% mental in tournaments, 20% physical. The player with the stronger mind wins, even if the other team is more skilled.",
  },

  // ── ACT 2: The Grind (Days 6–20) ─────────────────────────────────────────
  {
    day: 6,
    act: 2,
    title: "First Real Test",
    storyBeat:
      "Cal plays a 4.5. Gets demolished. 11-2. His drilling partner watches. Silence.",
    hasVote: true,
    pollQuestion: "Cal got destroyed at the net. What does he fix first?",
    choiceA: {
      label: "Drill Defense",
      skill: "resets",
      drillName: "Soft Hands Reset Drill",
    },
    choiceB: {
      label: "Find a Coach",
      skill: "strategy",
      drillName: "Strategy and Court Sense",
    },
    skillFocus: "resets",
  },
  {
    day: 7,
    act: 2,
    title: "Small Win",
    storyBeat:
      "Cal wins a point against a 4.5 that he never would have won before. His drilling partner loses it. Small breakthrough.",
    hasVote: true,
    pollQuestion: "Cal won that point by out-dinking the 4.5. What does he drill next?",
    choiceA: {
      label: "Kitchen Game",
      skill: "dinking",
      drillName: "Counter Dink Circuit",
      description:
        "Both players alternate attacking and countering dinks from each side — builds reading speed and touch at the net.",
    },
    choiceB: {
      label: "Baseline Power",
      skill: "drives",
      drillName: "Beat the Wall",
      description:
        "Hit fast drives off the wall with no break — trains hand speed and power from the baseline under fatigue.",
    },
    skillFocus: "dinking",
  },
  {
    day: 8,
    act: 2,
    title: "The Plateau",
    storyBeat:
      "Cal hasn't improved in 3 days. Stuck. Drills feel repetitive.",
    hasVote: true,
    pollQuestion:
      "Cal keeps popping balls up when he's being attacked at mid-court. Which drill fixes it?",
    choiceA: {
      label: "Reset LOW Speed Up HIGH",
      skill: "resets",
      drillName: "Reset LOW Speed Up High",
      description:
        "Wall drill: reset every low ball softly, attack every high ball immediately. Trains the split-second decision between defense and offense.",
    },
    choiceB: {
      label: "Hand Battle",
      skill: "hands",
      drillName: "Hand Battle",
      description:
        "Two players exchange rapid volleys at the kitchen — no stopping, constant contact. Builds the reflexes to handle anything at net.",
    },
    skillFocus: "resets",
    mentalGameItem:
      "The bounce-hit method from The Inner Game of Tennis — when nerves creep in, say 'bounce' when the ball bounces and 'hit' when you contact it. Shuts off overthinking and keeps you in the moment.",
  },
  {
    day: 9,
    act: 2,
    title: "4.3",
    storyBeat:
      "Cal is at 4.3 on the rating app. Numbers moving. Finds a drill in the app that changes everything — the one that elite players swear by.",
    hasVote: true,
    pollQuestion:
      "Cal keeps getting caught in no-man's land on transition — too far back to attack, too far forward to reset. Which drill fixes it?",
    choiceA: {
      label: "Swinging Transitions",
      skill: "transitions",
      drillName: "Swinging Transitions",
      description:
        "Wall drill that simulates moving from baseline to kitchen — you must attack transitional balls out of the air before they bounce, building the timing for midcourt speed-ups.",
    },
    choiceB: {
      label: "SUCR",
      skill: "resets",
      drillName: "SUCR",
      description:
        "Speed Up, Counter, Reset — a 3-step wall pattern that trains the full sequence of what happens in a real hands battle: attack, absorb the counter, reset low.",
    },
    skillFocus: "transitions",
  },
  {
    day: 10,
    act: 2,
    title: "The Bracket",
    storyBeat:
      "Two-week check-in. Cal at 4.4. Masters brackets posted online. Ben Johns listed. Partner: TBD. Cal stares at the screen.",
    hasVote: false,
    skillFocus: "mindset",
    mentalGameItem:
      "Confidence through preparation — 'If you are prepared, you shall not fear.' Build the muscle memory so deep you stop thinking and just play. That's when your best pickleball happens.",
    notes: "Pure suspense episode. No vote. Cliffhanger.",
  },
  {
    day: 11,
    act: 2,
    title: "Almost Quit",
    storyBeat:
      "Cal's drilling partner cancels. Cal drills alone for 2 hours. Almost texts Ben to cancel. Decides not to.",
    hasVote: true,
    pollType: "fix",
    drillFlaw: "drives keep going long — the wall doesn't lie, ball keeps sailing past the target every time",
    pollQuestion: "Cal's drives keep going long. The wall doesn't lie. Which fix does he try?",
    choiceA: {
      label: "Close the paddle face 5 degrees",
      skill: "drives",
      description:
        "An open face is almost always the reason drives go long — it sends the ball up and out instead of through. Tilt the face forward just 5 degrees at setup and don't let it open through contact. No other change needed.",
    },
    choiceB: {
      label: "Contact the ball out in front of your body",
      skill: "drives",
      description:
        "Drives that go long almost always mean late contact — you let the ball reach your body, your natural swing pulls it up. Meeting the ball out in front forces a flatter swing path and keeps it in the court.",
    },
    skillFocus: "drives",
    mentalGameItem:
      "Playing for progress, not validation — stop trying to prove yourself to people watching. The goal is to get better, not to look good doing it. That mindset shift accelerates everything.",
  },
  {
    day: 12,
    act: 2,
    title: "Breakthrough",
    storyBeat:
      "Something clicks. Cal hits 15 third-shot drops in a row. Personal record. His drilling partner is stunned.",
    hasVote: true,
    pollQuestion:
      "Cal's drops are consistent, but he chokes when the point gets high-pressure. Which drill simulates tournament nerves?",
    choiceA: {
      label: "V for Vendetta",
      skill: "volleys",
      drillName: "V for Vendetta",
      description:
        "Two players trade volleys in a V-pattern across the net — fast, structured, with consequences for each miss. Simulates the precision required in tight tournament exchanges.",
    },
    choiceB: {
      label: "0 to 60",
      skill: "drops",
      drillName: "0 to 60",
      description:
        "Start from a full defensive reset, then work up to attacking the next ball. Forces the transition from soft game to hard game — where most points are actually won.",
    },
    skillFocus: "third-shot drop",
  },
  {
    day: 13,
    act: 2,
    title: "Playing Up",
    storyBeat:
      "Cal challenges a 5.0 for the first time. Loses 11-8. Close. The 5.0 says \"good game\" and means it.",
    hasVote: true,
    pollType: "fix",
    drillFlaw: "backhand volley popping up — the 5.0 attacked it 8 times in a row and won 7 of them",
    pollQuestion: "The 5.0 attacked Cal's backhand volley 8 times and won 7. The ball keeps popping up. Which fix does Cal drill tonight?",
    choiceA: {
      label: "Drive the elbow forward through contact",
      skill: "volleys",
      description:
        "When the elbow stays behind your body, your wrist compensates and the ball flies up. Drive your elbow forward toward the net on contact — it locks the swing path and keeps the ball low no matter how hard they attack.",
    },
    choiceB: {
      label: "Absorb soft, then redirect — don't block it",
      skill: "volleys",
      description:
        "Don't meet a hard ball with a hard face — it'll launch. Soften the paddle through contact like you're catching the ball, absorb the pace, then redirect it low. The ball dies instead of popping up.",
    },
    skillFocus: "counter-attack",
  },
  {
    day: 14,
    act: 2,
    title: "Halfway",
    storyBeat:
      "Episode 14. Cal at 4.6. Ahead of schedule — but the Masters is still 46 days away and 5.0 is not enough. He needs 5.5.",
    hasVote: true,
    pollQuestion:
      "Cal has been freezing up on big points in rec play. What does he work on today?",
    choiceA: {
      label: "Mental Game",
      skill: "mindset",
      drillName: "Mental Game Study",
      description:
        "Cal studies Austin's mental game framework — specifically what elite players think between points. Quiet the noise, trust the process, play the moment not the scoreboard.",
    },
    choiceB: {
      label: "Competitive Drilling",
      skill: "pressure",
      drillName: "Competitive Drills with Consequences",
      description:
        "Every miss means starting over at zero. No free reps — every ball has stakes. The only way to replicate tournament pressure without being in a tournament.",
    },
    skillFocus: "mindset",
    mentalGameItem:
      "Ask questions between points — 'What is their superpower? What are they targeting? How do I take that away?' One strategy, repeated until it stops working. Champions don't panic, they diagnose.",
  },
  {
    day: 15,
    act: 2,
    title: "Delusional",
    storyBeat:
      "Someone at Cal's gym asks who his doubles partner is for a local event. Cal says Ben Johns. As a joke. Nobody laughs. They think he's delusional. Cal goes home and drills for 3 hours alone.",
    hasVote: false,
    skillFocus: "consistency",
    mentalGameItem:
      "Visualization — the night before competition, play every point in your mind. See yourself making the right shot, winning the key rallies. Your brain can't tell the difference between vividly imagined reps and real ones.",
    notes: "Pure character episode. No vote. Emotional and funny.",
  },
  {
    day: 16,
    act: 2,
    title: "4.8",
    storyBeat:
      "Cal hits 4.8. Can't believe it. Clips himself drilling and posts it online without saying anything. Gets 200 likes.",
    hasVote: true,
    pollType: "fix",
    drillFlaw: "speed-ups going high — the 4.8 is picking every one off and punishing them",
    pollQuestion: "Cal's speed-ups keep going high and the 4.8 is punishing every single one. Which fix does he try?",
    choiceA: {
      label: "Swing down through the ball — finish low",
      skill: "attack",
      description:
        "Most high speed-ups come from swinging level or slightly upward. The fix is to swing down through the ball like you're trying to hit the bottom of it, and finish with your paddle below your wrist. If your follow-through ends high, the ball does too.",
    },
    choiceB: {
      label: "Contact below the equator of the ball",
      skill: "attack",
      description:
        "If your paddle contacts the top half of the ball, physics sends it up — there's no other direction it can go. Find the equator and contact below it. That mechanical change alone keeps speed-ups low without changing anything else.",
    },
    skillFocus: "attack",
  },
  {
    day: 17,
    act: 2,
    title: "Partner Upgrade",
    storyBeat:
      "Cal's original drilling partner can't keep up anymore. Cal finds a 5.0 to drill with. First session is humbling but eye-opening.",
    hasVote: true,
    pollType: "fix",
    drillFlaw: "counters arriving late — every time the 5.0 speeds up, Cal's hands aren't there in time",
    pollQuestion: "Every time the 5.0 speeds up, Cal's hands arrive late. Which fix does he focus on?",
    choiceA: {
      label: "Paddle up in ready position — always",
      skill: "hands",
      description:
        "Late counters start with a low paddle. If your paddle isn't already in the contact zone when the ball arrives, you're always reacting. Keep the paddle up at chest height with a firm grip every single time you're at the net — not just when you expect an attack.",
    },
    choiceB: {
      label: "Weight forward on the balls of your feet",
      skill: "hands",
      description:
        "Late hands are often a balance problem. When weight is on your heels, your arm can't move fast enough to catch the ball early. Center your weight, slight forward lean, balls of your feet — it moves your contact point forward by 6 inches without thinking about your hands.",
    },
    skillFocus: "hands",
  },
  {
    day: 18,
    act: 2,
    title: "First Win vs a 4.8",
    storyBeat:
      "Cal beats a 4.8 player for the first time ever. It's decisive.",
    hasVote: true,
    pollType: "fix",
    drillFlaw: "serve returns popping up high — the 4.8 let them go, but 5.0s will attack every single one",
    pollQuestion: "Cal wins, but his serve returns kept sailing high. The 4.8 let them go — 5.0s won't. Which fix does he try?",
    choiceA: {
      label: "Take the ball earlier — at the top of the bounce",
      skill: "returns",
      description:
        "Returns pop up when you let the ball drop below your hip and reach for it. Meet the ball at the top of its bounce when it's still at a comfortable contact height. Early contact = flat trajectory. Late contact = balloon return.",
    },
    choiceB: {
      label: "Step into it — drive your weight through the swing",
      skill: "returns",
      description:
        "A passive return pops up because there's no weight behind it. Step toward the ball with your front foot and push your body weight into contact. When your body is moving forward, the ball moves forward — not up.",
    },
    skillFocus: "returns",
    mentalGameItem:
      "Never spiral when losing — when a bad pattern develops, don't emotionally react. Stop. Diagnose. Ask: 'What one thing could we change right now?' Change that one thing and commit to it.",
  },
  {
    day: 19,
    act: 2,
    title: "5.0",
    storyBeat:
      "Cal officially hits 5.0. Screenshots it. Almost texts Ben. Doesn't. Voiceover: \"But I'm not done.\"",
    hasVote: false,
    skillFocus: "mindset",
    mentalGameItem:
      "The bounce-hit method in-match — the moment you feel yourself tightening up mid-game, say it out loud in your head: bounce. hit. bounce. hit. It shuts off the anxiety and brings you back to the ball.",
    notes: "Celebration episode. Pure emotion. No vote.",
  },
  {
    day: 20,
    act: 2,
    title: "Going Further",
    storyBeat:
      "Cal is at 5.2. His 5.0 drilling partner asks why he's still grinding. Cal smiles.",
    hasVote: true,
    pollType: "fix",
    drillFlaw: "resets dumping in the net — every time the 5.0 pushes him back deep, the reset dies short",
    pollQuestion: "Every time the 5.0 pushes Cal back deep, his resets dump in the net. Which fix does he work on?",
    choiceA: {
      label: "Open the paddle face — 10 o'clock position",
      skill: "resets",
      description:
        "A flat or closed paddle face is the number one cause of nets on resets. Tilt the face back to a 10 o'clock angle before contact — the ball rides up and over the net instead of dumping into it. No other change needed.",
    },
    choiceB: {
      label: "Aim at their feet, not over the net",
      skill: "resets",
      description:
        "When you try to 'clear the net,' you instinctively aim down — and the ball goes in. Instead, aim at the opponent's feet on the other side. The net becomes the floor of your shot, not the ceiling. Your brain gives you height automatically.",
    },
    skillFocus: "resets",
  },

  // ── ACT 3: The Reckoning (Days 21–25) ────────────────────────────────────
  {
    day: 21,
    act: 3,
    title: "5.3",
    storyBeat:
      "Cal at 5.3. Books travel to tournament city. First time seeing the venue online.",
    hasVote: true,
    pollQuestion:
      "Four days out from the tournament. Cal knows his biggest weakness will be nerves on big points. What does he prioritize today?",
    choiceA: {
      label: "Mental Prep",
      skill: "mindset",
      drillName: "Visualization and Mental Prep",
      description:
        "Walk through every scenario that could happen at the tournament — mentally. See yourself staying calm on match point, communicating with Ben, executing the right shot. Reps in your mind count.",
    },
    choiceB: {
      label: "High-Pressure Drilling",
      skill: "pressure",
      drillName: "V for Vendetta",
      description:
        "Return to V for Vendetta — but this time with a consequence on every miss. No free points. Every rally matters. Force your body to perform under the same stakes it'll feel in 4 days.",
    },
    skillFocus: "mindset",
    mentalGameItem:
      "Scouting as a mental tool — before playing anyone, ask two questions at baseline (who drives, who drops?) and two at kitchen (who attacks, who waits?). Knowing their game plan removes the fear of the unknown.",
  },
  {
    day: 22,
    act: 3,
    title: "The Full Bracket",
    storyBeat:
      "Complete Masters bracket drops. Ben Johns: Partner TBD. Cal stares at it on his phone. The whole bracket.",
    hasVote: false,
    skillFocus: "mindset",
    mentalGameItem:
      "One strategy, committed — before every match, pick 1 or 2 things. Not 10. When you go in with too many plans, you end up executing none of them. Cal needs his tournament game plan to be simple and repeatable.",
    notes: "Pure suspense. 3 days until tournament.",
  },
  {
    day: 23,
    act: 3,
    title: "5.5",
    storyBeat:
      "Cal hits 5.5. 23 episodes in. He went from 4.0 to 5.5 — nobody watching knows if that's enough. Neither does Cal. The Masters is two episodes away.",
    hasVote: true,
    pollQuestion:
      "Cal has 2 days left. He's been getting dominated on counter-attacks. The teams at the Masters level will be faster. Which drill prepares him specifically for this?",
    choiceA: {
      label: "Strike Back by Collin Shick",
      skill: "counter-attack",
      drillName: "Strike Back by Collin Shick",
      description:
        "Collin is in the top 20 in the world. One player attacks while the other counter-attacks, then resets. The pace at this drill matches what Cal will see from elite teams — no soft version.",
    },
    choiceB: {
      label: "Attack or Reset by Camila Zilveti",
      skill: "decision-making",
      drillName: "Attack or Reset by Camila Zilveti",
      description:
        "Camila trains the read — every ball that comes at Cal, he must instantly decide: attack or reset. The right decision on the first ball after a counter is what wins tournaments.",
    },
    skillFocus: "counter-attack",
    mentalGameItem:
      "Take away their superpower — if something isn't working, don't panic, adjust. Change who you dink to, step one foot back from the kitchen, randomly attack after showing patience. Small changes create big momentum shifts.",
  },
  {
    day: 24,
    act: 3,
    title: "The Drive",
    storyBeat:
      "Cal drives to the tournament city. No practice today. Just reflection in the car. Voiceover: \"Tomorrow I meet Ben Johns.\"",
    hasVote: false,
    skillFocus: "mindset",
    mentalGameItem:
      "Manifesting the outcome — in the car, Cal plays the entire tournament in his mind. Every match, every big point, he sees himself and Ben winning. This isn't wishful thinking — it's the final rep before the real thing.",
    notes: "Cinematic. Almost no action. Just Cal thinking.",
  },
  {
    day: 25,
    act: 3,
    title: "THE REVEAL",
    storyBeat:
      "Cal arrives at venue. Spots Gabe Tardio warming up — WITH A PARTNER. Ben approaches, confused. Cal shows the text. Ben reads it. \"What's your rating?\" \"5.5.\" Ben stares. \"That's still nowhere near Gabe's level.\" Long pause. \"...Let's go.\" This is the moment the audience has been waiting for since Episode 1: Cal finally finds out whose spot he took.",
    hasVote: false,
    skillFocus: "mindset",
    mentalGameItem:
      "Tournament day reframe — when your body starts feeling those nerves at the venue, tell yourself: 'I'm not nervous. I'm excited.' Say it three times. The butterflies don't go away — but they start working for you.",
    notes:
      "THIS IS THE VIRAL EPISODE. No vote. Pure cinema. Ben never shows face fully — keep him off-screen or silhouette only. This is the episode that blows up.",
  },

  // ── ACT 4: The Tournament (Days 26–30) ───────────────────────────────────
  {
    day: 26,
    act: 4,
    title: "Round 1",
    storyBeat:
      "Round 1 vs. Eric Oncins + Noe Khlif — two compact, explosive players in matching orange jerseys. Cal terrified. Ben carries early. Cal makes one clutch reset that saves a critical point. Ben nods.",
    hasVote: true,
    pollType: "fix",
    drillFlaw: "serves landing short in the court — playing cautious, not following through, opponents are attacking off the bounce",
    pollQuestion: "Cal's nerves are showing — his serves are landing short and opponents are teeing off on them. Ben pulls him aside. Which fix does Cal use in Round 2?",
    choiceA: {
      label: "Follow through fully — finish above your shoulder",
      skill: "serve",
      description:
        "Short serves almost always mean the swing stopped early out of fear. Commit to a full follow-through and your arm finishes above your shoulder — the ball has no choice but to travel deeper. Where the paddle ends up tells you where the ball went.",
    },
    choiceB: {
      label: "Toss the ball slightly forward of your body",
      skill: "serve",
      description:
        "If the ball toss is too far back over your body, the swing path sends it short. Move the toss a few inches in front of your front shoulder — the ball travels deeper automatically without changing anything about your swing.",
    },
    skillFocus: "tournament-mindset",
    mentalGameItem:
      "Between-point reset — after every point, good or bad, take a breath, reset your posture, pick your spot. Never let the previous point bleed into the next one. Champions live in the now.",
  },
  {
    day: 27,
    act: 4,
    title: "Round 2",
    storyBeat:
      "Round 2 vs. Federico Staksrud + Tama Shimabukuro. Cal's dinking is elite. Gets a compliment from a spectator. Ben is smiling for the first time.",
    hasVote: true,
    pollQuestion:
      "Cal and Ben are winning but opponents are starting to attack Cal's partner position in doubles. What adjustment do they make?",
    choiceA: {
      label: "Attack Their Backhand",
      skill: "targeting",
      drillName: "Counter Dink Circuit",
      description:
        "Cal and Ben commit to dinking every ball to the opponents' weaker backhand side — building pressure until they pop one up. Austin's principle: hit more balls to the weaker player.",
    },
    choiceB: {
      label: "Win Through the Middle",
      skill: "doubles",
      drillName: "Pop and Poke",
      description:
        "Down the middle solves the riddle — Cal and Ben hit everything through the middle to create confusion between the two opponents. Bigger target, lower net, creates communication errors.",
    },
    skillFocus: "doubles-strategy",
    mentalGameItem:
      "Ask questions between points — Ben and Cal use every side-change to diagnose: 'What are they doing? What's their biggest weapon? How do we take it away?' One adjustment at a time.",
  },
  {
    day: 28,
    act: 4,
    title: "Quarterfinals",
    storyBeat:
      "Quarterfinals vs. Gabe Tardio + Hayden Patriquin. Gabe recognizes Cal at warm-ups — Gabe is the original intended recipient of Ben's text. Cal is now playing against the guy whose spot he accidentally took. Down 10-7. Ben trusts Cal on two consecutive points. Cal delivers both. They come back 11-10.",
    hasVote: false,
    skillFocus: "tournament-pressure",
    mentalGameItem:
      "Never spiral — when you're down 10-7, the worst thing you can do is change everything. Cal's been here in drilling. He goes back to the bounce-hit method: one point, one ball, one decision. That's all.",
    notes: "Pure drama. The comeback episode. The ultimate irony: Cal is now playing AGAINST Gabe Tardio — the guy whose spot he accidentally took. Gabe Tardio: curly dark brown hair, gold chain with cross pendant, red jersey — young and intensely serious. Hayden Patriquin: Gabe's partner this match — keep him in background/partial view.",
  },
  {
    day: 29,
    act: 4,
    title: "Semifinals",
    storyBeat:
      "Semifinals vs. JW Johnson + Augie Ge. Cal and Ben at dinner the night before. Ben: \"I misjudged you.\" Cal just nods. The next morning. Court. JW Johnson plays loose and relaxed — Augie Ge reads everything and shows nothing.",
    hasVote: false,
    skillFocus: "mindset",
    mentalGameItem:
      "Play the matchup, not your ego — Cal and Ben commit to hitting the opponent's weaker player all match, no matter how they feel personally. Remove the emotion, execute the strategy.",
    notes: "Emotion and character. The bond is formed. JW Johnson: sandy blonde curly hair, blue Franklin tee, black rope necklace — loose and confident. Augie Ge: stocky-athletic, Asian ethnicity, black Celsius/CBCO shirt — stoic and unreadable.",
  },
  {
    day: 30,
    act: 4,
    title: "GOLD",
    storyBeat:
      "Finals vs. Christian Alshon + Andrei Daescu. Christian: very tall, lanky, long flowing dark hair, explosive and celebratory. Andrei: stocky veteran with red-auburn beard — the commanding presence on the other side of the net. Match point. Cal hits the shot. They win. Cal holds the medal. 90 days ago he was a 4.0 player who answered a text that wasn't meant for him. The narrator closes on that. No CTA — the app has been in every episode. The audience already knows.",
    hasVote: false,
    skillFocus: "fundamentals",
    mentalGameItem:
      "Play the moment, not the scoreboard — Cal never thinks about the gold medal. He thinks about the next point. Then the next one. Then the one after that. The gold is a side effect of that mindset.",
    notes:
      "THE FINALE. Pure payoff. End with strong app CTA. This is the most important episode. Christian Alshon: very tall (6'3+ range), long lanky limbs, long flowing dark wavy hair, colorful Mizuno jersey (black base, red/teal swirl), long arm sleeve. Andrei Daescu: stocky powerful build, red-auburn beard, navy BC.Game/Joola jersey — the veteran.",
  },
];

export const ACT_LABELS: Record<1 | 2 | 3 | 4, string> = {
  1: "The Setup",
  2: "The Grind",
  3: "The Reckoning",
  4: "The Tournament",
};
