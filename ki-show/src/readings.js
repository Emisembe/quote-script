/*
 * Reading generator for the KI show. Builds four-layer readings (Surface and vibe,
 * Deeper pattern, Pairing or relationship insight, Reflection and next prompt) for a
 * person, a pair, a question or a card, using the chart engine and content modules from
 * the Natal Chart Studio. All text is written to be read aloud.
 */
(function (root) {
  'use strict';
  const E = root.ChartEngine, C = root.ChartContent, ST = root.ChartSignText, SM = root.ChartSunMoon;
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
    disclaimer: 'Quick reminder: this is for reflection and fun. Take what resonates and leave the rest.'
  };
  const line = (key, vars, r = Math.random) => fill(Array.isArray(LINES[key]) ? pick(r, LINES[key]) : LINES[key], vars || {});

  // ---------- person ----------
  function personReading(p) {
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
    if (p.question) insight.push(...questionAnswer(p.question, c, r, name));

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
    return { kind: 'person', title: name, subtitle: `Sun ${sun.name} · Moon ${c.moonOptions ? E.SIGNS[c.moonOptions[0]].name + ' or ' + E.SIGNS[c.moonOptions[1]].name : E.SIGNS[moonI].name}${c.noHouses ? '' : ' · Rising ' + sign(c, 'asc').name}`,
      intro: pick(r, STORY.intro), sections: build([surface, deeper, insight, reflect]), visual: { type: 'person', sun: sun.name, element: dom } };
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

  // ---------- card and question ----------
  function drawCard(r, index) { return Number.isInteger(index) && KC.CARDS[index] ? KC.CARDS[index] : KC.CARDS[Math.floor(r() * KC.CARDS.length)]; }
  function moonPhaseLine() {
    try { const ph = RH.phaseOf(E.moonNow(new Date()).angle); return `The Moon right now is in its ${ph.name} phase. ${ph.use}`; } catch (e) { return ''; }
  }

  function cardReading(entry) {
    const r = rng((entry.name || '') + (entry.question || '') + Date.now());
    const card = drawCard(r, entry.card);
    const who = entry.name ? ` for ${entry.name}` : '';
    const sections = [
      [`The card is ${card.name}. Its theme is ${card.key.toLowerCase()}.`, card.surface],
      [`That is what ${card.name} shows on its face. But every card has a story underneath, so let us turn it over.`, card.deeper, entry.question ? `Held up against the question, ${entry.question.replace(/[?.!]*$/, '')}, it suggests the answer is less about what happens next and more about how you meet it.` : ''],
      [`And when this card walks into a relationship, it changes the story like this.`, card.insight, moonPhaseLine()],
      [`So where does the story of ${card.name} leave you${who}? With a question.`, card.reflection, `Chat, which card would you want pulled for you? ${line('next', {}, r)}`]
    ].map(s => s.filter(Boolean));
    return { kind: 'card', title: card.name, subtitle: card.key, intro: line('cardIntro', { for: who }, r), sections: build(sections), visual: { type: 'card', card } };
  }

  function questionReading(entry) {
    if (entry.person && entry.person.date) return personReading({ ...entry.person, question: entry.question });
    const r = rng(entry.question + Date.now());
    const card = drawCard(r);
    const topic = T.routeQuestion(entry.question);
    const from = entry.name ? ` from ${entry.name}` : '';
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

  function reading(entry) {
    if (entry.type === 'pair') return pairReading(entry.a, entry.b, entry.mode);
    if (entry.type === 'card') return cardReading(entry);
    if (entry.type === 'question') return questionReading(entry);
    return personReading(entry.person || entry);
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
    const s = raw.trim(); if (!s) return null;
    if (/^\?/.test(s)) return { type: 'question', question: s.replace(/^\?\s*/, '') };
    const parts = s.split(/\s*[,;|]\s*/);
    const names = parts[0].split(/\s+(?:&|and|und|\+|x)\s+/i);
    // A date like "September 15, 1990" contains a comma, so also try joining neighbouring pieces.
    const dates = [], rest = parts.slice(1);
    for (let i = 0; i < rest.length; i++) {
      const one = parseDate(rest[i]), two = i + 1 < rest.length ? parseDate(rest[i] + ', ' + rest[i + 1]) : null;
      if (two && !one) { dates.push(two); i++; } else if (one) dates.push(one);
    }
    const time = rest.find(x => /^\d{1,2}:\d{2}$/.test(x));
    if (names.length === 2 && dates.length >= 2) return { type: 'pair', mode: /\bwork|business|biz\b/i.test(s) ? 'work' : 'love', a: { name: names[0], date: dates[0] }, b: { name: names[1], date: dates[1] } };
    if (dates.length) return { type: 'person', person: { name: names[0], date: dates[0], time: time || '' } };
    // No date: "Name, question" or a line ending in a question mark is a question; anything else is not understood.
    if (rest.length && /[a-z]{3,}/i.test(rest.join(' '))) return { type: 'question', name: names[0], question: rest.join(', ') };
    if (/\?\s*$/.test(s)) return { type: 'question', question: s };
    return null;
  }

  root.KIReadings = { reading, personReading, pairReading, cardReading, questionReading, parseDate, parseLine, line, LINES, LAYERS, chartOf };
})(typeof window !== 'undefined' ? window : globalThis);
