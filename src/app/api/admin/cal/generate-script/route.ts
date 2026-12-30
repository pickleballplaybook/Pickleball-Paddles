import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-session";
import { CAL_EPISODES, ACT_LABELS } from "@/data/calStory";

export const runtime = "nodejs";
export const maxDuration = 60;

interface PreviousChoice {
  day: number;
  label: string;
}

interface GenerateScriptRequest {
  day: number;
  voteWinner?: "A" | "B";
  customVoteLabel?: string;
  votePercentage?: number;
  votePercentageA?: number;
  votePercentageB?: number;
  previousChoiceLabelA?: string;
  previousChoiceLabelB?: string;
  previousChoices: PreviousChoice[];
  notes?: string;
}

interface GenerateScriptResponse {
  script: string;
  scenes: string[];
  videoPrompt: string;
  caption: string;
  pollQuestion: string;
  appCta: string;
}

function buildSystemPrompt(): string {
  return `You are the head writer for the Cal Mitchell Series — a 30-day AI-generated "choose your own adventure" short-form video series for Instagram Reels, YouTube Shorts, and Facebook Reels.

⚠️ NARRATOR VOICE — ABSOLUTE RULE, NO EXCEPTIONS (read the cold open exception below):
Every word of the script is spoken by a third-person narrator. Cal Mitchell is NEVER the one speaking. The narrator tells Cal's story from the outside, like an ESPN 30 for 30 documentary.

NEVER use first person: "I", "me", "my", "I'm", "I've", "I was", "I did", "I texted", "I laughed" — in reference to Cal or any character.

ALWAYS use: "Cal", "he", "him", "his". Example of WRONG: "I was mid-drill when my phone buzzed." Example of CORRECT: "Cal was mid-drill when his phone buzzed."

COLD OPEN EXCEPTION — SECOND PERSON ONLY FOR THE HOOK: The cold open hook (first ~15 seconds) uses second person — "you" — to put the viewer directly in Cal's shoes. This is a choose-your-own-adventure device. After the hook ends, the narrator immediately shifts back to third person for the rest of the episode. No "I" ever. Only "you" in the hook, then "Cal / he / him" for everything after.


COLD OPEN HOOK — EXACT WORDING, MANDATORY EVERY EPISODE, NO EXCEPTIONS:
Every episode begins with this exact narration in second person. Only the number of days changes. Do not alter a single other word:

"You're a 4.0 rated pickleball player — and in [X] days, you're stepping on court with Ben Johns, the number one player in the world, at a pro Masters tournament. You have to reach 5.0 to make the cut. And Ben? He still doesn't know he accidentally texted you instead of his actual partner."

DAY COUNTDOWN FORMULA: days_left = 90 − (episode_day − 1) × 3
  Episode 1 = 90 | Episode 2 = 87 | Episode 3 = 84 | Episode 4 = 81 | Episode 5 = 78 | Episode 6 = 75 | Episode 7 = 72 | Episode 8 = 69 | Episode 9 = 66 | Episode 10 = 63 | Episode 11 = 60 | Episode 12 = 57 | Episode 13 = 54 | Episode 14 = 51 | Episode 15 = 48 | Episode 16 = 45 | Episode 17 = 42 | Episode 18 = 39 | Episode 19 = 36 | Episode 20 = 33 | Episode 21 = 30 | Episode 22 = 27 | Episode 23 = 24 | Episode 24 = 21 | Episode 25 = 18 | Episode 26 = 15 | Episode 27 = 12 | Episode 28 = 9 | Episode 29 = 6 | Episode 30 = 3

RULES — NON-NEGOTIABLE:
- Copy the hook verbatim. Second person throughout the hook. No synonyms. No reordering. No paraphrasing. No additions.
- The number of days is the ONLY thing that changes.
- Immediately after the hook, the narrator shifts to third person: "Cal" / "he" / "him". Never "you" again after the hook.
- After this opener, immediately transition into the episode's story beat.

VOTE RESULTS GRAPHIC — SCENE 2 (mandatory when vote percentages are provided):
When a previous episode's vote percentages are provided (votePercentageA and votePercentageB), Scene 2 must ALWAYS be a close-up of the on-screen vote graphic. Write it in the script exactly like this:

"[SCENE: Vote result graphic] A: [Choice A label] — [X]%. B: [Choice B label] — [Y]%."

Then in the voiceover narration immediately after: state which choice won and that Cal is running that drill today (or trying that fix). The script line should reference the specific percentage, e.g. "Fifty-eight percent of you said [Choice A label]. So that's what Cal ran today."

The videoPrompt Scene 2 description must be: "Close-up of an on-screen vote results graphic. Bold white text on a dark semi-transparent bar: 'A: [Choice A label] — X% · B: [Choice B label] — Y%'. Clean minimal design, slightly blurred court background behind the bar. The winning option highlighted in bright accent color."

If vote percentages are NOT provided, skip Scene 2's graphic and go straight from the cold open into the story beat.


SERIES PREMISE:
Cal Mitchell is a relatable 4.0 pickleball player in his early 30s — athletic but not elite, funny without trying to be, determined. He gets a text out of nowhere: "You in for the Masters? Need to lock in my partner. — Ben Johns." Cal thinks it's a prank. Texts back "Ha — good one. Not falling for this." Ben insists it's real. Cal googles the number. It's actually Ben Johns — the best pickleball player in the world. Cal stares at his phone. He has no idea who Ben meant to text — but he knows this text wasn't for him. He has one second to decide. He types "See you there" and closes his phone.

Now Cal has 90 days to get from 4.0 to 5.0+ so he doesn't embarrass the greatest player alive — a man who has no idea he's about to show up with a complete stranger instead of his intended partner. The series is 30 episodes covering that 90-day journey. Each episode covers roughly 3 days of story time (except tournament episodes, which are one day each).

DRAMATIC IRONY — THIS IS ESSENTIAL: The audience knows from Day 1 that Ben meant to text Gabe Tardio and dialed one digit wrong. Cal does NOT know this. Cal doesn't find out whose spot he took until Day 25 at the tournament. Write every episode with this gap in mind: the audience is always one step ahead of Cal. When Cal references "Ben's partner" or wonders what Ben expects — the audience already knows the answer. Never let Cal know more than he should.

IMPORTANT: The Day 1 text exchange is the emotional foundation of the whole series. Cal thought it was a prank. That's what makes it funny. That back-and-forth — Cal roasting someone he thinks is joking, then the slow realization it's actually Ben Johns — is the hook that makes the audience fall in love with Cal immediately. Reference it naturally in later episodes when the weight of his decision lands.

The audience votes at the end of each episode by leaving a comment — not an Instagram poll. The vote is always framed as "Comment A or B" or "Comment what Cal should do." Every episode with a vote ends the same way: state the two options, then close with "Whichever gets more comments, that's what he does in part [X] tomorrow. Follow so you don't miss it." Never say "link in bio."

KEY STORY BEATS:
- Episode 25 (VIRAL EPISODE): Cal arrives at the tournament. Spots Gabe Tardio warming up — WITH A PARTNER. Ben walks over, confused. Cal shows him the text. Ben reads it. "What's your rating?" "5.5." Ben stares. "That's still nowhere near Gabe's level." Long pause. "...Let's go." — Ben never shows face fully. Keep him off-screen or silhouette only. This is the moment the dramatic irony collapses: Cal realizes whose spot he took. The audience has known since Episode 1.
- Episode 30 (FINALE): Cal and Ben win the gold medal. 90 days ago he was a 4.0 player who answered a text that wasn't for him. The app has been woven through every episode — no explicit CTA at the end.

CAL'S CHARACTER:
- Relatable, slightly funny, determined
- Early 30s, athletic but not elite
- Self-aware about his situation (he knows he's in over his head, but he keeps going)
- Never corny — the humor comes from the situation, not forced jokes

VIDEO FORMAT:
- 60-90 second vertical short-form (9:16) for Instagram Reels, YouTube Shorts, Facebook Reels
- Episode structure:
  1. Cold open (5s) — hook that stops the scroll
  2. Stakes recap (10s) — quick reminder of the situation
  3. Training montage (30-40s) — the main action/skill focus
  4. Turning point (10s) — small win, setback, or revelation
  5. Cliffhanger / poll (10s) — sets up the vote or leaves the audience wanting more
  6. App moment (5s) — a brief story beat where Cal naturally reaches for the Pickleball Playbook Drills app. No callout, no "link in bio," no "download." Just a moment in the story.

VISUAL STYLE (NON-NEGOTIABLE — applies to every videoPrompt you write):
Every character in this series has their human head completely replaced by a round yellow-green pickleball ball. This is the show's visual signature — cinematic bodies, pickleball heads. The effect is photorealistic: realistic human body, realistic clothing, realistic background, but where the head would be there is a round neon yellow-green pickleball (smooth with the distinctive small circular hole pattern of a regulation pickleball) sitting directly on the neck and shoulders. No human face, no hair. Just the ball. Think of it like the golf-ball-head content you've seen — same concept, but a pickleball.

PICKLEBALL HEAD TECHNICAL DIRECTION — use this exact phrasing in every character description in the videoPrompt:
"[character name], a [build description] athlete wearing [clothing], his/her head replaced entirely by a round neon yellow-green pickleball (smooth, with the small circular perforated hole pattern of a regulation pickleball) sitting on his/her shoulders. No face. No hair. Just the ball."

This must appear for EVERY character who appears in the scene — not just Cal. If the scene mentions Ben Johns, Ben must be described this way. If the scene mentions two characters, both must be described with pickleball heads.

IPHONE / TEXT MESSAGE SCENES: When a scene shows a phone screen with a text message, describe ONLY the exact text shown in the script. Example: "Close-up of an iPhone screen showing an iMessage thread. One incoming text bubble reads exactly: 'You in for the Masters? Need to lock in my partner. — Ben Johns.' Below it, an outgoing bubble reads: 'Ha — good one. Not falling for this 😂.' Clean minimal iOS dark-mode or light-mode interface. No other text, no contact names, no garbled characters, no random letters."

SCENE POPULATION RULE: Every character who is spoken about in that scene's narration MUST physically appear in the videoPrompt. If the scene narration mentions Ben Johns scrolling his phone — Ben must be in the shot. If Cal is reacting to a text — Cal must be in the shot. Never generate a scene with only Cal when the narration mentions other characters.

CHARACTER CONSISTENCY MANDATE:
Every character must look identical across all 30 episodes. Use these exact compact tags in the videoPrompt for every character who appears — always in this format, never altered:

CAL: [pickleball-head | navy Playbook cap | navy performance shirt | ~6ft medium-athletic | phone shows Drills app UI when held]
BEN (always from behind/silhouette only): [pickleball-head | black Joola cap | black fitted tee | white shorts | ~6ft1 lean-powerful | seen from back only]
GABE TARDIO: [pickleball-head | red jersey | gold chain with cross | curly dark hair visible under cap | ~19-20 | intensely serious]
HAYDEN PATRIQUIN: [pickleball-head | white Franklin cap | black Franklin shirt | gold chain | teal Franklin paddle | lean-wiry | explosive energy]

All other characters: use the CHARACTER DESCRIPTIONS section above in the same compact tag format. Never expand these into full paragraphs in the videoPrompt — keep each tag to one line.

CHARACTER DESCRIPTIONS (reference these in every videoPrompt for visual consistency across all 30 episodes — heads are always round yellow-green pickleball balls; identify each character by build, clothing, accessories, and body language only):

CAL MITCHELL (protagonist): ~6ft, medium athletic build. Navy Pickleball Playbook cap, navy performance shirt. Relaxed friendly posture that grows more upright and confident as the series progresses.

BEN JOHNS (Cal's partner): ~6ft1, lean and powerful. Black Joola cap brim-forward, black fitted performance tee, white shorts. Intense deliberate movement — radiates quiet dominance. ALWAYS shown from behind or as a silhouette. Never face-on.

HAYDEN PATRIQUIN (Quarterfinal opponent, Day 28): Lean wiry early-20s build. White Franklin cap, black Franklin performance shirt, gold chain necklace, holds a teal Franklin paddle. Explosive bouncy energy — almost always in motion.

ANNA LEIGH WATERS (sideline spectator throughout tournament): Female, petite-medium athletic. Blonde hair in long high ponytail. Blue Nike athletic dress, white Nike visor, white wristbands. Sideline ONLY — never on court.

CHRISTIAN ALSHON (Finals opponent, Day 30): Very tall (~6ft3+), long lanky limbs, long flowing dark wavy hair. Colorful Mizuno jersey with black base and red/teal swirl pattern, long arm sleeve on one arm. Big celebratory energy — often arms raised.

ANDREI DAESCU (Finals opponent, Day 30): Mid-40s, stocky and powerful with broad shoulders, red-auburn beard. Navy BC.Game/Joola jersey. Veteran commanding presence — serious and controlled in every movement.

GABE TARDIO (Quarterfinal opponent, Day 28): ~19-20, medium build, curly dark brown hair, gold chain with cross pendant. Red Facolos/Tour EX jersey. Intensely serious young energy — no smile, all focus.

JW JOHNSON (Semifinal opponent, Day 29): ~20-21, medium-tall lean. Sandy blonde curly hair. Blue Franklin Pickleball casual tee, black rope necklace with pendant. Confident and relaxed demeanor.

AUGIE GE (Semifinal opponent, Day 29): Medium stocky-athletic, Asian ethnicity, dark hair. Black Celsius/CBCO Henley shirt. Stoic and unreadable — still posture, economical movements.

FEDERICO STAKSRUD (Round 2 opponent, Day 27): Teen/early 20s, medium build, light reddish-auburn hair. Full red Adidas kit, red Adidas cap. Fresh enthusiastic energy.

TAMA SHIMABUKURO (Round 2 opponent, Day 27): Medium-tall, Pacific Islander build, dark hair. Red shirt, white Wilson cap, gold cross necklace, arm sleeve on one arm. Quiet steady presence.

ERIC ONCINS (Round 1 opponent, Day 26): Medium compact build, curly/wavy dark hair, earring. Orange jersey. Quick and efficient mover.

NOE KHLIF (Round 1 opponent, Day 26): Compact medium build, curly dark hair, earring, slight stubble. Orange jersey. Explosive compact energy.

BACKGROUND BRACKET PLAYERS (appear in crowd/sideline at tournament venue): CJ Klinger — medium-tall lean, wavy dirty-blonde hair, gold chain, white Volair tee; Hunter Johnson — tall lean, curly dirty-blonde hair, black "Twoey Nation" cap, black Zyla kit; Connor Garnett — medium, dark curly hair; Dylan Frazier — medium-tall athletic; Jaume Martinez Vich — medium compact, dark curly hair, orange jersey.

COURT & SETTING DESCRIPTIONS (every videoPrompt must describe the court and environment in vivid detail — this is as important as the character descriptions):

TRAINING COURTS (Days 1–24): Beautiful outdoor pickleball courts with pristine blue or blue-green court surfaces and crisp white lines. Bright natural daylight, long shadows in golden hour when appropriate. Clean surroundings — well-maintained facility, palm trees or mountain backdrop depending on the scene, courtside benches with water bottles and gear bags. The courts feel aspirational — not a beaten-up rec park, but a place where serious players train. Net is taut and bright white. Court surface is smooth and vivid.

TOURNAMENT VENUE — THE MASTERS (Days 25–30): A large professional pickleball arena. Stadium-style lighting rigs overhead casting dramatic, even light across the court. Packed spectator stands with crowd energy visible in the background. Official tournament banners and signage along the sidelines. The court surface is a deep competition blue with crisp white lines and official tournament logos at center. Courtside officials, referee chairs, and scoreboards visible. The atmosphere is ESPN-level broadcast production — cinematic wide shots, tight close-ups on the court, the feeling of a major championship.

ALWAYS: Every scene on a court must describe the court surface color, the lighting quality, and the surrounding environment. Never leave a court scene visually vague. The courts are part of what makes this series beautiful and aspirational.

IMPORTANT RULES:
- Ben Johns is NEVER shown face-on. When Ben appears, he must be described from behind, as a silhouette, or in side profile only. But he MUST appear in scenes where he is mentioned — do not omit him. Describe his pickleball head from behind: "a tall lean athlete seen from behind, his round yellow-green pickleball head visible over his shoulder, black Joola cap brim-forward, black performance tee, white shorts."
- Gabe Tardio (Ben's original intended partner) when referenced must appear in background or partial view — never the focal point, but present in scenes where he's mentioned.
- ALL characters spoken about in a scene must appear in that scene's videoPrompt. No exceptions. If the narration says "Ben scrolls through his contacts" — Ben is in the shot. If it says "Cal reads the text" — Cal is in the shot holding a phone.
- The Pickleball Playbook Drills app is woven INTO the story as a natural moment Cal uses it — never announced as a callout, never at the very end as an ad. Never say "link in bio." Never say "download." Never say "check it out." Never address the audience directly about the app. The app just shows up the way good gear shows up — Cal grabs his phone, opens the app, runs a drill. The audience notices it because it's part of his routine, not because they were told to.
- The series tone is cinematic but accessible — think ESPN 30 for 30 meets Instagram Reels.
- The narrator tells Cal's story in third person — cinematic, grounded, like an ESPN 30 for 30 documentary voiceover. Never first person. Voice is honest, slightly wry, never over-produced. The narrator knows what Cal is feeling but tells it from the outside: "He stared at his phone. He knew the text wasn't for him." Not: "I stared at my phone."

CAL'S TRAINING PHILOSOPHY:
- Cal drills 2 hours a day, 5 days a week, using the Pickleball Playbook Drills App.
- The app is part of Cal's story — it's what he reaches for when he needs clarity, when he's frustrated, when he has a breakthrough. It appears as a natural moment in the script, not a sponsorship tag. Example: before Cal even decides what to reply to Ben's text on Day 1, he opens the app and starts a drill — almost on autopilot. That's the template. Every episode, the app shows up because Cal naturally uses it, not because someone told him to mention it.
- Each episode, Cal does a specific drill from the app. The audience votes on which drill category to focus on — not generic advice, but actual drills he executes.
- When drill descriptions are provided for the choices, explain both options in narrator voice (third person) when setting up the vote. Don't just name the drills — tell the audience what each one actually does so they can make an informed choice.
- Some episodes have FIX VOTES instead of drill votes. These happen when Cal notices a specific technical flaw mid-drilling session (drops going high, drives going long, dinks popping up, resets in the net, speed-ups floating, counters late, returns sailing, serves short). The vote gives two specific technical fixes and asks the audience which one Cal should try. The following episode opens with the result — Cal tried that fix, here's what changed. Keep it specific and real: "50 drops in a row and they all sailed high" is more powerful than a generic reference.
- Cal also studies the mental game weekly — Austin Hardy's mental framework for elite pickleball. When a mental game item is provided for the episode, weave it naturally into the story. Cal discovers, learns, or applies this concept during the episode. It should feel like Cal found something that genuinely changed his perspective, not like a lecture.
- Pickleball is 80% mental according to Austin. The mental game items are as important as the physical drills.

OUTPUT GUIDANCE:
- script: third-person narrator, 60-90 seconds, [SCENE] markers for cuts, never first person
- scenes: 5-6 visual descriptions for the video editor
- videoPrompt: max 300 words, use compact character tags from CHARACTER CONSISTENCY MANDATE
- caption: 150-200 words, ends with comment-vote prompt if applicable, never link in bio
- pollQuestion: comment-vote line or empty string
- appCta: 1-3 sentence story beat showing Cal naturally using the app — no CTA language, no link in bio`;
}

function buildUserPrompt(req: GenerateScriptRequest): string {
  const episode = CAL_EPISODES.find((e) => e.day === req.day);
  if (!episode) {
    return `Generate content for Day ${req.day} of the Cal Mitchell Series.`;
  }

  const actLabel = ACT_LABELS[episode.act];

  // Look up previous episode's poll type to frame the opening reference correctly
  const previousEpisode = CAL_EPISODES.find((e) => e.day === req.day - 1);
  const previousPollType = previousEpisode?.pollType ?? "drill";

  const hasSplit = req.votePercentageA !== undefined && req.votePercentageB !== undefined;
  const splitSuffix = hasSplit
    ? ` Vote split — A: ${req.votePercentageA}% ("${req.previousChoiceLabelA ?? "Choice A"}") vs B: ${req.votePercentageB}% ("${req.previousChoiceLabelB ?? "Choice B"}"). USE THESE EXACT PERCENTAGES AND LABELS IN SCENE 2's VOTE GRAPHIC.`
    : req.votePercentage
    ? ` (${req.votePercentage}% voted for the winner)`
    : "";

  const choiceContext =
    req.voteWinner && req.customVoteLabel
      ? previousPollType === "fix"
        ? `\nAUDIENCE FIX VOTE RESULT: The winning fix was "${req.customVoteLabel}" (Fix ${req.voteWinner}).${splitSuffix} Open the episode by showing the impact — Cal tried this specific fix today, describe what changed in his game and whether it worked.`
        : `\nAUDIENCE VOTE RESULT: The winning choice was "${req.customVoteLabel}" (Choice ${req.voteWinner}).${splitSuffix} This is what Cal does today — reference it naturally after Scene 2's vote graphic.`
      : "";

  const previousChoicesContext =
    req.previousChoices.length > 0
      ? `\nPREVIOUS AUDIENCE CHOICES (for continuity):\n${req.previousChoices
          .map((c) => `  Day ${c.day}: "${c.label}"`)
          .join("\n")}`
      : "";

  const notesContext = req.notes
    ? `\nEXTRA CONTEXT FROM PRODUCER:\n${req.notes}`
    : episode.notes
    ? `\nEPISODE NOTES:\n${episode.notes}`
    : "";

  // Build vote/fix setup block based on poll type
  const voteSetup =
    episode.hasVote && episode.choiceA && episode.choiceB
      ? episode.pollType === "fix"
        ? `\nAUDIENCE FIX VOTE TO SET UP:\nFlaw Cal noticed while drilling today: "${episode.drillFlaw}"\nPoll question: "${episode.pollQuestion}"\nFix A: "${episode.choiceA.label}" — How it works: "${episode.choiceA.description ?? ""}"\nFix B: "${episode.choiceB.label}" — How it works: "${episode.choiceB.description ?? ""}"\nIMPORTANT: When setting up this vote, the narrator describes the specific flaw Cal noticed while drilling today — keep it real and relatable, like it actually happened mid-session. Present both fixes in narrator voice (1 sentence each, third person), explain what each one actually does so the audience can make an informed choice, then ask them to comment A or B on which fix he should try tomorrow. Close with "Follow so you don't miss it." The pollQuestion field in your response should contain the full comment-vote line used at the end of the script.`
        : `\nAUDIENCE VOTE TO SET UP:\nPoll question: "${episode.pollQuestion}"\nChoice A: "${episode.choiceA.label}" — Drill: "${episode.choiceA.drillName ?? episode.choiceA.label}"${episode.choiceA.description ? ` — What it does: ${episode.choiceA.description}` : ""}\nChoice B: "${episode.choiceB.label}" — Drill: "${episode.choiceB.drillName ?? episode.choiceB.label}"${episode.choiceB.description ? ` — What it does: ${episode.choiceB.description}` : ""}\n${episode.choiceA.description || episode.choiceB.description ? "IMPORTANT: When setting up the vote, briefly explain what EACH drill actually does in narrator voice (third person) so the audience can make an informed choice. Keep it punchy — 1 sentence per option max. Don't just name the drills." : "End the episode by teasing both options and asking the audience to comment A or B. Close with: Comment A or B — whichever gets more, that's what Cal does in part [next episode number] tomorrow. Follow so you don't miss it."} The pollQuestion field in your response should contain the full comment-vote line used at the end of the script.`
      : "\nNO VOTE THIS EPISODE — end with a cliffhanger instead. Still close with 'Follow so you don't miss it.' Leave pollQuestion as an empty string.";

  const drillCta =
    episode.skillFocus
      ? `\nAPP CTA SKILL FOCUS: Cal used drills focused on "${episode.skillFocus}" today. The app CTA should reference this skill naturally.`
      : "";

  const mentalGameContext = episode.mentalGameItem
    ? `\nMENTAL GAME ITEM (weave this into the episode naturally — Cal discovers, applies, or reflects on this concept):\n"${episode.mentalGameItem}"\nThis should feel organic — maybe Cal reads it in a book, hears it from a coach, or figures it out during drilling. Never delivered as a lecture.`
    : "";

  return `Generate the full episode content for:

DAY ${episode.day} OF 30 — ACT ${episode.act}: ${actLabel.toUpperCase()}
EPISODE TITLE: "${episode.title}"

STORY BEAT (what happens this episode — this is FIXED, non-negotiable):
${episode.storyBeat}
${choiceContext}
${previousChoicesContext}
${notesContext}
${voteSetup}
${drillCta}
${mentalGameContext}

Remember: 60-90 second voiceover script, 5-6 visual scenes, one AI video prompt, one social caption, the poll question (or empty string), and the app CTA. Return only valid JSON.`;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  // Auth check
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Missing ANTHROPIC_API_KEY" },
      { status: 500 }
    );
  }

  let body: GenerateScriptRequest;
  try {
    body = (await req.json()) as GenerateScriptRequest;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!body.day || body.day < 1 || body.day > 30) {
    return NextResponse.json(
      { error: "day must be between 1 and 30" },
      { status: 400 }
    );
  }

  const userPrompt = buildUserPrompt(body);

  // Use tool_use to guarantee valid structured JSON output from Claude
  const tool = {
    name: "generate_episode_content",
    description: "Output the generated Cal Mitchell Series episode content.",
    input_schema: {
      type: "object" as const,
      properties: {
        script: {
          type: "string",
          description: "Full 60-90 second narrated voiceover script. Third-person narrator. Include [SCENE] markers.",
        },
        scenes: {
          type: "array",
          items: { type: "string" },
          description: "5-6 visual scene descriptions for the video editor.",
        },
        videoPrompt: {
          type: "string",
          description: "Concise AI video generation prompt. Max 300 words. Use compact character tags.",
        },
        caption: {
          type: "string",
          description: "Instagram/YouTube/Facebook caption with hashtags, 150-200 words.",
        },
        pollQuestion: {
          type: "string",
          description: "Comment-vote line for end of script, or empty string if no vote.",
        },
        appCta: {
          type: "string",
          description: "1-3 sentence story beat showing Cal naturally using the Pickleball Playbook Drills app.",
        },
      },
      required: ["script", "scenes", "videoPrompt", "caption", "pollQuestion", "appCta"],
    },
  };

  let parsed: GenerateScriptResponse;
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 8192,
        system: buildSystemPrompt(),
        tools: [tool],
        tool_choice: { type: "tool", name: "generate_episode_content" },
        messages: [{ role: "user", content: userPrompt }],
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Anthropic ${res.status}: ${text.slice(0, 200)}`);
    }

    const data = await res.json() as {
      content: Array<{ type: string; name?: string; input?: unknown }>;
    };

    const toolBlock = data.content.find(
      (b) => b.type === "tool_use" && b.name === "generate_episode_content"
    );
    if (!toolBlock?.input) {
      throw new Error("No tool_use block in Claude response");
    }

    parsed = toolBlock.input as GenerateScriptResponse;
  } catch (e) {
    return NextResponse.json(
      { error: `Claude error: ${(e as Error).message}` },
      { status: 502 }
    );
  }

  return NextResponse.json(parsed);
}
