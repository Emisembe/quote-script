---
name: reading-room
description: Build, extend, fix or run "Reading Room", the offline live-stream reading show in one HTML file (animated KI co-hosts with lip sync and browser voices, four-layer astrology readings for people, pairs, questions and cards, a Wait & Pick queue, interruptions that resume, host talk, a Stage window for OBS capture, printable reports and an offline question engine), and give readings in the show's story style directly in chat. Use whenever the user mentions the Reading Room, the KI show or KI co-hosts, Amara, Kwame, Charlotte, James, Mei or Arjun, ki-show/index.html, wants a new feature, host, voice, question type, reading type or fix for the show, wants to go live with it, or asks for a reading, a pairing, a card or an answer to a question "like the Reading Room does it".
---

# Reading Room

A live-stream reading show that runs offline in one HTML file. Two animated co-hosts (or one) read names, birthdates, pairs, questions and cards from the chat in four story-like layers, with browser voices, captions and stream-ready framing. Readings come from a real astronomy-based chart engine shared with Natal Chart Studio (`birth-chart/`), so the show agrees with the full chart app.

This skill has two modes. Decide which one the request needs:

- **Builder**: change, extend, fix, test or explain the app. Read "Builder rules" and `references/architecture.md`.
- **Reader**: give a reading, a pairing, a card or answer a question in chat, in the show's voice. Read "Reader mode" and `references/reading-style.md`.

## Builder rules (agreed with the owner; never break them)

1. **Add, do not remove.** We build on what exists. Never remove a feature, button, setting, text or behaviour unless the owner explicitly asks or approves. Corrections are fine; deletions need a question first.
2. **Explain first when asked.** If the owner says "tell me what you think first", answer with a short recommendation and wait. Otherwise build.
3. **Everything stays offline and in one file.** No CDNs, fonts or APIs at runtime. (Agreed exceptions: the optional AI model and the optional human-voice runtime and model download once when the owner switches them on; everything else, including both libraries, is inside the file.) `python3 build.py` inlines every script and style (including `../birth-chart/src` modules) into `ki-show/index.html`. Edit files in `ki-show/src/`, never the built `index.html`.
4. **Voice-safe text.** Everything a host says must read well aloud: no symbols, emoji, markdown, slashes or "&"; dates as "the 15th of September, 1990"; numbers as words where it matters ("68 out of 100"). Run new text through `KIVoice.sanitize` in mind.
5. **Reflection and entertainment, never prediction or advice.** Keep the disclaimer on stage. Health, legal and money answers say they are not advice. Crisis and abuse questions never get a reading: they get the safety answer (no reactions, jokes or chat prompts). Do not read another person's mind ("does he love me"): read the asker and offer a pair reading.
6. **Story flow.** Readings are told as a story about the person, using their name and birthdate, with bridges between layers ("But a story is never only its first page") and page-turns between readings.
7. **Never stuck on air.** Any failure falls back gracefully: no voices means captions only, a failing voice switches to captions, a reading error puts the entry back in the queue.
8. **Test before delivering**, then commit with a clear message, push, and give the owner the built `index.html`. See "Testing".
9. **Talk to the owner plainly.** Short answers, no jargon, say what changed and what they need to do. They stream with Microsoft Edge and OBS / TikTok Live Studio.

## What exists (feature map)

| Area | What it does | Where |
|---|---|---|
| Hosts | 6 characters (Amara, Kwame: African; Charlotte, James: British; Mei: East Asian; Arjun: South Asian), layered SVG, blinking, breathing, glances, brows, viseme lip sync from spoken words. Look: Illustrated or Lifelike (skin, hair and fabric textures, contouring, detailed eyes). Size: Normal or Large. On stage: both or one. | `src/hosts.js`, Hosts tab |
| Voices | Web Speech API, one voice per host with rate, pitch, volume. Sentence chunks (Chrome cuts long text), word events for lip sync and captions, cancel, pause, yield at a sentence end. Voices labelled Woman / Man / Not sure and grouped to match the host. Edge "Natural" voices are best but need internet; everything else is offline. | `src/voice.js` |
| Human voices | Optional Kokoro TTS (kokoro-js 1.2.1 embedded as dormant text `kokoro-lib`); runtime files (`ort-wasm-simd-threaded.jsep.mjs/.wasm` from the transformers 3.5.1 CDN folder) fetched once into Cache API `reading-room-voice-runtime` and given to `env.wasmPaths` as blob URLs; model `onnx-community/Kokoro-82M-v1.0-ONNX` q8 on wasm (about 90 MB) or fp32 on WebGPU (about 330 MB) in `transformers-cache`. Voices stored as `human:<id>` (e.g. `human:bf_emma`) with `fallbackVoice` kept as the browser backup. voice.js `humanChunk` plays AudioBuffers, spreads word events over the audio for captions and visemes, prefetches the next sentence, suspends on Pause, stops on Cancel, and falls back to the backup voice on any error or blocked audio. Test with `KIHuman._test.setEngine({ generate })`. | `src/human.js`, `src/voice.js`, Hosts tab |
| Readings | Four layers: Surface and vibe, Deeper pattern, Pairing insight, Reflection and next prompt. Person (Standard ~500 words or Deep ~900 with Moon phase, houses, Mercury, Saturn, Chiron, work and money, North Node, year ahead, turning points). Pair: love, work, friendship, family, conflict. Card: 24 African-inspired cards, personal with a birthdate. Question: see question engine. | `src/readings.js`, `src/cards.js` |
| Question engine | Offline, about 50 question types (love, ex, cheating, crush, marriage, career, business, study, money, debt, family, friends, moving, purpose, confidence, stress, decisions, luck, year ahead, hard times, forgiveness, sign compatibility). Understands when / will I / should I / about someone else. Answers from the chart, a named sign, or general guidance. "When" questions get real Jupiter and Saturn windows. Safety answers for crisis, abuse, health, death, gambling, law. | `src/answers.js` |
| AI answers | Optional, offline after a one-time model download: web-llm 0.2.89 embedded as dormant text (`<script type="text/plain" id="webllm-lib">`), run in a classic Web Worker (module workers fail on file://), IndexedDB model cache. Models Small (Llama 3.2 1B), Balanced (Qwen 2.5 1.5B), Best (Llama 3.2 3B); f32 builds when the GPU lacks shader-f16. Writes only the question answer from chart facts plus the engine draft; `vet()` rejects unknown signs, years, promises, links, 'as an AI' and bad lengths; engine-only topics (crisis, abuse, health, death, gamble, legal, invest) never reach it; timing always from `lines.timing`. Answers prefetched in the background, 25 s wait at read time, then the engine. Test with `KIAI._test.setEngine(fake)`. | `src/ai.js`, Show tab |
| Show flow | Wait & Pick queue, form (person, pair, question, card, depth, report requested), bulk paste from chat, Read next, Pause, Skip layer, Stop, co-host reactions, paced beats, chat prompts, reminders, auto-continue. | `src/show.js` |
| Interruptions | Ask chat to wait, Call for next and Host talk buttons work mid-reading: the host finishes the sentence, the other host handles it, the reader says where they were and continues from the next sentence. | `show.js` (`interrupt`, `handleInterrupts`, `sayLine`) |
| Host talk | How to join, Pair invite, Engage chat, Thank chat, Short break (Be right back screen until Resume), and a Say box for any words, choosing Auto, left or right host. | `index.html` `#talk`, `show.js` |
| Streaming | Stage window (the live stage moves into its own window for capture; controls stay in the main window), Clean view (stage only; exit with mouse move, Esc, H or double-click), captions, LIVE badge, up next, lower third. | `show.js` (`openStageWindow`), `show.css` |
| Reports | On request ("report" in the chat line or the checkbox): the host says it is being prepared; the queue's Report button opens a print-ready A4 page (always deep) to save as PDF and send manually. No contact data is collected. | `src/report.js` |

Chat-line syntax for bulk paste (also what "How to join" tells viewers):
`Wanjiru, 15.09.1990` · `Amina & Brian, 04.03.1992, 20.11.1988` (+ `work`, `friends`, `family`, `conflict`) · `Wanjiru, 15.09.1990, card` · `Wanjiru, 15.09.1990, Will I find love this year?` · `? Will I travel` · add `deep` and/or `report`.

## Owner support (answers to questions the owner has asked)

- **Does it work offline?** Yes, all of it, except Microsoft Edge's "Natural" voices (they need internet; without it the show uses captions) and the AI model's first download.
- **Is the AI downloaded?** The Show tab's AI panel says "Ready: the … model is running offline on this computer" when it is. "Loading …%" means it is still downloading (first time) or starting from the computer (later times).
- **Do I download the AI every time?** No. The model is stored in the browser (IndexedDB) after the first download and starts by itself next time, offline, if "Let the AI write the answers" stays ticked. Moving or renaming the show file is fine (all local files share one browser storage). It downloads again only in another browser, in an InPrivate window, after clearing the browser's site data, or after "Delete the downloaded model".
- **How fast is it?** Seen on the owner's computer: about 67 seconds for the first Balanced answer after loading (the graphics card warms up on the first answer; later ones are faster). Under about 25 seconds is good for live use because answers are prepared in the background while earlier readings play. If answers stay around a minute, recommend the Small model. At read time the show waits at most 25 seconds, then uses the built-in engine, so a slow AI never stops the show.
- **Better AI answers**: the Try box (and chat lines) need a name and birthdate, e.g. `Wanjiru, 15.09.1990, What is the best way to approach conflict?`; without them the AI can only answer generally.
- **Hiding the controls on stream**: use the Stage window (capture only "Reading Room · Stage"); Clean view also works with keyboard shortcuts, and is left by moving the mouse, Esc, H or a double-click.
- **Choosing voices**: the voice menu is grouped Woman / Man / Not sure, with the group matching the host on top; Edge has the most natural voices.

- **Version line**: the Show tab shows `VERSION` and `WHATS_NEW` from `show.js`. Update both with every delivered change, so the owner can tell which file is newest.
- **Where files live**: the owner keeps everything in a Google Drive folder named "Reading Room": the show as "Reading Room - Show.zip" (the built file is over the 7.5 MB connector limit, so it is zipped), "Natal Chart Studio.html", "Reading Room - Skill.zip", the guides as Google Docs, a "START HERE" doc, "Samples" and "Older versions". For an update: move the old file into "Older versions" with its date in the name, then upload the new one under the same name.
- **Human voices**: Hosts tab, Download and switch on, then "Give both hosts a human voice". Accents are British or American only. If a human voice is not loaded, the host's backup browser voice reads.

## How to extend (common requests)

- **New question type**: add an entry to `Q` in `src/answers.js` (`id`, `topic`, weight `w`, regex `re`, `build(P)` returning `core`, `advice`, `reflect`; optional `timing` natal points and `timingWhat`). Use `P.chart` (full chart), `P.signOnly` (named sign) or no `P` (general). Then add test questions to the question test and check classification and text.
- **New host line or segment**: add to `LINES` in `src/readings.js` (arrays pick a variant), a button with `data-talk` in `index.html`, and a case in `performTalk` in `show.js`. Mid-reading it is handled by the interruption flow automatically.
- **New character**: add to `CHARACTERS` in `src/hosts.js` (skin, lips, eyes, brows, hair `back`/`front`/`ears`, `body`, optional `facial`), a voice preference list in `PREF` in `src/voice.js`, a hair texture in `HAIR_TEX`, and its gender to `GENDER_OF`.
- **New pair mode**: add to `PAIR_MODES` and the bond builder in `readings.js`, and a keyword in `parseLineCore`.
- **New language**: start with the show talk (`LINES`) and keep readings in English unless the owner asks for full translation; pick voices by `lang`.

## Testing

Use the pre-installed Playwright (`require('playwright')`), open `file:///…/ki-show/index.html`, and fake speech when you need voices: stub `speechSynthesis` and `SpeechSynthesisUtterance` in `addInitScript`, fire `onstart`, `onboundary` per word and `onend` on timers. `KIVoice.setSilentPace(n)` speeds up captions-only runs. Check at least: a person, pair, card and question reading complete; Stop and Skip; an interruption resumes without repeating; the Stage window opens and returns; layouts at 1920, 1280, 1024 and 390 pixels have no overflow; no page errors. For text, load the modules in Node with `vm` and scan readings and answers for `undefined`, `NaN`, `{placeholders}`, empty lines and odd characters. See `references/architecture.md` for the module APIs.

## Reader mode (readings in chat)

When asked for a reading, a pairing, a card or an answer without the app, write it the way the hosts say it. Full patterns and an example are in `references/reading-style.md`. In short:

1. **Get the facts right.** The Sun sign follows the birthdate. The Moon and the other planets need an ephemeris: if a shell is available, compute them with the chart engine (`birth-chart/src/engine.js` with astronomy-engine, as `references/architecture.md` shows). If you cannot compute a placement, do not guess it; read from the Sun sign and say that a full reading needs the chart.
2. **Four layers, told as a story**: open on their name and birthdate; Surface and vibe; a bridge; Deeper pattern; a bridge; Pairing or love insight (or the answer to their question); Reflection with one question to carry and something they need to hear; then invite the next guest.
3. **Voice and tone**: warm, specific, never vague praise; short spoken sentences; their name a few times; no symbols; reflection, not prediction.
4. **Questions**: follow the question engine's logic: what it is really asking, an answer from their chart or sign, practical advice, timing only from real planetary contacts, one reflective question. Apply the safety rules above without exception.
