# Reading Room

A live-stream reading show in one HTML file. Two animated KI co-hosts, chosen from a cast of six, read names, birthdates, pairs, questions and cards from the chat in four layers, with browser voices, captions and stream-ready framing.

Open `index.html` in a browser. It needs no internet connection and no other files.

## What it does

- **The cast.** Six characters, any of them in either seat: Amara (African woman), Kwame (African man), Charlotte (British woman), James (British man), Mei (East Asian woman) and Arjun (South Asian man). Hosts tab → Character. Choosing a character sets their name and a voice that suits them: African English voices for Amara and Kwame, British voices for Charlotte and James (Sonia, Libby, Ryan, Thomas), Asian English voices for Mei and Arjun (Luna from Singapore, Prabhat from India), then other natural voices.
- **Look: Illustrated or Lifelike.** Hosts tab → Look. Lifelike draws the same characters closer to real people: skin texture and natural tone variation, light from one side with contouring (eye sockets, cheekbones, temples, jaw), the soft shadow hair casts on the forehead, a warm rim light, detailed eyes (iris fibres, inner corners, lashes), brows drawn hair by hair, fuller lip shading, and strand, coil and fabric textures on hair and clothes. Blinking, breathing and lip sync work the same in both. Shading is adjusted to each skin tone. It is a painted portrait, not a photo. `look-comparison.png` shows all six characters in both styles.
- **Animated hosts.** Layered SVG portraits with shaded skin, eyes with irises and highlights, natural and double blinks, small glances, breathing, gentle head movement, expressive brows, and mouth shapes driven by each spoken word (open, wide, round and closed shapes from the word's letters). The speaking host gets a coloured glow, a raised frame and moving level bars.
- **Voices.** Each host has its own voice, rate, pitch and volume (Hosts tab). The voice list is split into **Women's voices** and **Men's voices**, with the group that matches the host on top, and each voice is labelled Woman or Man (browsers do not report this, so the app recognises over 200 known voice names from Edge, Chrome, Windows and Apple). Voices it cannot recognise sit under "Not sure": press Test voice to hear them. If you pick a man's voice for a woman host, or the other way round, a warning appears under the menu. Defaults prefer African English voices where the browser has them: in Microsoft Edge, Asilia and Chilemba (Kenya), Ezinne and Abeo (Nigeria), Leah and Luke (South Africa), Imani and Elimu (Tanzania); then natural British and American voices.
- **On stage: both hosts or one.** Hosts tab → On stage: Both, Amara only or Kwame only. With one host, they get a larger frame on the left with the reading visual beside them, and they read every layer, welcome the chat and handle requests themselves.
- **Story-like flow.** Each reading is told as a story about the person: it opens on their birthdate ("Let me tell you a story about Wanjiru. It begins on the 15th of September, 1990, under a Virgo Sun"), each layer opens with a bridge that picks up what was just said and leads into the next ("So that is the Wanjiru the world meets first… But a story is never only its first page"), and consecutive readings are joined with a page-turn ("And with that, Wanjiru's chapter closes. Let us turn the page to Amina and Brian").
- **Pair readings for every kind of bond.** Love and relationship, Business and work partners, Friendship, Family, and Conflict and resolution. Conflict reads how each person argues, what calms each one, how to talk to each, the bridge between their styles, the specific fix for their main friction point and four repair steps, and ends with a safety line pointing to real support if a conflict involves fear, threats or harm. In bulk paste, end a pair line with `work`, `friends`, `family` or `conflict`.
- **Who speaks.** Co-hosting (lead reads, partner asks chat to wait, reacts between layers and closes), alternate layer by layer, or one host only. The lead alternates between readings.
- **Wait & Pick queue.** Add a person (name, birthdate, optional time, birthplace, personality type and question), a pair (love or business), a question (with or without a birthdate) or a card (random or chosen). Or paste several lines from chat at once:
  - `Wanjiru, 15.09.1990`
  - `Amina & Brian, 04.03.1992, 20.11.1988`
  - `Kofi & Zawadi, 1985-06-01, 1993-12-12, work`
  - `Njeri & Wambui, 02.05.1994, 11.08.1996, friends` (also `family` or `conflict`)
  - `Wanjiru, 15.09.1990, deep, report`
  - `Wanjiru, 15.09.1990, card`
  - `Wanjiru, 15.09.1990, Will I find love this year?`
  - `? Will I find love this year`

  Dates can be written 1990-09-15, 15.09.1990, 15/09/1990, 15 Sep 1990 or September 15, 1990. Lines that cannot be read are reported, not added.
- **Four-layer readings, thorough on the first pass.** Surface and vibe, Deeper pattern, Pairing insight, Reflection and next prompt. A person reading is about 400 to 500 words (around three minutes); a pair about 350 to 400.
  - Person: Sun, Moon (both possible signs when the Moon changed sign that day and there is no birth time), Sun–Moon blend, rising sign with a birth time, element and modality balance, Venus, Mars, the tightest aspect, how to reach their heart, love language, what does not work, personality type in love, an answer to their question, a reflection question and something they need to hear.
  - Pair: element pairing, overall score, similarity, strongest and weakest areas, the contacts that bond and that rub, how each reaches the other's heart, polarity, how each argues and the fix, personality pairing, the first improvement steps. Business mode reads working style, pressure and who leads.
  - Deep (Show tab → Reading depth, or per entry in the form, or `deep` at the end of a pasted line): about 900 words, six to seven minutes. Adds the Moon phase they were born under, the Sun and Moon houses (with a birth time), how their mind works (Mercury), their life teacher (Saturn), their tender spot (Chiron), work and calling with suitable roles and a first step, money, their growth path (North Node), the year ahead (Jupiter and Saturn contacts to their chart over the next twelve months, by month) and their next big turning point (Saturn return, Jupiter return and similar).
  - Card: 24 connection cards (The Baobab, The Calabash, The Talking Drum, The Weaver and more) with the current Moon phase.
- **Written reports on request.** Tick "Report requested" in the form, or add `report` to a pasted line. On stream, the host tells the person their report is being prepared. Afterwards, press **Report** next to their name in the queue: a print-ready A4 page opens in a new window (never on the stage), always at deep level: their placements, element balance, love, the full reading in four chapters, work and calling, the year ahead and turning points; pairs get the score ring and area bars. Use the Print button and "Save as PDF", then send it to them yourself. The app collects no email addresses or contact details, which keeps you clear of storing personal data.
- **Questions answered offline.** A question engine (`src/answers.js`) recognises about 50 kinds of question: love, an ex, cheating, crushes, marriage, heartbreak, careers, business and business partners, study, money, debt, investing, family, children, friends, moving, purpose, confidence, stress, decisions, forgiveness, luck, hard times, the year ahead, and sign compatibility ("Are Leo and Scorpio compatible?"). It notices how a question is asked: "when" questions get real timing windows from Jupiter and Saturn's contacts to the chart over the next twelve months; "will I" questions are answered as conditions, not yes or no; questions about what someone else feels are turned towards the asker's own chart, with an invitation for a pair reading. With a birthdate it answers from the chart, with a named sign from that sign, otherwise with general guidance and a card. Crisis and abuse questions are never read as entertainment: the hosts answer with care and point to real support, with no reactions or chat prompts; health, legal, money, death and gambling questions are answered safely.
- **AI answers (optional, offline).** Show tab → AI answers. A small AI model runs inside the browser on the computer's graphics card and writes the answers to viewers' questions in natural words, from the person's real chart facts and the question engine's notes. Choose Small (about 0.9 GB, fastest), Balanced (about 1.6 GB, recommended) or Best (about 2.3 GB, needs a strong graphics card), and press **Download and switch on**. The first download needs internet; the model is then stored in the browser and works offline (it starts again automatically next time). Answers are written in the background while earlier readings are on air (the queue shows "AI answer ready"), and the Try box lets you test a chat line first. Every answer is checked before it is spoken: it must not name signs the person does not have, years or dates, promises, links or "as an AI"; real timing always comes from the planets, not the AI. Safety, health, legal and money questions, and anything that fails a check or takes longer than 25 seconds, are answered by the built-in engine. Needs WebGPU: a recent Microsoft Edge or Chrome on a computer with a graphics card. The AI library (web-llm 0.2.89, Apache 2.0) is embedded in the file and stays dormant until switched on.
- **Paced beats.** Optional breath pause between layers (1 to 10 seconds, with a ring on stage), co-host reactions and chat prompts, so a reading fills time without dead air.
- **Interruptions that pick up where they left off.** Press "Ask chat to wait", "Call for next" or any Host talk button during a reading and nobody is cut off: the host finishes the sentence, the other host handles it ("Chat, one moment, we see all your names…"), then the reader leads back in ("Right, where were we? Wanjiru, and the deeper pattern layer. Let me carry on.") and continues from the next sentence. With one host on stage, they do both.
- **Host talk row.** How to join (the four ways: name and birthdate; two names and birthdates for a pair; name, birthdate and a question; name, birthdate and the word card), Pair invite (partners, friends, family, work, conflict), Engage chat, Thank chat, Short break (a "Be right back" screen until you press Resume or `P`, then "And we are back"), and a box to **type anything for a host to say**, choosing Auto, the left seat or the right seat. Keys: `J` how to join, `B` short break.
- **Host size.** Hosts tab → Size on stage: Normal or Large. Large makes the hosts about 17% bigger and moves the centre visual and lower third to make room; the disclaimer moves under the LIVE badge. Lifelike textures are painted at double resolution so they stay sharp on large frames and 1080p captures.
- **Personal cards and questions from chat.** A card with a name and birthdate is read for that person (their Sun and Moon, and how their element uses the card). Pasted chat lines understand `Wanjiru, 15.09.1990, card` and `Wanjiru, 15.09.1990, Will I find love this year?`.
- **Live controls.** Read next, Pause or Resume, Skip layer (jumps straight on), Stop (silences instantly), Ask chat to wait, Call for next, Open show, Close show, Clean view. Keys: `N` `P` `S` `Esc` `W` `C` `H` (in clean view, `Esc` exits clean view instead of stopping).
- **Stream-ready stage.** 16:9, dark studio, LIVE badge and clock, up-next line, a centre visual (Sun-sign emblem, score ring with top areas, or the card), progress through the four layers, a lower third and broadcast-style captions with the current word highlighted. Clean view shows only the stage, full window, with notices hidden. To come back: move the mouse (or tap) and an "Exit clean view" button appears top right; it hides again after three seconds of stillness, and the cursor hides too, so neither shows on stream. `Esc`, `H` or a double-click on the stage also exit.
- **Voice-safe text.** Everything spoken passes through a cleaner: no emojis, markdown, symbols or links are read aloud; "68/100" becomes "68 out of 100", "&" becomes "and", line breaks become pauses. Long text is split into sentences so Chrome does not cut it off.
- **Framing.** The show opens with a reflection-and-entertainment statement, the stage always shows "For reflection and entertainment only · not advice", an optional spoken reminder plays every five readings, and health answers say they are not medical advice.
- **Never stuck.** If the browser has no voices, or a voice fails, the show switches to captions with mouth movement and keeps going.

## Streaming it

- **Stage window (recommended).** Press **Stage window** in the controls. The stage moves into its own window with nothing else in it: no buttons, menus or mouse pointer. Capture that window ("Reading Room · Stage") in OBS, Streamlabs or TikTok Live Studio, and run the show from the main window, where every control stays, including the Say box and host settings. It is the same live stage moved across, so voices, lip sync and captions stay in sync. Keyboard shortcuts work in both windows; press F11 in the stage window for full screen. Close it, or press "Bring the stage back here", to return the stage. If nothing opens, allow pop-ups for the page. Keep the stage window visible on a screen (not minimised) so the browser keeps animating it.

- Use **Microsoft Edge** for the best free voices (the "Natural" online voices, including the African English ones).
- Capture the browser **window** (OBS: Window Capture, or Display Capture) and the **desktop audio**. Press `H` for clean view, or crop to the stage.
- OBS's own Browser Source does not support browser speech voices; use window capture for sound, or turn on "Captions only" in the Show tab if you only need visuals there.
- Run the controls from a second window or a phone browser if you like: the layout works down to phone width.

## The Reading Room skill

`ki-show/skill/reading-room.zip` is a Claude skill with everything about this show: how it is built, the rules we agreed (add, do not remove; offline; voice-safe; safety), how to extend it, how to test it, and a Reader mode so Claude can give readings in the show's style directly in chat (with a script that computes real charts). Upload the zip in Claude (Settings, Capabilities, Skills). It is also installed in this project at `.claude/skills/reading-room`, so Claude Code sessions here load it automatically.

## Files

| File | Purpose |
|---|---|
| `index.html` | The single file to open or host (built) |
| `build.py` | Inlines everything from `src/` and the shared chart modules into `index.html` |
| `src/voice.js` | Speech engine: voices, sentence chunks, cancel, pause, word events, captions-only fallback, voice-safe text |
| `src/hosts.js` | The two SVG co-hosts and their animation |
| `src/ai.js` | Optional offline AI answers (web-llm, embedded as dormant text from `src/vendor/`) |
| `src/answers.js` | The offline question engine and safety answers |
| `src/readings.js` | Four-layer readings for people, pairs, questions and cards; show lines; date and chat-line parsing |
| `src/report.js` | The printable A4 report for any entry |
| `src/cards.js` | The 24 connection cards and their card faces |
| `src/show.js`, `src/show.css`, `src/index.html` | Stage, queue, controls and settings |

The readings reuse the chart engine and texts from `../birth-chart/src` (Natal Chart Studio), so a reading on stream agrees with the full app.

Edit files in `src/`, then run `python3 build.py`.

## Limits of a browser-only show

- **Voices depend on the browser and computer.** Chrome on Windows has a few voices, Edge has many natural ones, Safari uses the Mac's voices. The exact voice in a recording (for example a Kokoro "bf_emma" sample) cannot be reproduced without that model.
- **Readings are written from templates**, built from the chart and card texts. They do not invent new sentences or answer free questions the way an AI model would.
- **Lip sync follows word timings** reported by the voice, not the audio itself, so it is close but not frame-exact. Some voices report no word timings; the mouth then moves in a natural speaking rhythm instead.
- Possible upgrades: an AI API behind a small server for freely written readings (needs a key and a server; never put a key in this file), a local neural voice such as Kokoro running in the browser (large download, needs a fast computer), or pre-generated audio and scripts for planned segments.
