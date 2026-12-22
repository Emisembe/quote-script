/*
 * Reading generator for the KI show. Builds four-layer readings (Surface and vibe,
 * Deeper pattern, Pairing or relationship insight, Reflection and next prompt) for a
 * person, a pair, a question or a card, using the chart engine and content modules from
 * the Natal Chart Studio. All text is written to be read aloud.
 */
(function (root) {
  'use strict';
  const E = root.ChartEngine, C = root.ChartContent, ST = root.ChartSignText, SM = root.ChartSunMoon;
  const HT = root.ChartHouseText, TR = root.ChartTransitText, CR = root.ChartCareer;
  const AT = root.ChartAspectText, CN = root.ChartConnect, T = root.ChartTopics, CF = root.ChartConflict;
  const CP = root.ChartCompat, MB = root.ChartMBTI, RH = root.ChartRhythms, CITY = root.ChartCities, KC = root.KICards;

  const LAYERS = [
    { key: 'surface', label: 'Surface and vibe' },
    { key: 'deeper', label: 'Deeper pattern' },
    { key: 'insight', label: 'Pairing insight' },
    { key: 'reflect', label: 'Reflection and next prompt' }
  ];

  // ---------- helpers ----------
  // Small seeded random generator so the same entry always gets the same phrasing.
  function rng(seedText) {
    let h = 2166136261;
    for (const ch of String(seedText)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const pick = (r, list) => list[Math.floor(r() * list.length)];
  const sentences = (text, n) => (String(text).match(/[^.!?]+[.!?]+/g) || [text]).slice(0, n).join(' ').trim();
  const lower1 = s => s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  const upper1 = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const fill = (tpl, v) => tpl.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
  // "the 15th of September, 1990": reads naturally aloud.
  const ordinal = n => n + ([, 'st', 'nd', 'rd'][(n % 100 >> 3 ^ 1) && n % 10] || 'th');
  function spokenDate(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const month = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1];
    return `the ${ordinal(d)} of ${month}, ${y}`;
  }
  // First short phrase of a description, for weaving into a bridge ("detail-oriented, analytical, quietly caring").
  const essence = t => lower1(String(t).split(/[.;]/)[0].trim());
  const ACTIVE = { fire: true, air: true, earth: false, water: false };

  function chartOf(p) {
    let off = Number.isFinite(p.utcOffset) ? p.utcOffset : 0;
    if (p.tz && CITY) { const o = CITY.utcOffsetFor(p.tz, p.date, p.time || '12:00'); if (o != null) off = o; }
    const base = { date: p.date, utcOffset: off, lat: Number.isFinite(p.lat) ? p.lat : 0, lon: Number.isFinite(p.lon) ? p.lon : 0, houseSystem: 'placidus', nodeType: 'true' };
    const c = E.computeChart({ ...base, time: p.time || '12:00' });
    c.noHouses = !p.time;
    if (c.noHouses) c.points.forEach(pt => { pt.house = null; });
    // Without a birth time the Moon may change sign during the day.
    if (!p.time) {
      const m0 = E.computeChart({ ...base, time: '00:01' }).points.find(x => x.key === 'moon');
      const m1 = E.computeChart({ ...base, time: '23:59' }).points.find(x => x.key === 'moon');
      const s0 = E.signOf(m0.lon).index, s1 = E.signOf(m1.lon).index;
      if (s0 !== s1) c.moonOptions = [s0, s1];
    }
    return c;
  }
  const at = (c, k) => c.points.find(p => p.key === k);
  const signIdx = (c, k) => E.signOf(at(c, k).lon).index;
  const sign = (c, k) => E.SIGNS[signIdx(c, k)];
  function mix(c) {
    const W = { sun: 3, moon: 3, asc: 3, mercury: 2, venus: 2, mars: 2, jupiter: 1.5, saturn: 1.5 };
    const el = { fire: 0, earth: 0, air: 0, water: 0 }, md = { cardinal: 0, fixed: 0, mutable: 0 }; let tot = 0;
    Object.entries(W).forEach(([k, w]) => { if (c.noHouses && k === 'asc') return; const s = sign(c, k); el[s.element] += w; md[s.mode] += w; tot += w; });
    const topEl = Object.keys(el).sort((a, b) => el[b] - el[a]), topMd = Object.keys(md).sort((a, b) => md[b] - md[a]);
    return { el, md, tot, topEl, topMd, yang: Math.round((el.fire + el.air) / tot * 100) };
  }
  function standoutAspect(c) {
    const keys = ['sun', 'moon', 'mercury', 'venus', 'mars', 'saturn', 'jupiter'].filter(k => !(k === 'moon' && c.moonOptions));
    const asp = E.findAspects(c.points.filter(p => keys.includes(p.key))).filter(a => a.aspect.major);
    return asp.sort((a, b) => a.orb - b.orb)[0] || null;
  }
  const P = k => C.POINTS[k] ? C.POINTS[k].name : k;
  const toneOf = a => a.aspect.major ? a.aspect.tone : 'adjust';
  const COMPLEMENT = { fire: 'air', air: 'fire', earth: 'water', water: 'earth' };
  function elementPair(a, b) {
    if (a === b) return `Both carry ${a} energy, so you understand each other's pace without explanation. The risk is having the same blind spot at the same time.`;
    if (COMPLEMENT[a] === b) return `${upper1(a)} and ${b} feed each other. One brings what the other naturally reaches for, so there is easy chemistry here.`;
    const map = {
      'fire|earth': 'Fire wants to move now, earth wants to be sure first. Together you can build something real, if fire learns patience and earth allows a little risk.',
      'fire|water': 'Fire is direct and water is sensitive. There is real passion here, and real steam when feelings meet bluntness.',
      'air|earth': 'Air lives in ideas and earth lives in results. Air brings the vision, earth makes it happen, as long as neither looks down on the other\'s way.',
      'air|water': 'Air thinks it through and water feels it through. You can learn a lot from each other once you stop translating feelings into logic and back.'
    };
    return map[`${a}|${b}`] || map[`${b}|${a}`];
  }

  // ---------- show script lines ----------
  const LINES = {
    hold: [
      'Chat, hold that thought for a moment. We are reading for {name} right now, so give us a little space and keep your entries coming.',
      'Okay chat, a short pause on new requests. {name}, this one is all yours. Everyone else, you are in the queue.',
      'Chat, we see you, and you are in the line. Right now the spotlight is on {name}, so let us give this reading our full attention.'
    ],
    intro: [
      'Next in the hot seat is {name}. Let us see what is written for you.',
      'Now we turn to {name}. Settle in, this is a full reading from the surface all the way down.',
      '{name}, welcome. We are going to take our time with yours.'
    ],
    pairIntro: [
      'Now a pairing: {a} and {b}. Let us see how these two energies meet.',
      'We have two names together: {a} and {b}. Let us read the connection layer by layer.',
      '{a} and {b}, you are up. This is what happens when your charts sit side by side.'
    ],
    questionIntro: [
      'A question has come in{from}. Let us sit with it properly.',
      'Here is a question from the chat{from}. We will take it layer by layer.'
    ],
    cardIntro: [
      'Time to pull a card{for}. Let us see what comes forward.',
      'Let us draw from the deck{for}. Whatever comes up is a mirror, not a verdict.'
    ],
    handoff: [
      'And with that, {prev}\'s chapter closes. Let us turn the page to the next name in our book: {next}.',
      'That was {prev}\'s story. Thank you for sharing it with us. Now a new chapter begins, and it belongs to {next}.',
      'Let us leave {prev} with that thought, and open the next story: {next}.'
    ],
    report: [
      '{name}, you asked for a written report, so all of this, and more, is being prepared for you. Watch your messages.',
      'And {name}, because you asked for a report, you will receive the full story in writing, with the dates for the year ahead.'
    ],
    react: [
      'Mm, that tracks.', 'I felt that one.', 'That is a big one, take a breath with it.', 'Honestly, that is beautiful.',
      'Chat, tell me if that sounds familiar.', 'That explains a lot, doesn\'t it?', 'Okay, I see you.', 'That part is important, I want to underline it.'
    ],
    beat: [
      'Chat, does that match? Type yes or no.', 'If that one landed, drop a heart in the chat.', 'Take a breath with us for a second.',
      'Chat, have you seen this in someone you know?', 'Let that sink in for a moment.'
    ],
    next: [
      'Want to be next? Drop your first name and your birthdate in the chat, and we will add you to the queue.',
      'If you would like a reading, type your name and birthdate. Pairs are welcome too, just put both names.',
      'Next up, it could be you. Name and birthdate in the chat, or a question you are carrying.'
    ],
    openSolo: 'Welcome to the reading room. I am {host}, and tonight I am reading names, birthdates, pairs and questions from the chat. Everything here is for reflection and entertainment, not a prediction and not medical, legal or financial advice. Take what resonates and leave the rest.',
    open: 'Welcome to the reading room. I am {lady}, and with me is {guy}. Tonight we read names, birthdates, pairs and questions from the chat. Everything here is for reflection and entertainment, not a prediction and not medical, legal or financial advice. Take what resonates and leave the rest.',
    close: 'That is our session. Thank you for every name, every question and every bit of trust you brought tonight. Remember, a reading is a mirror, not a map you have to follow. Be kind to yourselves, and we will see you next time.',
    disclaimer: 'Quick reminder: this is for reflection and fun. Take what resonates and leave the rest.',
    // Interruptions during a reading, and the way back into it.
    holdMid: [
      'Chat, one moment. We see all your names coming in, and every one of you is in the queue. Right now we are with {name}, so give us a little space, and you will be next soon.',
      'Quick word to the chat: we have your entries, you are in line, nobody is forgotten. Let us finish {name}\'s reading first.'
    ],
    nextMid: [
      'While we are here, chat: if you want to be next, drop your first name and your birthdate. We will get to you right after {name}.',
      'Chat, the queue is open. Name and birthdate in the chat, and you are in line after {name}.'
    ],
    resume: [
      'Thank you, chat. Now, back to {name}. We were in the {layer}, so let us pick up right where we left off.',
      'Right, where were we? {name}, and the {layer}. Let me carry on.',
      'Back to {name} now. We had reached the {layer}, and there is more to say.'
    ],
    resumeStart: [
      'Thank you, chat. And now, as promised, {name}.',
      'Okay, back to the reading. {name}, this one is for you.'
    ],
    join: [
      'Here is how to get a reading, chat. There are four ways. One: just you. Type your first name and your birthdate. Two: you and someone else, a partner, a best friend, family or a business partner. Type both names and both birthdates. Three: a question. Type your name, your birthdate and your question. And four: a card. Type your name, your birthdate and the word card. We read them in order, so get in the queue.'
    ],
    pairInvite: [
      'Chat, I can read you on your own, but I can also read you as a pair. You and your partner, your crush, your best friend, your mum, or the person you run a business with. Drop both first names and both birthdates, and tell us if it is love, friends, family, work, or a little conflict you want to sort out.',
      'Who is the person in your life you always wonder about? Put your name and birthdate, their name and birthdate, and we will read the two of you together. Love, friendship, family, work, or even the fights. We do it all.'
    ],
    engage: [
      'Chat, quick question for you: what is your element? Fire, earth, air or water? Type it in the chat. If you do not know, drop your birthdate and we will tell you.',
      'Let us hear from you, chat. What is the one thing people always get wrong about you? Type it below.',
      'Chat, honesty time. Are you the one who texts first, or the one who waits? Tell us in the chat.',
      'Hands up in the chat if you have ever said: that is so my sign. Drop your Sun sign below.'
    ],
    thanks: [
      'Chat, thank you. For every name, every question, every heart and every share. This room only works because you are in it.',
      'Can we take a second to thank everyone in the chat? You make this show what it is. If you are new here, welcome, you are in the right room.'
    ],
    brb: [
      'Chat, we are taking a very short break. Do not go anywhere. Keep your names and birthdates coming, and we will be right back.',
      'Short break, everyone. Stretch, drink some water, and drop your entries in the chat while we are away. Back in a moment.'
    ],
    welcomeBack: [
      'And we are back. Thank you for waiting, chat.',
      'Welcome back, everyone. Thank you for staying with us.'
    ]
  };
  const line = (key, vars, r = Math.random) => fill(Array.isArray(LINES[key]) ? pick(r, LINES[key]) : LINES[key], vars || {});

  // ---------- person ----------
  // The Moon phase someone was born under.
  const BIRTH_PHASE = {
    'New Moon': 'a New Moon, the very start of the lunar cycle. People born under it tend to begin things by instinct, and feel most alive at the start of something new.',
    'Waxing Crescent': 'a Waxing Crescent Moon, when the first light returns. It gives a hopeful, determined streak: you push past early doubts to make things grow.',
    'First Quarter': 'a First Quarter Moon, the phase of action and decisions. You were born to meet challenges head on, and you grow through courage.',
    'Waxing Gibbous': 'a Waxing Gibbous Moon, the phase of refining. You improve, polish and perfect, and you keep learning long after others stop.',
    'Full Moon': 'a Full Moon, when the Sun and Moon face each other. Relationships are a mirror for you, and you grow by learning to hold two sides at once.',
    'Waning Gibbous': 'a Waning Gibbous Moon, the phase of sharing what has been learned. You are a natural teacher and messenger.',
    'Last Quarter': 'a Last Quarter Moon, the phase of turning points. You often see what needs to change before others do, and you are not afraid to let go.',
    'Waning Crescent': 'a Waning Crescent Moon, the quiet before a new cycle. You carry a reflective, intuitive, old-soul quality.'
  };
  const MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthYear = d => `${MONTHS_FULL[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  const transitTone = k => k === 'conjunction' ? 0 : ['trine', 'sextile'].includes(k) ? 1 : 2;
  // The next big life turning points (the same cycles as the chart app's Life cycles), searched
  // only over the next 30 years, which is all a reading needs and far faster than from birth.
  const CYCLES = [
    { key: 'jupiter', body: 'Jupiter', angle: 0, name: 'Jupiter return', note: 'A new twelve-year cycle of growth and opportunity.' },
    { key: 'saturn', body: 'Saturn', angle: 90, name: 'Saturn square', note: 'A test of the structures you have been building.' },
    { key: 'saturn', body: 'Saturn', angle: 180, name: 'Saturn opposition', note: 'Mid-cycle review of commitments and ambitions.' },
    { key: 'saturn', body: 'Saturn', angle: 0, name: 'Saturn return', note: 'Adulthood recalibrated. What is truly yours becomes clear.' },
    { key: 'uranus', body: 'Uranus', angle: 90, name: 'Uranus square', note: 'A push for independence and self-definition.' },
    { key: 'uranus', body: 'Uranus', angle: 180, name: 'Uranus opposition', note: 'The midlife awakening: change what feels false.' },
    { key: 'neptune', body: 'Neptune', angle: 90, name: 'Neptune square', note: 'Old certainties dissolve; ideals are re-examined.' },
    { key: 'pluto', body: 'Pluto', angle: 90, name: 'Pluto square', note: 'A deep reckoning with power and control.' }
  ];
  function nextCycles(c, now) {
    const A = root.Astronomy, step = 15 * 86400e3, start = now.getTime(), end = start + 30 * 365.25 * 86400e3;
    const lon = (body, t) => A.Ecliptic(A.GeoVector(A.Body[body], A.MakeTime(new Date(t)), true)).elon;
    const samples = {};
    const series = body => samples[body] || (samples[body] = (() => { const out = []; for (let t = start; t <= end; t += step) out.push([t, lon(body, t)]); return out; })());
    const out = [];
    CYCLES.forEach(d => {
      const natal = at(c, d.key).lon;
      (d.angle === 0 || d.angle === 180 ? [d.angle] : [d.angle, -d.angle]).forEach(off => {
        const target = E.norm(natal + off), sr = series(d.body);
        for (let i = 1; i < sr.length; i++) {
          const a = E.angDiff(sr[i - 1][1], target), b = E.angDiff(sr[i][1], target);
          if (Math.sign(a) !== Math.sign(b) && Math.abs(a) < 10 && Math.abs(b) < 10) {
            const date = new Date(sr[i - 1][0] + (a / (a - b)) * step);
            out.push({ name: d.name, note: d.note, date, age: Math.floor((date - c.time.date) / (365.25 * 86400e3)) });
            break;
          }
        }
      });
    });
    const seen = new Set();
    return out.sort((x, y) => x.date - y.date).filter(x => !seen.has(x.name) && seen.add(x.name)).slice(0, 3);
  }

  // The coming year (Jupiter and Saturn on personal points) and the next big life turning point.
  function lookAhead(c, now = new Date()) {
    const keys = ['sun', 'moon', 'mercury', 'venus', 'mars'].concat(c.noHouses ? [] : ['asc', 'mc']);
    const natal = c.points.filter(pt => keys.includes(pt.key) && !(pt.key === 'moon' && c.moonOptions));
    const seen = new Set();
    const year = E.transitsBetween(natal, now, new Date(now.getTime() + 365 * 86400e3), { movers: ['jupiter', 'saturn'] })
      .filter(x => { const k = x.mover + x.natal + x.aspect.key; if (seen.has(k)) return false; seen.add(k); return true; })
      .map(x => ({ date: x.date, mover: x.mover, natal: x.natal, aspect: x.aspect.name.toLowerCase(), good: x.mover === 'jupiter' || ['trine', 'sextile'].includes(x.aspect.key),
        text: (TR[`${x.mover}|${x.natal}`] || [])[transitTone(x.aspect.key)] || '' }));
    let cycles = [];
    try { cycles = nextCycles(c, now); } catch (e) { /* outside the ephemeris range */ }
    return { year, cycles };
  }

  function personReading(p, depth) {
    const r = rng(p.name + p.date);
    const c = chartOf(p);
    const sun = sign(c, 'sun'), sunI = signIdx(c, 'sun'), moonI = signIdx(c, 'moon'), venI = signIdx(c, 'venus'), marI = signIdx(c, 'mars');
    const m = mix(c), dom = m.topEl[0], domMd = m.topMd[0];
    const name = p.name || 'our guest';
    const STORY = {
      intro: [`Let me tell you a story about ${name}. It begins on ${spokenDate(p.date)}, under ${an(sun.name)} Sun.`,
        `${name}, your story starts on ${spokenDate(p.date)}. The Sun was in ${sun.name} that day, and that is where we begin.`,
        `Picture the sky on ${spokenDate(p.date)}. That is the morning ${name}'s story begins, with the Sun in ${sun.name}.`],
      toDeeper: [`So that is the ${name} the world meets first: ${essence(CN.SIGNS[sunI].energy)}. But a story is never only its first page. Underneath, ${an(dom)} current runs through everything ${name} does, so let us follow it.`,
        `That is the first impression. Now turn the page with me, because the real story of ${name} is what drives you when nobody is watching, and in your chart that is ${dom} energy.`,
        `People see the ${sun.name} light first. But the deeper chapter of ${name}'s story is written in ${dom}, so let us go there.`],
      toInsight: [`And that ${dom} current is exactly what shapes how ${name} loves. The plot thickens when someone special walks in, and your Venus in ${E.SIGNS[venI].name} tells us how.`,
        `Now, every good story needs a second character. So let us talk about the people ${name} lets close, and what happens when love enters the story.`,
        `Which brings us to the heart of the story, ${name}: the way you connect, attract and pair up with someone.`],
      toReflect: [`Every story has a lesson, ${name}, and here is the one your chart keeps pointing to.`,
        `We have walked through the first impression, the hidden current and the heart. So before we close this chapter, ${name}, here is what I want you to take with you.`,
        `And like any good story, this one ends with a question, ${name}, one only you can answer.`]
    };
    const moonText = c.moonOptions ? `the Moon in ${E.SIGNS[c.moonOptions[0]].name} or ${E.SIGNS[c.moonOptions[1]].name}, depending on the hour of birth` : `the Moon in ${E.SIGNS[moonI].name}`;

    const surface = [
      `With the Sun in ${sun.name}, ${an(sun.element)} sign, and ${moonText}, ${name} walks into every room with a clear first impression.`,
      `${pick(r, ['The first thing people feel from you is this:', 'Here is the energy you walk into a room with:', 'On the surface, the vibe is this:'])} ${lower1(CN.SIGNS[sunI].energy)}`,
      sentences(ST.sun[sunI], 2),
      c.moonOptions ? `With the Moon on a sign change that day, ${pick(r, ['your inner world may feel like two moods sharing one house', 'you may notice two emotional styles in yourself depending on the day'])}.` : `Put together, your Sun and Moon say this: ${lower1(SM[sunI][moonI])}`
    ];
    if (!c.noHouses) surface.push(`And because we have your birth time, your rising sign is ${sign(c, 'asc').name}. ${sentences(ST.asc[signIdx(c, 'asc')], 1)}`);

    const asp = standoutAspect(c);
    const lacking = Object.keys(m.el).filter(k => m.el[k] / m.tot < 0.1);
    const deeper = [
      pick(r, STORY.toDeeper),
      `Your chart leans ${dom} and ${domMd}. ${C.ELEMENTS[dom].text} ${C.MODES[domMd].text}`,
      lacking.length ? `There is very little ${lacking.join(' or ')} in your chart, so ${lacking.map(k => lower1(C.ELEMENTS[k].text.split('.')[0])).join(', and ')} may be something you borrow from other people or learn on purpose.` : '',
      `Your Venus is in ${E.SIGNS[venI].name}. ${sentences(ST.venus[venI], 2)}`,
      `Your Mars is in ${E.SIGNS[marI].name}. ${sentences(ST.mars[marI], 2)}`,
      asp ? `One contact stands out in your chart: ${P(asp.a)} ${asp.aspect.name.toLowerCase()} ${P(asp.b)}. ${sentences(AT.natalAspect(asp.a, asp.b, asp.aspect.key, toneOf(asp), [P(asp.a), P(asp.b)]), 3)}` : ''
    ].filter(Boolean);

    const vs = CN.SIGNS[venI], ms = CN.SIGNS[c.moonOptions ? c.moonOptions[0] : moonI];
    const ll = T.LOVE_LANGUAGE[E.SIGNS[venI].element], lm = T.LOVE_LANGUAGE[E.SIGNS[moonI].element];
    const goodWith = [E.SIGNS[venI].element, COMPLEMENT[E.SIGNS[venI].element]];
    const insight = [
      pick(r, STORY.toInsight),
      `${name}, you are drawn to ${lower1(vs.attracted).replace(/\.$/, '')}.`,
      `The way into your heart: ${lower1(vs.connect)}`,
      `To feel safe, you need ${lower1(ms.needs).replace(/\.$/, '')}.`,
      `You show love through ${ll.gives}, and you feel loved through ${lm.needs}.`,
      `What does not work with you: ${lower1(vs.avoid)}`,
      `Natural chemistry often comes with people who have strong ${goodWith[0]} or ${goodWith[1]} in their charts. ${CN.LEAD_TEXT[vs.lead]}`,
      p.mbti && CN.MBTI[p.mbti] ? `And as an ${p.mbti.split('').join(' ')}, the ${CN.MBTI[p.mbti].name}, in love you are like this: ${lower1(CN.MBTI[p.mbti].love)}` : ''
    ].filter(Boolean);
    // Their question, answered from their own chart by the question engine (or the simple topic answer).
    const qa = p.question && root.KIAnswers ? root.KIAnswers.answer(p.question, { c, r }) : null;
    if (qa) insight.push(`${name}, you asked: ${p.question.replace(/[?.!]*$/, '')}?`, ...qa.lines.open.map(upper1), ...answerBody(qa, p.ai));
    else if (p.question) insight.push(...questionAnswer(p.question, c, r, name));

    const REFLECT = {
      fire: ['Where are you rushing something that would grow better with patience?', 'What would you start tomorrow if you knew nobody would judge you?'],
      earth: ['Where are you holding on for safety when you are actually ready to grow?', 'What would you try if failing a little were allowed?'],
      air: ['Which feeling have you been thinking about instead of feeling?', 'Who deserves a real conversation from you this week?'],
      water: ['Whose feelings have you been carrying that are not yours to carry?', 'What would you ask for if you trusted that you deserve it?']
    };
    const reflect = [
      pick(r, STORY.toReflect),
      pick(r, REFLECT[sun.element]),
      `${pick(r, ['Something you may need to hear today:', 'And a sentence that is just for you:'])} ${ms.say[0].replace(/^"|"$/g, '')}`,
      `Chat, if you also have your Sun in ${sun.name}, or a lot of ${dom} in your chart, type ${dom} in the chat. ${line('next', {}, r)}`
    ];
    if (qa && qa.lines.reflect[0]) reflect.splice(1, 0, `And for your question, one more thing to carry with you: ${qa.lines.reflect[0]}`);
    // ---------- Deep: more of the chart, woven into the same four chapters ----------
    const deep = depth === 'deep';
    const phase = RH.phaseOf(E.norm(at(c, 'moon').lon - at(c, 'sun').lon));
    const merI = signIdx(c, 'mercury'), satI = signIdx(c, 'saturn'), chiI = signIdx(c, 'chiron'), nnI = signIdx(c, 'nnode');
    const careerI = c.noHouses ? sunI : signIdx(c, 'mc');
    const career = CR.SIGN_CAREER[careerI];
    const ahead = deep ? lookAhead(c) : null;
    if (deep) {
      surface.splice(4, 0, `And the sky held one more detail that day, ${name}: you were born under ${BIRTH_PHASE[phase.name]}`);
      if (!c.noHouses) surface.push(`Your Sun sits in the ${ordinal(at(c, 'sun').house)} house, so this is where your light is meant to shine. ${sentences(HT.sun[at(c, 'sun').house - 1], 2)}`);
      deeper.splice(deeper.length - (asp ? 1 : 0), 0,
        `Your mind runs on Mercury in ${E.SIGNS[merI].name}. ${sentences(ST.mercury[merI], 2)}`,
        `Saturn in ${E.SIGNS[satI].name} is your life teacher, the one who makes you earn things the slow way. ${sentences(ST.saturn[satI], 2)}`,
        `And Chiron in ${E.SIGNS[chiI].name} shows the wound that slowly becomes your wisdom. ${sentences(ST.chiron[chiI], 2)}`);
      if (!c.noHouses && !c.moonOptions) deeper.push(`Your Moon lives in the ${ordinal(at(c, 'moon').house)} house, which is where you look for comfort. ${sentences(HT.moon[at(c, 'moon').house - 1], 1)}`);
      insight.push(`Love is only one part of the story, ${name}. In work, your ${c.noHouses ? 'Sun' : 'Midheaven'} in ${E.SIGNS[careerI].name} points to roles like ${career.roles.slice(0, 4).join(', ')}. ${career.env}`,
        `A first step on that path: ${lower1(career.start)}`,
        `And with money: ${lower1(T.MONEY_BY_SIGN[venI])}`);
      const extra = [pick(r, [`Before we close this chapter, ${name}, two more pages of your story: where you are growing, and what is coming next.`, `We are nearly at the end of this chapter, ${name}. But first, where your story is heading.`]),
        `Your growth path, the North Node in ${E.SIGNS[nnI].name}, points here: ${lower1(sentences(ST.nnode[nnI], 2))}`];
      if (ahead.year.length) {
        extra.push(`Now let us look forward, because every story continues. Here is what the coming year holds for you, ${name}.`);
        ahead.year.slice(0, 3).forEach(x => extra.push(`In ${monthYear(x.date)}, ${P(x.mover)} makes ${an(x.aspect)} to your ${P(x.natal)}. ${x.text}`));
      } else extra.push(`Looking at the coming year, the slow planets leave your personal points alone, ${name}. That is a steadier chapter, good for building quietly.`);
      if (ahead.cycles[0]) extra.push(`And a bigger turning point waits further down the road: around ${ahead.cycles[0].date.getUTCFullYear()}, at about age ${ahead.cycles[0].age}, comes your ${ahead.cycles[0].name}. ${ahead.cycles[0].note}`);
      reflect.unshift(...extra);
    }
    const facts = { phase: phase.name, sun: sun.name, moon: c.moonOptions ? `${E.SIGNS[c.moonOptions[0]].name} or ${E.SIGNS[c.moonOptions[1]].name}` : E.SIGNS[moonI].name,
      rising: c.noHouses ? null : sign(c, 'asc').name, venus: E.SIGNS[venI].name, mars: E.SIGNS[marI].name, mercury: E.SIGNS[merI].name, saturn: E.SIGNS[satI].name, node: E.SIGNS[nnI].name,
      element: m, dominant: dom, mode: domMd, career: { sign: E.SIGNS[careerI].name, ...career }, love: { attracted: vs.attracted, connect: vs.connect, needs: ms.needs, avoid: vs.avoid, dates: CN.SIGNS[sunI].dates, gives: ll.gives, feels: lm.needs }, ahead };
    return { kind: 'person', depth: deep ? 'deep' : 'standard', facts, birth: { date: p.date, time: p.time || '', place: p.place || '' }, title: name, subtitle: `Sun ${sun.name} · Moon ${c.moonOptions ? E.SIGNS[c.moonOptions[0]].name + ' or ' + E.SIGNS[c.moonOptions[1]].name : E.SIGNS[moonI].name}${c.noHouses ? '' : ' · Rising ' + sign(c, 'asc').name}`,
      intro: pick(r, STORY.intro), sections: build([surface, deeper, insight, reflect], deep ? ['Surface and vibe', 'Deeper pattern', 'Love, work and money', 'Growth, timing and reflection'] : null), visual: { type: 'person', sun: sun.name, element: dom } };
  }

  // The body of a question answer: the offline AI's words when it wrote one (checked in ai.js),
  // otherwise the question engine's; timing from real planetary contacts is always kept.
  function splitAI(text) {
    const s = String(text).match(/[^.!?]+[.!?]+/g) || [text], half = Math.ceil(s.length / 2);
    return [[s.slice(0, half).join(' ').trim()], [s.slice(half).join(' ').trim()].filter(Boolean)];
  }
  function answerBody(qa, ai) {
    if (ai && ai.text) return [ai.text, ...(qa.lines.timing || [])];
    return [...qa.lines.core, ...(qa.lines.timing || []), ...qa.lines.advice];
  }
  // Topic answer for a question attached to a person's reading.
  function questionAnswer(q, c, r, name) {
    const topic = T.routeQuestion(q);
    const sunI = signIdx(c, 'sun'), venI = signIdx(c, 'venus'), merI = signIdx(c, 'mercury'), el = E.SIGNS[sunI].element;
    const intro = `${name}, you asked: ${q.replace(/[?.!]*$/, '')}?`;
    if (!topic) return [intro, 'That question is a personal one, so here is how your chart would approach it: ' + lower1(T.WORK_STYLE[el])];
    const k = topic.key;
    const ans = {
      career: `For work, your Sun points toward fields like ${T.CAREER_BY_SIGN[sunI].slice(0, 4).join(', ')}. ${T.WORK_STYLE[el]} ${T.WORK_STYLE[E.SIGNS[sunI].mode]}`,
      love: `For love, your Venus in ${E.SIGNS[venI].name} says: ${lower1(sentences(ST.venus[venI], 2))}`,
      money: `With money: ${lower1(T.MONEY_BY_SIGN[venI])}`,
      home: `For home and family: ${lower1(sentences(ST.moon[signIdx(c, 'moon')], 2))}`,
      health: `For your energy: ${lower1(T.WELLBEING[sunI])} This is reflection, not medical advice.`,
      purpose: `For purpose, your North Node in ${sign(c, 'nnode').name} points the way: ${lower1(sentences(ST.nnode[signIdx(c, 'nnode')], 2))}`,
      friends: `For friendship, you offer ${T.LOVE_LANGUAGE[E.SIGNS[venI].element].gives}, and you need friends who bring ${T.LOVE_LANGUAGE[E.SIGNS[venI].element].needs}.`,
      mind: `For learning and communication, your Mercury in ${E.SIGNS[merI].name} says: ${lower1(sentences(ST.mercury[merI], 2))}`,
      team: `In a team, ${lower1(T.WORK_STYLE[el])} Pick people who bring what your chart has least of.`,
      strengths: `Your natural strength is ${lower1(C.ELEMENTS[el].text)}`
    }[k];
    return [intro, ans];
  }

  // ---------- pair ----------
  function pairReading(A, B, mode = 'love') {
    if (BOND[mode]) return bondReading(A, B, mode);
    const r = rng(A.name + A.date + B.name + B.date + mode);
    const ca = chartOf(A), cb = chartOf(B);
    const res = CP.compare(ca, cb, mode);
    const nA = A.name || 'Person one', nB = B.name || 'Person two';
    const sa = sign(ca, 'sun'), sb = sign(cb, 'sun');
    const areas = res.areas.slice().sort((x, y) => y.score - x.score);
    const best = areas[0], second = areas[1], low = areas[areas.length - 1];
    const lb = CP.label(res.overall).text.toLowerCase();
    const work = mode === 'work';

    const PSTORY = {
      intro: [`This is the story of ${nA} and ${nB}: ${an(sa.name)} and ${an(sb.name)}. Two different stars under one sky. Let us see how their paths meet.`,
        `Every connection is a story with two authors. Tonight they are ${nA} and ${nB}, so let us read it from the first meeting to the last page.`],
      toDeeper: [`That is how ${nA} and ${nB} look from the outside, ${res.overall} out of 100 and ${lb}. But what really holds them together when nobody is watching? Let us look underneath.`,
        `So the first chapter feels ${lb}. Now turn the page with me, because the real story is in where these two shine and where they rub.`],
      toInsight: work ? [`Knowing where they are strong and where they clash, the real question becomes: how do ${nA} and ${nB} actually work side by side?`,
        `Strengths and friction are only the setting. The plot is how ${nA} and ${nB} handle the work, the pressure and the decisions together.`]
        : [`Knowing where they shine and where they rub, the real question becomes: how do ${nA} and ${nB} reach each other's hearts?`,
        `And this is where the story gets tender, because now we talk about what each of them needs from the other.`],
      toReflect: [`Every good story leaves its characters with a choice. Here is the one for ${nA} and ${nB}.`,
        `So how does this chapter end? That part is still being written, by ${nA} and ${nB} themselves. Here is where I would start.`]
    };
    const surface = [
      `In the elements, that is ${sa.element} meeting ${sb.element}. ${elementPair(sa.element, sb.element)}`,
      `${work ? 'As a working partnership' : 'As a connection'}, the overall score comes out at ${res.overall} out of 100, which reads as ${lb}.`,
      `${pick(r, ['On first meeting', 'At first glance'])}, your charts are ${res.similarity.score} percent alike. ${res.similarity.score >= 55 ? 'You recognise yourselves in each other quickly.' : 'You are different enough to be interesting to each other.'}`
    ];
    const tone = k => ['trine', 'sextile'].includes(k) ? 'flow' : ['square', 'opposition'].includes(k) ? 'tension' : 'blend';
    const sup = res.aspects.filter(x => x.weight > 0).sort((x, y) => y.weight - x.weight)[0];
    const str = res.aspects.filter(x => x.weight < 0).sort((x, y) => x.weight - y.weight)[0];
    const deeper = [
      pick(r, PSTORY.toDeeper),
      `Your strongest area is ${best.name.toLowerCase()}, at ${best.score}. ${best.about}`,
      `Next comes ${second.name.toLowerCase()}, at ${second.score}.`,
      sup ? `The contact that holds you together: ${nA}'s ${P(sup.a)} meets ${nB}'s ${P(sup.b)}. ${sentences(AT.readAspect(sup.a, sup.b, sup.aspect.key, tone(sup.aspect.key), [nA + "'s " + P(sup.a), nB + "'s " + P(sup.b)]), 2)}` : '',
      `The area that needs the most care is ${low.name.toLowerCase()}, at ${low.score}. ${low.score < 50 ? 'That does not mean you are incompatible. It means this part needs conscious attention.' : 'Even so, it is in a healthy range.'}`,
      str ? `Where you can rub each other the wrong way: ${nA}'s ${P(str.a)} and ${nB}'s ${P(str.b)}. ${sentences(AT.readAspect(str.a, str.b, str.aspect.key, tone(str.aspect.key), [nA + "'s " + P(str.a), nB + "'s " + P(str.b)]), 2)}` : ''
    ].filter(Boolean);

    const ya = mix(ca).yang, yb = mix(cb).yang, diff = Math.abs(ya - yb);
    const fa = sign(ca, 'mars').element, fb = sign(cb, 'mars').element;
    const heart = (c, nTo, nFrom) => { const v = CN.SIGNS[signIdx(c, 'venus')], mo = CN.SIGNS[c.moonOptions ? c.moonOptions[0] : signIdx(c, 'moon')]; return `${nFrom} reaches ${nTo}'s heart like this: ${lower1(v.connect)} And ${nTo} needs ${lower1(mo.needs).replace(/\.$/, '')}.`; };
    const insight = work ? [
      pick(r, PSTORY.toInsight),
      `${nA} ${ACTIVE[sa.element] ? 'tends to push and start things' : 'tends to steady and finish things'}, while ${nB} ${ACTIVE[sb.element] ? 'tends to push and start things' : 'tends to steady and finish things'}.`,
      `Under pressure, ${nA}: ${lower1(CF.FIGHT[fa])} ${nB}: ${lower1(CF.FIGHT[fb])}`,
      `When you disagree, the fix is this: ${str ? CF.fixFor(str.a, str.b) : 'agree roles and decision rights early, in writing.'}`,
      A.mbti && B.mbti && MB.workPair(A.mbti, B.mbti) ? `Your personality types add this: ${MB.workPair(A.mbti, B.mbti).summary}` : ''
    ].filter(Boolean) : [
      pick(r, PSTORY.toInsight),
      heart(cb, nB, nA),
      heart(ca, nA, nB),
      `In energy, ${diff >= 20 ? 'there is strong contrast between you: one tends to lead and the other to flow, which creates real magnetism.' : diff >= 10 ? 'you have a moderate contrast, some natural pull with room to take turns.' : 'you are quite similar, which feels easy and friendly. Create spark by consciously taking turns to lead.'}`,
      `When you argue, ${nA} ${lower1(CF.FIGHT[fa]).replace(/\.$/, '')}, and ${nB} ${lower1(CF.FIGHT[fb]).replace(/\.$/, '')}. ${str ? CF.fixFor(str.a, str.b) : ''}`,
      A.mbti && B.mbti && CN.mbtiMatch(A.mbti, B.mbti) ? `And by personality type, ${A.mbti} with ${B.mbti}: ${CN.mbtiMatch(A.mbti, B.mbti).text}` : ''
    ].filter(Boolean);

    const imp = CP.IMPROVE[low.key] || [];
    const reflect = [
      pick(r, PSTORY.toReflect),
      `${imp[0] || ''} ${imp[1] || ''}`,
      `A question for both of you: ${pick(r, work ? ['What does each of you want this partnership to give you in one year?', 'Who decides what, and have you said it out loud?'] : ['What do you each need more of, that you have not asked for yet?', 'When do you feel most like a team?'])}`,
      `Chat, how would you rate this pairing from one to ten? ${line('next', {}, r)}`
    ];
    return { kind: 'pair', title: `${nA} and ${nB}`, subtitle: `${work ? 'Working partnership' : 'Connection'} · ${res.overall} out of 100 · ${CP.label(res.overall).text}`,
      intro: pick(r, PSTORY.intro), sections: build([surface, deeper, insight, reflect], ['Surface and vibe', 'Deeper dynamic', work ? 'Working insight' : 'Pairing insight', 'Reflection and next prompt']),
      visual: { type: 'pair', score: res.overall, label: CP.label(res.overall).text, areas: res.areas.map(a => ({ name: a.name, score: a.score })) } };
  }

  // ---------- friendship, family and conflict ----------
  // Each bond type reads the love-mode areas that matter for it, under its own names.
  const BOND = {
    friendship: { title: 'Friendship', areas: { communication: 'Conversation and fun', growth: 'Growing together', values: 'Shared values', harmony: 'Handling disagreements', emotional: 'Emotional ease' } },
    family: { title: 'Family bond', areas: { emotional: 'Emotional closeness', values: 'Shared values', harmony: 'Handling disagreements', communication: 'Understanding each other', commitment: 'Loyalty and duty' } },
    conflict: { title: 'Conflict and resolution', areas: { harmony: 'Handling conflict', communication: 'Talking it through', emotional: 'Emotional safety' } }
  };
  const BOND_TIPS = {
    friendship: {
      communication: ['Have one real conversation a week, not just quick messages.', 'Plan something new together once a month, so the friendship keeps growing.'],
      growth: ['Cheer each other on out loud when one of you takes a risk.', 'Learn something together: a class, a book, a trip.'],
      values: ['Talk openly about what matters most to each of you, and respect the differences.', 'Do not make the other choose between you and their other friends.'],
      harmony: ['When something bothers you, say it within a day, kindly and in private.', 'Agree that a disagreement is never the end of the friendship.'],
      emotional: ['Ask "How are you really?" and wait for the real answer.', 'Show up in hard times, not only in good ones.']
    },
    family: {
      emotional: ['Create one small ritual together: a weekly call, a shared meal, a walk.', 'Say the warm things out loud. Family often assumes them and never says them.'],
      values: ['Accept that you can love each other and still live differently.', 'Focus on the values you share, and let the rest be personal.'],
      harmony: ['Leave old arguments in the past. Discuss today, not every year at once.', 'Take a break when voices rise, and come back to it when calm.'],
      communication: ['Ask before giving advice: "Do you want my opinion, or just my ear?"', 'Repeat back what you heard before you answer.'],
      commitment: ['Agree who carries which responsibility, so nobody silently carries too much.', 'Thank each other for the duties you each take on.']
    }
  };
  function bondReading(A, B, mode) {
    const r = rng(A.name + A.date + B.name + B.date + mode);
    const ca = chartOf(A), cb = chartOf(B), cfg = BOND[mode];
    const res = CP.compare(ca, cb, 'love');
    const nA = A.name || 'Person one', nB = B.name || 'Person two';
    const sa = sign(ca, 'sun'), sb = sign(cb, 'sun');
    const areas = res.areas.filter(a => cfg.areas[a.key]).map(a => ({ ...a, name: cfg.areas[a.key] })).sort((x, y) => y.score - x.score);
    const score = Math.round(areas.reduce((t, a) => t + a.score, 0) / areas.length);
    const lb = CP.label(score).text.toLowerCase();
    const best = areas[0], low = areas[areas.length - 1];
    const tone = k => ['trine', 'sextile'].includes(k) ? 'flow' : ['square', 'opposition'].includes(k) ? 'tension' : 'blend';
    const sup = res.aspects.filter(x => x.weight > 0).sort((x, y) => y.weight - x.weight)[0];
    const strains = res.aspects.filter(x => x.weight < 0).sort((x, y) => x.weight - y.weight);
    const el = (c, k) => sign(c, k).element;
    const moonEl = c => c.moonOptions ? E.SIGNS[c.moonOptions[0]].element : el(c, 'moon');
    const heartOf = c => CN.SIGNS[c.moonOptions ? c.moonOptions[0] : signIdx(c, 'moon')];
    const ll = (c, k) => T.LOVE_LANGUAGE[k === 'moon' ? moonEl(c) : el(c, k)];
    const fight = (n, c) => `${n} ${lower1(CF.FIGHT[el(c, 'mars')]).replace(/\.$/, '')}`;
    const readStrain = x => `${nA}'s ${P(x.a)} and ${nB}'s ${P(x.b)}. ${sentences(AT.readAspect(x.a, x.b, x.aspect.key, tone(x.aspect.key), [nA + "'s " + P(x.a), nB + "'s " + P(x.b)]), 2)}`;
    let intro, surface, deeper, insight, reflect, labels;

    if (mode === 'friendship') {
      const idea = c => pick(r, CN.SIGNS[signIdx(c, 'sun')].dates);
      intro = pick(r, [`This is the story of a friendship: ${nA} and ${nB}, ${an(sa.name)} and ${an(sb.name)}. Let us see what keeps these two coming back to each other.`,
        `Some of the best stories are about friends. Tonight it is ${nA} and ${nB}, so let us read what this friendship is made of.`]);
      surface = [`In the elements, that is ${sa.element} meeting ${sb.element}. ${elementPair(sa.element, sb.element)}`,
        `As friends, you come out at ${score} out of 100, which reads as ${lb}.`,
        `Your charts are ${res.similarity.score} percent alike. ${res.similarity.score >= 55 ? 'You probably finish each other\'s sentences.' : 'You bring each other into worlds you would not find alone.'}`];
      deeper = [pick(r, [`So that is the friendship on the surface. But what really makes ${nA} and ${nB} click? Let us look underneath.`, `Every friendship has a secret ingredient. Let us find the one between ${nA} and ${nB}.`]),
        `Your strongest area as friends is ${best.name.toLowerCase()}, at ${best.score}.`,
        sup ? `The contact that bonds you: ${nA}'s ${P(sup.a)} meets ${nB}'s ${P(sup.b)}. ${sentences(AT.readAspect(sup.a, sup.b, sup.aspect.key, tone(sup.aspect.key), [nA + "'s " + P(sup.a), nB + "'s " + P(sup.b)]), 2)}` : '',
        `The part that needs the most care is ${low.name.toLowerCase()}, at ${low.score}.`,
        `Things you would love doing together: ${lower1(idea(ca)).replace(/\.$/, '')}, or ${lower1(idea(cb)).replace(/\.$/, '')}.`];
      insight = [pick(r, [`Which brings us to the heart of it: what kind of friend is each of them?`, `Now, the real question in any friendship: who are you to each other when it counts?`]),
        `${nA} shows friendship through ${ll(ca, 'venus').gives}, and needs ${ll(ca, 'moon').needs} from a friend.`,
        `${nB} shows friendship through ${ll(cb, 'venus').gives}, and needs ${ll(cb, 'moon').needs}.`,
        `When you disagree, ${fight(nA, ca)}, and ${fight(nB, cb)}. ${strains[0] ? CF.fixFor(strains[0].a, strains[0].b) : 'Say it early and kindly, and it stays small.'}`,
        A.mbti && B.mbti && CN.mbtiMatch(A.mbti, B.mbti) ? `By personality type, ${A.mbti} with ${B.mbti}: ${CN.mbtiMatch(A.mbti, B.mbti).text}` : ''];
      const tips = BOND_TIPS.friendship[low.key] || [];
      reflect = [pick(r, [`Every good friendship story has a next chapter. Here is how ${nA} and ${nB} could write theirs.`, `So how do these two keep this friendship strong? Here is where I would start.`]),
        tips.join(' '), `A question for both of you: ${pick(r, ['When did you last tell each other what this friendship means to you?', 'What adventure have you been meaning to have together?'])}`,
        `Chat, tag the friend you would want a reading with. ${line('next', {}, r)}`];
      labels = ['Surface and vibe', 'What makes it click', 'Friendship insight', 'Reflection and next prompt'];
    } else if (mode === 'family') {
      const moonPair = moonEl(ca) === moonEl(cb) ? 'Your Moons share an element, so the emotional climate between you feels familiar, even when you disagree.'
        : COMPLEMENT[moonEl(ca)] === moonEl(cb) ? 'Your Moons complement each other, so home feels warmer when you are both in it.'
        : `Your Moons speak different emotional languages, ${moonEl(ca)} and ${moonEl(cb)}, so you may need to translate feelings for each other.`;
      intro = pick(r, [`Family is the first story we are written into. Tonight we read the bond between ${nA} and ${nB}.`,
        `Some stories we choose, and some we are born into. This is the family story of ${nA} and ${nB}.`]);
      surface = [`In the elements, that is ${sa.element} meeting ${sb.element}. ${elementPair(sa.element, sb.element)}`,
        `As family, your bond comes out at ${score} out of 100, which reads as ${lb}.`, moonPair];
      deeper = [pick(r, [`That is how the bond looks from the outside. But family is never just the surface, so let us look at what each of them carries underneath.`, `Every family has its unspoken patterns. Let us gently look at the ones between ${nA} and ${nB}.`]),
        `Your strongest area is ${best.name.toLowerCase()}, at ${best.score}.`,
        sup ? `What holds you together: ${nA}'s ${P(sup.a)} meets ${nB}'s ${P(sup.b)}. ${sentences(AT.readAspect(sup.a, sup.b, sup.aspect.key, tone(sup.aspect.key), [nA + "'s " + P(sup.a), nB + "'s " + P(sup.b)]), 2)}` : '',
        `The area that needs the most care is ${low.name.toLowerCase()}, at ${low.score}. In families this is usually old and familiar, which also means it can change slowly with patience.`];
      insight = [pick(r, [`Which brings us to what matters most at home: what each of them needs to feel safe and loved.`, `So here is the heart of this family story: how ${nA} and ${nB} can take care of each other.`]),
        `To feel at home, ${nA} needs ${lower1(heartOf(ca).needs).replace(/\.$/, '')}, and shows care through ${ll(ca, 'venus').gives}.`,
        `To feel at home, ${nB} needs ${lower1(heartOf(cb).needs).replace(/\.$/, '')}, and shows care through ${ll(cb, 'venus').gives}.`,
        `Under stress, ${fight(nA, ca)}, and ${fight(nB, cb)}. What calms ${nA} is ${CF.CALM[moonEl(ca)]}. What calms ${nB} is ${CF.CALM[moonEl(cb)]}.`];
      const tips = BOND_TIPS.family[low.key] || [];
      reflect = [pick(r, [`Family stories are long, and there is always another chapter. Here is how ${nA} and ${nB} could begin the next one.`, `So what can this family do with all of this? Here is where I would start.`]),
        tips.join(' '), `A question for both of you: ${pick(r, ['What is one family tradition you could start, or bring back?', 'What have you never thanked each other for?'])}`,
        `Chat, is there someone in your family you would love a reading with? ${line('next', {}, r)}`];
      labels = ['Surface and vibe', 'The family pattern', 'What each needs', 'Reflection and next prompt'];
    } else {
      // Fighting style comes from Mars, so the bridge uses the Mars elements, like the layer before it.
      const ma = el(ca, 'mars'), mb = el(cb, 'mars');
      const bridge = ma === mb ? `You argue in the same style, both ${ma}. You understand each other's anger, but you can also escalate together, so one of you has to be the first to slow down.` : CF.bridge(ma, mb);
      const modeLine = sa.mode === sb.mode ? `You are both ${sa.mode}, so you tend to dig in the same way. Agree in advance who calls the pause.` : (CF.modeBridge(sa.mode, sb.mode) || '');
      intro = pick(r, [`Every close bond has a fault line. Tonight we look at the one between ${nA} and ${nB}, not to blame anyone, but to understand it and find the way back to each other.`,
        `This is a story about friction, and about repair. ${nA} and ${nB}, let us look at what happens when you clash, and how you can come back together.`]);
      surface = [`In the elements, that is ${sa.element} meeting ${sb.element}. ${elementPair(sa.element, sb.element)}`,
        (h => `On handling conflict, you come out at ${h} out of 100, which reads as ${CP.label(h).text.toLowerCase()}.`)(areas.find(a => a.key === 'harmony').score),
        strains.length ? `There ${strains.length === 1 ? 'is one contact' : `are ${strains.length} contacts`} between your charts that can spark friction.` : 'Few contacts between your charts create friction on their own, so most of the tension comes from how differently you each handle stress.'];
      deeper = [pick(r, [`So that is the shape of the friction. Now let us see what actually happens inside each of them when a disagreement starts.`, `Every argument has two inner stories. Here are the ones of ${nA} and ${nB}.`]),
        `${upper1(fight(nA, ca))}.`, `${upper1(fight(nB, cb))}.`,
        strains[0] ? `The main friction point: ${readStrain(strains[0])}` : '',
        strains[1] ? `And a second one: ${nA}'s ${P(strains[1].a)} and ${nB}'s ${P(strains[1].b)}. ${CF.fixFor(strains[1].a, strains[1].b)}` : ''];
      insight = [pick(r, [`Knowing how each of them fights, here is the bridge between ${nA} and ${nB}.`, `So how do two people who fight so differently find the way back? Here is the bridge.`]),
        bridge, modeLine,
        `To calm ${nA}: ${CF.CALM[moonEl(ca)]}. To calm ${nB}: ${CF.CALM[moonEl(cb)]}.`,
        `How to talk to ${nA}: ${lower1(CF.TALK[el(ca, 'mercury')])} How to talk to ${nB}: ${lower1(CF.TALK[el(cb, 'mercury')])}`,
        strains[0] ? `And the specific fix for your main friction point: ${CF.fixFor(strains[0].a, strains[0].b)}` : ''];
      reflect = [pick(r, [`Understanding is only half of the story. The other half is what ${nA} and ${nB} do next, so here are the steps.`, `So how does this story end? With repair. Here is how to do it, step by step.`]),
        ...CF.STEPS.love.slice(0, 4).map((t, i) => `Step ${i + 1}: ${t}`),
        CF.TIMING[1] || '',
        'One more thing: if a conflict ever involves fear, threats or harm, that is not a matter for a reading. Please reach out to someone you trust or to local support services.',
        `Chat, what is one thing that always helps you make up after a fight? ${line('next', {}, r)}`];
      labels = ['The shape of the friction', 'How each one fights', 'The bridge between you', 'Steps to repair'];
    }
    const sec = [surface, deeper, insight, reflect].map(x => x.filter(Boolean));
    return { kind: 'pair', title: `${nA} and ${nB}`, subtitle: `${cfg.title} · ${score} out of 100 · ${CP.label(score).text}`,
      intro, sections: build(sec, labels), visual: { type: 'pair', score, label: CP.label(score).text, areas: areas.map(a => ({ name: a.name, score: a.score })) } };
  }

  // ---------- card and question ----------
  function drawCard(r, index) { return Number.isInteger(index) && KC.CARDS[index] ? KC.CARDS[index] : KC.CARDS[Math.floor(r() * KC.CARDS.length)]; }
  function moonPhaseLine() {
    try { const ph = RH.phaseOf(E.moonNow(new Date()).angle); return `The Moon right now is in its ${ph.name} phase. ${ph.use}`; } catch (e) { return ''; }
  }

  // How each element tends to use what a card brings up.
  const CARD_BY_ELEMENT = {
    fire: 'As a fire sign, you will want to act on this straight away. Do, but act on one thing, not ten.',
    earth: 'As an earth sign, you will trust this card most once it becomes something real, so turn it into one practical step this week.',
    air: 'As an air sign, you understand a message best by talking it through. Say this card out loud to someone you trust.',
    water: 'As a water sign, you will feel this card before you can explain it. Trust that feeling; it is information.'
  };
  function cardReading(entry) {
    const r = rng((entry.name || '') + (entry.question || '') + Date.now());
    const card = drawCard(r, entry.card);
    const p = entry.person && entry.person.date ? entry.person : entry.date ? { name: entry.name, date: entry.date } : null;
    const name = (p && p.name) || entry.name;
    const who = name ? ` for ${name}` : '';
    let me = null;
    if (p) { try { const c = chartOf(p), su = sign(c, 'sun'), mo = sign(c, 'moon'); me = { sun: su, moon: c.moonOptions ? null : mo }; } catch (e) { me = null; } }
    const sections = [
      [`The card is ${card.name}. Its theme is ${card.key.toLowerCase()}.`, card.surface],
      [`That is what ${card.name} shows on its face. But every card has a story underneath, so let us turn it over.`, card.deeper, entry.question ? `Held up against the question, ${entry.question.replace(/[?.!]*$/, '')}, it suggests the answer is less about what happens next and more about how you meet it.` : ''],
      [`And when this card walks into a relationship, it changes the story like this.`, card.insight, moonPhaseLine()],
      [`So where does the story of ${card.name} leave you${name ? ', ' + name : ''}? With a question.`, card.reflection, `Chat, which card would you want pulled for you? ${line('next', {}, r)}`]
    ].map(s => s.filter(Boolean));
    if (me) {
      // A personal card: tie it to the person's Sun and Moon.
      sections[0][0] = `${name}, you were born ${spokenDate(p.date).replace(/^the /, 'on the ')}, under a ${me.sun.name} Sun, and you drew ${card.name}. Its theme is ${card.key.toLowerCase()}.`;
      const FEEL = { fire: 'where your pride and your passion are involved', earth: 'where your security and your daily comfort are involved', air: 'in your conversations, and in the things you overthink at night', water: 'in your moods, and in your closest bonds' };
      sections[1].push(me.moon ? `With your Moon in ${me.moon.name}, you will feel this card most ${FEEL[me.moon.element]}.` : `Your Sun in ${me.sun.name} tells me you will recognise this underneath part quickly, even if you do not say it out loud.`);
      sections[3].splice(1, 0, CARD_BY_ELEMENT[me.sun.element]);
    }
    return { kind: 'card', title: name ? `${name} · ${card.name}` : card.name, subtitle: card.key, intro: line('cardIntro', { for: who }, r), sections: build(sections), visual: { type: 'card', card } };
  }

  function questionReading(entry) {
    if (entry.person && entry.person.date) return personReading({ ...entry.person, question: entry.question, ai: entry.ai }, entry.depth);
    const r = rng(entry.question + Date.now());
    const card = drawCard(r);
    const topic = T.routeQuestion(entry.question);
    const from = entry.name ? ` from ${entry.name}` : '';
    // The question engine: what the question is really asking, answered from a named sign or with
    // general guidance, with the drawn card alongside.
    const qa = root.KIAnswers ? root.KIAnswers.answer(entry.question, { name: entry.name, r }) : null;
    if (qa) {
      const parts = [
        [`The question is: ${entry.question.replace(/[?.!]*$/, '')}?`, ...qa.lines.open.map(upper1), `To help answer it, we drew ${card.name}. ${card.surface}`],
        [pick(r, ['That is the first layer. But a question like this one usually has a story behind it, so let us look underneath.', 'Now let us go a little deeper, because the real question is often hiding under the one we ask.']), ...(entry.ai ? splitAI(entry.ai.text)[0] : qa.lines.core), card.deeper],
        [pick(r, ['So what can you actually do with this? Here is the practical part.', 'And here is where it becomes useful in real life.']), ...(entry.ai ? splitAI(entry.ai.text)[1] : []), ...(qa.lines.timing || []), ...(entry.ai ? [] : qa.lines.advice), card.insight],
        ['Every question leads to another one, and here is the one to carry with you.', ...qa.lines.reflect, entry.name ? `${entry.name}, if you share your birthdate, we can read this again with your own chart.` : 'Share your birthdate with the question next time, and we can read it with your own chart.', line('next', {}, r)]
      ];
      return { kind: 'question', title: entry.name || 'Question from chat', subtitle: entry.question, intro: line('questionIntro', { from }, r), sections: build(parts, ['The question', 'What lies underneath', 'What you can do', 'Reflection and next prompt']), visual: { type: 'card', card }, topic: qa.topic, aiUsed: !!entry.ai };
    }
    const sections = [
      [`The question is: ${entry.question.replace(/[?.!]*$/, '')}?`, topic ? `This is a question about ${topic.name.toLowerCase()}.` : 'This is a personal question, so we will read it with a card.', `To answer it, we drew ${card.name}. ${card.surface}`],
      [`That is the first answer the card gives. But questions like this one usually have a story behind them, so let us look underneath.`, card.deeper],
      [`And when we hold that up against the people in your life, the story continues like this.`, card.insight, moonPhaseLine()],
      [`Every question leads to another one, and here is the one to carry with you.`, card.reflection, entry.name ? `${entry.name}, if you share your birthdate, we can read this again with your own chart.` : 'Share your birthdate with the question next time, and we can read it with your own chart.', line('next', {}, r)]
    ];
    return { kind: 'question', title: entry.name || 'Question from chat', subtitle: entry.question, intro: line('questionIntro', { from }, r), sections: build(sections), visual: { type: 'card', card } };
  }

  // Remove references to the chart app's screens ("see the conflict section"), which make no sense on air.
  const onAir = s => s.replace(/\s*\((?:see|on the|in the)[^)]*\)/gi, '').replace(/\s+/g, ' ').trim();
  function build(parts, labels) {
    return parts.map((lines, i) => ({ key: LAYERS[i].key, label: (labels && labels[i]) || LAYERS[i].label, lines: lines.filter(Boolean).map(onAir) }));
  }

  // A question about crisis or abuse is never read as entertainment: the hosts answer it with care
  // and point to real support, with no reactions, prompts or jokes.
  function safetyReading(entry, q) {
    const name = entry.name || (entry.person && entry.person.name) || '';
    const a = root.KIAnswers.answer(q, { name });
    const card = KC.CARDS.find(x => x.name === 'The Lantern') || KC.CARDS[0];
    return { kind: 'question', safety: true, title: name || 'A message for you', subtitle: 'Your safety comes first', intro: 'Before we go on, we want to answer this one with care.',
      sections: build([a.lines.open, a.lines.core, a.lines.advice, a.lines.reflect], ['Before anything else', 'Please reach out', 'One small step', 'For everyone']), visual: { type: 'card', card } };
  }
  function reading(entry) {
    const askText = entry.question || (entry.person && entry.person.question) || '';
    if (askText && root.KIAnswers && root.KIAnswers.isCrisis(askText)) return safetyReading(entry, askText);
    if (entry.type === 'pair') return pairReading(entry.a, entry.b, entry.mode);
    if (entry.type === 'card') return cardReading(entry);
    if (entry.type === 'question') return questionReading(entry);
    return personReading(entry.ai ? { ...(entry.person || entry), ai: entry.ai } : (entry.person || entry), entry.depth);
  }

  // ---------- input parsing ----------
  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, mär: 3, mai: 5, okt: 10, dez: 12 };
  // Parse 1990-09-15, 15.09.1990, 15/09/1990, 15 Sep 1990 or September 15, 1990.
  function parseDate(s) {
    s = String(s || '').trim().toLowerCase();
    let m, y, mo, d;
    if ((m = s.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/))) [, y, mo, d] = m;
    else if ((m = s.match(/^(\d{1,2})[-./](\d{1,2})[-./](\d{4})$/))) [, d, mo, y] = m;
    else if ((m = s.match(/^(\d{1,2})\.?\s+([a-zä]+)\.?,?\s+(\d{4})$/))) { d = m[1]; mo = MONTHS[m[2].slice(0, 3)]; y = m[3]; }
    else if ((m = s.match(/^([a-zä]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/))) { mo = MONTHS[m[1].slice(0, 3)]; d = m[2]; y = m[3]; }
    if (!y || !mo || !d) return null;
    y = +y; mo = +mo; d = +d;
    if (y < 1800 || y > 2199 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCMonth() !== mo - 1) return null;
    return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  // One line of bulk input: "Name, date" / "Name, date, time" / "A & B, dateA, dateB" / "? question".
  function parseLine(raw) {
    const e = parseLineCore(raw);
    if (e && /\bdeep\b/i.test(raw)) e.depth = 'deep';
    if (e && /\breport\b/i.test(raw)) e.report = true;
    return e;
  }
  function parseLineCore(raw) {
    const s = raw.trim().replace(/[,;|]?\s*\b(deep|report)\b/gi, ''); if (!s) return null;
    if (/^\?/.test(s)) return { type: 'question', question: s.replace(/^\?\s*/, '') };
    const parts = s.split(/\s*[,;|]\s*/);
    const names = parts[0].split(/\s+(?:&|and|und|\+|x)\s+/i);
    // A date like "September 15, 1990" contains a comma, so also try joining neighbouring pieces.
    const dates = [], rest = parts.slice(1), used = new Set();
    for (let i = 0; i < rest.length; i++) {
      const one = parseDate(rest[i]), two = i + 1 < rest.length ? parseDate(rest[i] + ', ' + rest[i + 1]) : null;
      if (two && !one) { dates.push(two); used.add(i); used.add(i + 1); i++; } else if (one) { dates.push(one); used.add(i); }
    }
    const time = rest.find(x => /^\d{1,2}:\d{2}$/.test(x));
    if (names.length === 2 && dates.length >= 2) {
      const mode = /\b(work|business|biz)\b/i.test(s) ? 'work' : /\b(friend|friends|friendship)\b/i.test(s) ? 'friendship' : /\b(family|mother|father|mum|mom|dad|sister|brother|sibling|parent)\b/i.test(s) ? 'family' : /\b(conflict|fight|argue|argument|fighting)\b/i.test(s) ? 'conflict' : 'love';
      return { type: 'pair', mode, a: { name: names[0], date: dates[0] }, b: { name: names[1], date: dates[1] } };
    }
    // Words left after the name, dates and time: "card", or a question.
    const words = rest.filter((x, i) => !used.has(i) && !/^\d{1,2}:\d{2}$/.test(x) && !/\b(work|business|biz|friends?|friendship|family|conflict|love)\b/i.test(x) || (!used.has(i) && /\?\s*$/.test(x))).join(', ').trim();
    if (dates.length && names.length === 1 && /^(a\s+)?(card|card reading|pull a card|draw a card)\.?$/i.test(words)) return { type: 'card', name: names[0], person: { name: names[0], date: dates[0], time: time || '' } };
    if (dates.length && names.length === 1 && /[a-z]{3,}/i.test(words) && (/\?\s*$/.test(words) || words.split(/\s+/).length >= 3)) return { type: 'question', name: names[0], question: words, person: { name: names[0], date: dates[0], time: time || '' } };
    if (dates.length) return { type: 'person', person: { name: names[0], date: dates[0], time: time || '' } };
    // No date: "Name, question" or a line ending in a question mark is a question; anything else is not understood.
    if (rest.length && /[a-z]{3,}/i.test(rest.join(' '))) return { type: 'question', name: names[0], question: rest.join(', ') };
    if (/\?\s*$/.test(s)) return { type: 'question', question: s };
    return null;
  }

  const PAIR_MODES = { love: 'Love and relationship', work: 'Business and work partners', friendship: 'Friendship', family: 'Family', conflict: 'Conflict and resolution' };
  root.KIReadings = { PAIR_MODES, elementPair, lookAhead, spokenDate, reading, personReading, pairReading, cardReading, questionReading, parseDate, parseLine, line, LINES, LAYERS, chartOf };
})(typeof window !== 'undefined' ? window : globalThis);
