# Reading Room architecture

## Files

```
ki-show/
  index.html          built single file: open this, stream this (never edit by hand)
  build.py            inlines src/*.css, src/*.js and ../birth-chart/src modules; --fragment OUT for a body-only copy
  README.md           owner-facing feature list and streaming guide
  src/
    index.html        markup: stage, transport, Host talk row, panel tabs (Queue, Hosts, Show, Script)
    show.css          stage (sized in cqw), panel, clean view, stage window, large hosts, talk row
    voice.js          KIVoice: speech engine
    hosts.js          KIHosts: SVG characters and the animation loop
    cards.js          KICards: 24 connection cards and their SVG faces
    readings.js       KIReadings: four-layer readings, host LINES, chat-line parsing, chartOf, lookAhead
    answers.js        KIAnswers: offline question engine and safety answers
    ai.js             KIAI: optional in-browser AI answers (web-llm in src/vendor, embedded as dormant text by build.py)
    report.js         KIReport: printable A4 report window
    show.js           the show: settings, queue, reading flow, interruptions, host talk, stage window
birth-chart/src/      Natal Chart Studio modules shared by the show (engine and content)
```

Script order in `src/index.html` matters: astronomy, ephem-data, engine, content modules (content, signs, houses, transits, career, aspects, aspects-natal, sunmoon, connect, topics, conflict, mbti, rhythms), cities-data, cities, compat, then voice, hosts, cards, readings, answers, report, show. Each module is an IIFE that sets one global on `window`.

## Module APIs

- `ChartEngine` (birth-chart): `computeChart({ date, time, utcOffset, lat, lon, houseSystem, nodeType })` returns `{ points: [{ key, lon, house }] }`; `signOf(lon).index`; `SIGNS[i] = { name, element, mode, ruler, glyph }`; `findAspects(points)`; `transitsBetween(natal, from, to, { movers })`; `moonNow(date)`.
- Content globals: `ChartSignText` (`ST.sun[i]`, `ST.venus[i]`, … per sign), `ChartConnect` (`SIGNS[i]` energy, attracted, connect, avoid, needs, say, dates, lead; `CHOOSE`, `BOUNDARIES`, `TIMING`, `MBTI`), `ChartTopics` (career, work style, love language, money, wellbeing, `routeQuestion`), `ChartConflict` (`FIGHT`, `CALM`, `TALK` by element, `bridge`, `fixFor`, `STEPS`, `TIMING`), `ChartCareer` (`SIGN_CAREER[i]` roles, env, avoid, start; `OFFER_CHECK`), `ChartRhythms` (Moon phases, weekday `DAYS`), `ChartContent` (`ELEMENTS`, `POINTS`), `ChartTransitText` (`TR[planet|natal][tone]`), `ChartCompat` (pair scores).
- `KIReadings`: `reading(entry)` for `{ type: 'person'|'pair'|'question'|'card', … }` returns `{ kind, title, subtitle, intro, sections: [{ key, label, lines }], visual, facts?, safety? }`; `parseLine(chatLine)`; `parseDate`; `chartOf(person)` (handles a missing birth time: Moon options); `lookAhead(chart, now)` returns `{ year: [{ date, mover, natal, aspect, good, text }], cycles }`; `line(key, vars)` picks a host line from `LINES`; `elementPair(a, b)`; `PAIR_MODES`.
- `KIAnswers`: `answer(question, { c, name, now, r })` returns `{ id, topic, kind, safety?, lines: { open, core, advice, reflect } }`; `classify(q)`; `kindOf(q)`; `isCrisis(q)`.
- `KIAI`: `supported()`, `status()` / `onStatus(fn)` (`off`, `loading`, `ready`, `error`, `unsupported`), `isDownloaded(key)`, `load(key)`, `unload()`, `remove(key)`, `answerFor(entry)` resolves `{ text, model }` or `null` (use the engine), `vet(text, facts, question)`, `MODELS`, `_test.setEngine(fake)`.
- `KIVoice`: `speak(text, { voiceURI, rate, pitch, volume, onStart, onChunk, onWord, onEnd, onVoiceError, shouldYield })` resolves `'done'`, `'cancelled'` or `'yield'` (then `opts.rest` holds the unspoken sentences); `cancel()`, `pause(ms)`, `setPaused`, `setSilent`, `voices()`, `pickDefault(charId)`, `quality(v)`, `gender(v)`, `sanitize(text)`, `setSilentPace(n)`.
- `KIHosts`: `create(container, charId, { style: 'illustrated'|'lifelike' })` returns a host with `setSpeaking`, `setRate`, `word(w)`, `react`; `start()`; `setClock(win)` (animation follows the stage window); `CAST`.
- `KIShow` (for tests): `addEntry(entry, front)`, `readNext()`, `stop()`, `skip()`, `togglePause()`, `busy`, `queue`, `settings`.

## Key flows in show.js

- `performReading(item)`: builds the reading, sets `ctx` (current reading, layer, reader), page-turn and hold lines, intro, each layer line by line through `sayLine`, reactions, prompts and beats between layers, report acknowledgement, reminders. Safety readings skip page-turns, holds, reactions and prompts.
- `sayLine(who, text, label)`: speaks with `shouldYield`; on `'yield'` runs `handleInterrupts()` then continues with the rest of the line, without logging it twice.
- `interrupt({ key, text?, host? })`: when idle, `runTalk` says it now; during a reading it queues it and the current sentence finishes first. `handleInterrupts` lets the other host (or the solo host) say each one, then the reader says a `resume` line naming the layer.
- `openStageWindow()`: opens a blank window, copies the styles, moves the live `#stage` node into it (`adoptNode`), points the host animation clock at it, forwards key presses; `returnStage` moves it back on close. `$()` looks in both documents.
- Settings persist in `localStorage` (`store.get/set`), with migrations for older saved settings.

## Computing a chart in Node (Reader mode or tests)

`scripts/chart.js` in this skill loads the modules with `vm` and prints the placements and the show's own reading:

```
node scripts/chart.js /path/to/repo 1990-09-15            # no birth time: no houses, Moon may be uncertain
node scripts/chart.js /path/to/repo 1990-09-15 08:30 What career suits me?
```

Without a birth time, use noon and treat the Moon as uncertain if `chart.moonOptions` is set; never state a rising sign or houses.
