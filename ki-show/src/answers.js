/*
 * Offline question engine for the Reading Room. Understands what a question from the chat is
 * really asking (about 45 kinds of question across love, work, money, family, friends, self,
 * timing and signs), how it is asked (when, will I, should I, about someone else), and answers
 * from the person's own chart when a birthdate is given, from a named sign when one is
 * mentioned, or with general guidance otherwise. "When" questions get real dates from the
 * coming year's Jupiter and Saturn contacts to the chart. Questions about crisis, abuse,
 * health, death, gambling and the law are answered safely, never as predictions.
 *
 * answer(question, { c, name, now, r }) returns
 *   { id, topic, kind, safety, lines: { open, core, advice, reflect } }
 * Everything is written to be read aloud.
 */
(function (root) {
  'use strict';
  const E = root.ChartEngine, ST = root.ChartSignText, CN = root.ChartConnect, T = root.ChartTopics;
  const CF = root.ChartConflict, CR = root.ChartCareer, RH = root.ChartRhythms, C = root.ChartContent;

  const lower1 = s => s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  const upper1 = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const sentences = (text, n) => (String(text).match(/[^.!?]+[.!?]+/g) || [text]).slice(0, n).join(' ').trim();
  const strip = s => String(s).replace(/[?.!\s]+$/, '');
  const pick = (r, list) => list[Math.floor(r() * list.length)];
  const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const month = d => `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  const PLANET = { sun: 'Sun', moon: 'Moon', mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', asc: 'Ascendant', mc: 'Midheaven' };

  // ---------- how the question is asked ----------
  function kindOf(q) {
    if (/^\s*when\b|\bwhen will\b|\bhow (long|soon)\b|\bwhat (year|month|time)\b/.test(q)) return 'when';
    if (/^\s*(should|shall)\b|\bshould i\b/.test(q)) return 'should';
    if (/^\s*(will|am i going to|is it going to)\b|\bwill i\b|\bam i going to\b/.test(q)) return 'will';
    if (/^\s*why\b/.test(q)) return 'why';
    if (/^\s*how\b/.test(q)) return 'how';
    return 'what';
  }
  const ABOUT_OTHER = /\b(does|do|is|will|would|did) (he|she|they|my (ex|crush|partner|boyfriend|girlfriend|husband|wife|man|woman|bf|gf))\b|\b(his|her) (feelings|heart|intentions)\b|\bwhat (does|is) (he|she)\b|\b(he|she) (loves?|likes?|misses?|thinks?|feels?)\b/;

  // Zodiac signs named in the question ("as a Leo", "Leo and Scorpio").
  const SIGN_WORDS = { aries: 0, taurus: 1, gemini: 2, cancer: 3, leo: 4, virgo: 5, libra: 6, scorpio: 7, sagittarius: 8, capricorn: 9, aquarius: 10, pisces: 11 };
  const signsIn = q => [...q.matchAll(/\b(aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)\b/g)].map(m => SIGN_WORDS[m[1]]);

  // ---------- safety ----------
  const CRISIS = /suicid|kill myself|end (it all|my life)|want to die|don'?t want to (live|be here)|self[- ]?harm|hurt myself|cut myself|no reason to live|better off dead/;
  const ABUSE = /\b(hits?|beats?|chokes?|kicks?|hurts?) me\b|\babus(e|ive|ed)\b|\bviolent\b|\bthreaten|\bscared of (him|her|my)\b|\bafraid of (him|her|my)\b/;
  function safetyAnswer(q, name) {
    const you = name ? `${name}, ` : '';
    if (CRISIS.test(q)) return { id: 'crisis', topic: 'Your safety', safety: 'crisis', lines: {
      open: [`${you}thank you for trusting us with something this heavy. We are going to put the reading aside, because you matter more than any reading.`],
      core: ['If you are thinking about ending your life or hurting yourself, please reach out right now to someone who can be with you: a person you trust, your local emergency number, or a crisis line in your country. You do not have to carry this alone, and you do not have to explain it perfectly.'],
      advice: ['If you can, tell one person today, even with a single message: I am not okay and I need you. That step is enough for now.'],
      reflect: ['Chat, if you are going through something hard, please talk to someone who can help. We are glad you are here.'] } };
    if (ABUSE.test(q)) return { id: 'abuse', topic: 'Your safety', safety: 'abuse', lines: {
      open: [`${you}what you describe is not something a chart should answer. Your safety comes first.`],
      core: ['If someone hits you, threatens you or makes you afraid, that is not a compatibility problem and it is not your fault. Please reach out to someone you trust, to local support services for domestic violence, or to the police or emergency number if you are in danger.'],
      advice: ['Keep a phone charged and a trusted person informed, and if you can, plan a safe place to go.'],
      reflect: ['You deserve to feel safe. Chat, let us hold space for anyone who needs that reminder tonight.'] } };
    return null;
  }

  // ---------- the chart, as the answers need it ----------
  function profile(c, signHint) {
    if (c) {
      const at = k => { const p = c.points.find(x => x.key === k); return p ? E.signOf(p.lon).index : null; };
      const i = { sun: at('sun'), moon: c.moonOptions ? c.moonOptions[0] : at('moon'), mercury: at('mercury'), venus: at('venus'), mars: at('mars'), jupiter: at('jupiter'), saturn: at('saturn'), nnode: at('nnode'), mc: c.noHouses ? null : at('mc') };
      return { chart: true, i, s: k => E.SIGNS[i[k]], el: k => E.SIGNS[i[k]].element, moonSure: !c.moonOptions };
    }
    if (signHint != null) {
      const i = { sun: signHint };
      return { chart: false, signOnly: true, i, s: () => E.SIGNS[signHint], el: () => E.SIGNS[signHint].element, moonSure: false };
    }
    return null;
  }

  // The coming year's best and hardest windows for a part of the chart, from Jupiter and Saturn.
  function windows(c, natal, now) {
    if (!c || !root.KIReadings || !root.KIReadings.lookAhead) return { good: [], hard: [] };
    let ahead; try { ahead = root.KIReadings.lookAhead(c, now || new Date()); } catch (e) { return { good: [], hard: [] }; }
    const hits = ahead.year.filter(x => natal.includes(x.natal));
    return { good: hits.filter(x => x.good), hard: hits.filter(x => !x.good), cycles: ahead.cycles || [] };
  }
  function timingLines(P, c, natal, what, now) {
    if (!P || !P.chart) return [`For timing, we need your birthdate, so we can see when the planets touch your chart. Drop it in the chat and we will look for your window for ${what}.`];
    const w = windows(c, natal, now), out = [];
    if (w.good.length) {
      const g = w.good[0];
      out.push(`Looking at the next twelve months, your most promising window for ${what} opens around ${month(g.date)}, when ${PLANET[g.mover]} makes ${an(g.aspect)} to your ${PLANET[g.natal]}. ${g.text}`);
      if (w.good[1] && month(w.good[1].date) !== month(g.date)) out.push(`A second good stretch comes around ${month(w.good[1].date)}.`);
    } else out.push(`There is no big Jupiter contact to this part of your chart in the next twelve months, so this year ${what} grows from what you do, step by step, rather than from lucky timing.`);
    if (w.hard.length) out.push(`Around ${month(w.hard[0].date)}, ${PLANET[w.hard[0].mover]} asks for patience here. ${sentences(w.hard[0].text, 1)} Use that time to prepare, not to force things.`);
    out.push('Timing in a chart shows weather, not fate. The windows make things easier; your choices make them happen.');
    return out;
  }

  // ---------- general guidance, when there is no chart and no sign ----------
  const ELEMENT_OF_DAY = ['fire', 'earth', 'air', 'water'];

  // Traditional rulers, which each have a weekday.
  const TRAD_RULER = ['mars', 'venus', 'mercury', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter'];

  // ---------- the question library ----------
  // Each kind of question: a name, the words that point to it, and the answer, from the chart
  // (P.chart), from a named sign only (P.signOnly), or general (no P).
  const Q = [
    { id: 'death', topic: 'Life and death', w: 5, re: /when will i die|how long will i live|will i die|die young|my death|lifespan|how will i die/, build: () => ({
      core: ['We do not read death or how long anyone will live. No chart can tell you that, and anyone who claims to is guessing.'],
      advice: ['What a chart can show is how you live: what fills you up and what drains you. If that is on your mind, ask us about your energy, and look after yourself with real care and real check-ups.'],
      reflect: ['What would you do this month if you remembered how precious your time is?'] }) },
    { id: 'gamble', topic: 'Luck and gambling', w: 4, re: /lotter|lotto|\bbet\b|betting|gambl|casino|winning numbers|jackpot|which team will win/, build: P => ({
      core: ['We do not give out lottery numbers or betting tips, and no chart can pick them. If it could, we would be on a yacht right now.'],
      advice: [P ? `Your real luck lives in your ${P.s('sun').name} nature: ${lower1(sentences(C.ELEMENTS[P.el('sun')].text, 2))} That is where your chances come from.` : 'Real luck tends to follow people who show up, ask, and try again. That is the kind we can read.'],
      reflect: ['Where in your life are you waiting for luck, when a small step would do?'] }) },
    { id: 'health', topic: 'Health and wellbeing', w: 4, re: /pregnan|fertil|\bbaby\b|cancer|disease|illness|\bsick\b|medicat|diagnos|surgery|doctor|depress|anxiety|panic attack|mental health|\bpain\b|symptom/, build: P => ({
      core: ['A reading is not medical advice, and health questions deserve a real doctor or a qualified professional. Please speak to one, especially if something worries you.'],
      advice: [P && (P.chart || P.signOnly) ? `What the chart can offer is how you recharge. For a ${P.s('sun').name} Sun: ${lower1(T.WELLBEING[P.i.sun])}` : 'What we can say is this: rest, movement, good food and the people who make you feel safe are not small things.',
        /depress|anxiety|panic|mental/.test(P && P.q || '') ? 'And if your mind feels heavy, talking to someone, a friend, a doctor or a counsellor, is a strong thing to do, not a weak one.' : ''],
      reflect: ['What is one kind thing you can do for your body this week?'] }) },
    { id: 'legal', topic: 'Legal matters', w: 3, re: /\bcourt\b|lawsuit|lawyer|custody|\bvisa\b|immigration|\bjail\b|prison|legal case|\bsue\b|\btrial\b/, build: P => ({
      core: ['A reading cannot tell you how a legal case will end, and it is not legal advice. For that, please speak to a lawyer or an advice service.'],
      advice: [P && P.chart ? `What your chart can show is how you handle pressure. Your Saturn in ${P.s('saturn').name} is your teacher here: ${lower1(sentences(ST.saturn[P.i.saturn], 1))} Keep records, stay calm in writing, and let the facts speak.` : 'What helps in any long process: keep every document, write calmly, and do not let anger draft your messages.'],
      reflect: ['Who can stand with you while this is going on?'] }) },

    { id: 'hard_times', topic: 'Hard times', w: 3, re: /life (is )?(so )?hard|hard time|struggl|going through|things (get|will get) better|everything (is going|goes) wrong|nothing (is )?work|difficult (time|period|season)|bad (luck|phase|patch)|why me\b/, build: P => ({
      core: ['Hard seasons are real, and you do not have to pretend this one is fine. Every chart has stretches of pressure, and they always pass.',
        P && P.chart ? `With your Saturn in ${P.s('saturn').name}, pressure teaches you this: ${lower1(sentences(ST.saturn[P.i.saturn], 1))}` : 'Pressure often comes just before a change of direction. It asks what is no longer working.'],
      advice: ['For now, make life smaller and kinder: sleep, eat, move a little, talk to one person, and do one useful thing a day. That is enough.'],
      reflect: ['What is this hard season asking you to let go of?'] }), timing: ['sun', 'moon', 'venus', 'mars', 'mc', 'asc'], timingWhat: 'things to feel lighter', alwaysTiming: true },
    { id: 'message', topic: 'A message for you', w: 3, re: /need to hear|message for me|word for me|tell me something|advice for me|what should i know|any advice/, build: P => ({
      core: [P && (P.chart || P.signOnly) ? `Here is your message, from your ${P.chart ? `Moon in ${P.s('moon').name}` : P.s('sun').name + ' Sun'}: ${CN.SIGNS[P.chart ? P.i.moon : P.i.sun].say[0].replace(/^"|"$/g, '')}` : 'Here is your message: you are allowed to go slowly. Slow is still forward.'],
      advice: [P && P.chart ? `And from your Sun in ${P.s('sun').name}: ${sentences(ST.sun[P.i.sun], 1)} Lean into that today.` : 'Do one thing today that the future you will thank you for.'],
      reflect: ['Who needs to hear something kind from you today?'] }) },
    { id: 'forgive', topic: 'Forgiveness', w: 3, re: /forgiv|let (it|him|her|them) go|hold(ing)? a grudge|can'?t let go|move past what/, build: P => ({
      core: ['Forgiveness is not saying it was okay, and it is not the same as trusting again. It is putting down something heavy so you can walk on.',
        P && P.chart ? `With your Moon in ${P.s('moon').name}, you hold hurt ${({ fire: 'hot and quick, then you want it over with', earth: 'for a long time, quietly, until something real changes', air: 'in your thoughts, replaying conversations', water: 'deep in your body and your memory' })[P.el('moon')]}.` : ''],
      advice: ['You can forgive and still keep a boundary. Decide what you need now: an apology, distance, a new agreement, or simply peace.'],
      reflect: ['What would you gain by putting this down?'] }) },
    { id: 'biz_partner', topic: 'Choosing a business partner', w: 4, re: /business partner|co-?founder|partner (in|for) (my )?business|work partner|go into business with/, build: P => ({
      core: [P && P.chart ? `In business, ${lower1(T.WORK_STYLE[P.el('sun')])} So the right partner brings what you lack, not a copy of you.` : 'The best business partners share values and split strengths.'],
      advice: [`${CN.CHOOSE.method.map(m => `${m.k}: ${lower1(m.t)}`).join(' ')}`, 'Put roles, money and an exit plan in writing before you start. And for a real look at the two of you, send both birthdates with the word work.'],
      reflect: ['What would make you walk away from this partnership, and have you said it?'] }) },
    { id: 'hello', topic: 'Hello', w: 1, re: /^\s*(hi|hello|hey|good (morning|evening)|hiya)\b[\s!.]*$/, build: P => ({
      core: ['Hello and welcome to the reading room!'],
      advice: ['Ask us anything about love, work, money, family, friends or the year ahead. Add your name and birthdate, and we will answer from your own chart.'],
      reflect: ['What question have you been carrying around lately?'] }) },

    // Love
    { id: 'love_other', topic: 'What someone else feels', w: 4, re: /does (he|she|they|my \w+) (really |still |even |ever )?(love|like|miss|want|think about|care about)|what does (he|she|my \w+) (think|feel)|(his|her) (feelings|intentions)|is (he|she|my \w+) (interested|into me|serious)|(he|she) (still )?(loves?|likes?|misses?) me|into me\b/, build: P => ({
      core: ['Here is the honest part: we cannot read what is in another person\'s heart from your birthdate. Nobody can. What we can read is how you love, and what to look for.',
        P && P.chart ? `Your Venus in ${P.s('venus').name} says you need ${lower1(CN.SIGNS[P.i.venus].attracted).replace(/\.$/, '')}. So ask yourself: does this person give you that, in actions and not only in words?` : 'Watch what they do, not only what they say. Interest shows itself in consistency: they reply, they plan, they show up.'],
      advice: ['And if you would like a real answer about the two of you, drop both names and both birthdates, and we will read you as a pair.'],
      reflect: ['If you already knew the answer, what would you do differently tomorrow?'] }) },
    { id: 'love_cheat', topic: 'Trust and loyalty', w: 4, re: /cheat|unfaithful|lying to me|\baffair\b|trust (him|her|my|them)|is (he|she) faithful|sees? someone else/, build: P => ({
      core: ['We cannot see what someone else is doing, and a reading should never be used as proof. If you suspect something, the answer will come from an honest conversation, not from the stars.',
        P && P.chart ? `What we can read is how you trust. With your Moon in ${P.s('moon').name}, you feel safe when ${lower1(CN.SIGNS[P.i.moon].needs).replace(/\.$/, '')}. When that is missing, you feel it long before you can explain it. Trust that feeling enough to ask.` : 'Your feeling of unease is information. Trust it enough to ask a calm, direct question.'],
      advice: ['Choose a calm moment, say what you have noticed and how it makes you feel, and listen to the answer. How someone responds to an honest question tells you a lot.'],
      reflect: ['What do you need to feel safe in love, and have you said it out loud?'] }) },
    { id: 'love_ex', topic: 'An ex and second chances', w: 3, re: /\bex\b|come back|get back together|back together|reunite|my former|second chance/, build: P => ({
      core: ['When someone asks about an ex, the real question is usually: was it unfinished, or am I just missing how it felt?',
        P && P.chart ? `Your Venus in ${P.s('venus').name} loves like this: ${lower1(sentences(ST.venus[P.i.venus], 2))} So the question is not only whether they come back, but whether they could ever give you that.` : 'A second chance works when something real has changed, not only when the loneliness has grown.'],
      advice: ['Before you reach out, name the reason it ended. If that reason is still there, the story will repeat. If it has truly changed, an honest talk is worth having.', 'And if you want to see the two of you side by side, send both birthdates for a pair reading.'],
      reflect: ['Are you missing the person, or the version of you that you were back then?'] }) },
    { id: 'love_one', topic: 'The one', w: 3, re: /\bthe one\b|soul ?mate|meant to be|right (person|one) for me|is (he|she) right|twin flame|destined/, build: P => ({
      core: ['There is no single person written in the stars for you. There are people who fit how you love, and people you grow with by choice.',
        P && P.chart ? `Your chart says the right fit for you is someone who is ${lower1(CN.SIGNS[P.i.venus].attracted).replace(/\.$/, '')}, and who gives you ${T.LOVE_LANGUAGE[P.el('moon')].needs}.` : 'The right person feels like peace more than drama. You can be fully yourself, and you both keep choosing each other.'],
      advice: ['To test it with someone real, send both names and birthdates, and we will read the pairing properly.'],
      reflect: ['Do you feel more like yourself with them, or less?'] }) },
    { id: 'love_marry', topic: 'Marriage and commitment', w: 3, re: /marr(y|ied|iage)|wedding|propos|engag(ed|ement)|settle down|husband|wife/, build: P => ({
      core: [P && P.chart ? `For lasting commitment, look at your Saturn and your Venus. Venus in ${P.s('venus').name} shows what you need in a partner: ${lower1(sentences(ST.venus[P.i.venus], 1))} Saturn in ${P.s('saturn').name} shows what makes love last for you: ${lower1(sentences(ST.saturn[P.i.saturn], 1))}` : 'Marriage lasts when two people share values, handle conflict kindly and keep choosing each other on ordinary days.'],
      advice: ['Before a big commitment, talk about money, children, faith, family and how you each handle anger. Those conversations predict more than any chart.'],
      reflect: ['What would a good ordinary Tuesday in your marriage look like?'] }), timing: ['venus', 'sun', 'moon', 'asc'], timingWhat: 'commitment and love' },
    { id: 'love_breakup', topic: 'Heartbreak and moving on', w: 3, re: /break ?up|broke up|heart ?break|broken heart|move on|get over|divorc|left me|dumped/, build: P => ({
      core: ['Heartbreak is grief, and grief takes the time it takes. Nothing is wrong with you for still feeling it.',
        P && P.chart ? `With your Moon in ${P.s('moon').name}, you heal through ${P.moonSure ? lower1(CF.CALM[P.el('moon')]).replace(/\.$/, '') : 'gentleness and time'}. Give yourself that on purpose.` : 'Most people heal through three things: telling the story to someone kind, taking care of the body, and slowly building a life that does not depend on the old one.'],
      advice: ['Mute or unfollow for a while if you need to; it is not childish, it is healing. Write down what you learned about what you need next time.'],
      reflect: ['What did this relationship teach you about what you deserve?'] }) },
    { id: 'love_crush', topic: 'A crush and the first move', w: 3, re: /\bcrush\b|should i tell (him|her)|confess|first move|text (him|her) first|ask (him|her) out|make a move|shoot my shot/, build: P => ({
      core: [P && P.chart ? `Your Mars in ${P.s('mars').name} shows how you go after what you want: ${lower1(sentences(ST.mars[P.i.mars], 1))} And your Venus in ${P.s('venus').name} shows how to reach their heart without losing yourself.` : 'A crush is a question your heart is asking. The only way to answer it is gently, and with courage.'],
      advice: ['Keep it light and specific: suggest one simple plan, like a coffee or a walk, rather than a big confession. A no is not a disaster; a maybe forever is worse.', `Timing tip: ${sentences(CN.TIMING.slots[1].best, 1)}`],
      reflect: ['What is the worst that happens if you are honest, and could you live with it?'] }) },
    { id: 'love_attract', topic: 'Who you attract and need', w: 2, re: /attract|what (kind|type) of (partner|man|woman|person|guy|girl)|my type|who should i date|ideal partner|compatible with me|best match|which sign/, build: P => ({
      core: [P && (P.chart || P.signOnly) ? `${P.chart ? `With Venus in ${P.s('venus').name}` : `As a ${P.s('sun').name}`}, you are drawn to ${lower1(CN.SIGNS[P.chart ? P.i.venus : P.i.sun].attracted).replace(/\.$/, '')}. The way into your heart: ${lower1(CN.SIGNS[P.chart ? P.i.venus : P.i.sun].connect)}` : 'Most of us attract what feels familiar. The work is to notice whether familiar is also good for us.'],
      advice: [P && (P.chart || P.signOnly) ? `What does not work with you: ${lower1(CN.SIGNS[P.chart ? P.i.venus : P.i.sun].avoid)} Natural chemistry often comes with people strong in ${({ fire: 'fire or air', air: 'air or fire', earth: 'earth or water', water: 'water or earth' })[P.chart ? P.el('venus') : P.el('sun')]}.` : 'Write down three things you need and one thing you will not accept. Then date with that list in mind.'],
      reflect: ['Are you choosing people who can love you the way you need, or the way you are used to?'] }) },
    { id: 'love_commit_fear', topic: 'Fear of love', w: 3, re: /afraid (of|to) (love|commit|get hurt)|scared of (love|commitment|relationships)|push (people|him|her) away|trust issues|can'?t open up|fear of commitment|avoid relationships/, build: P => ({
      core: ['Pushing love away is usually protection, not coldness. Something taught you that closeness can hurt, so a part of you keeps the door half closed.',
        P && P.chart ? `Your Moon in ${P.s('moon').name} needs ${lower1(CN.SIGNS[P.i.moon].needs).replace(/\.$/, '')} before it can relax. Look for people who give you that slowly and consistently.` : ''],
      advice: ['Open the door one step at a time: share one small true thing, and see what the other person does with it. Safe people handle small truths gently.'],
      reflect: ['Who taught you that love was risky, and are they still the one making your choices?'] }) },
    { id: 'love_jealous', topic: 'Jealousy and insecurity', w: 3, re: /jealous|possessive|insecure in (my )?relationship|overthink(ing)? (my )?relationship|compare myself/, build: P => ({
      core: ['Jealousy is a signal, not a sin. It points to a need that is not being met, or an old fear that has woken up.',
        P && P.chart ? `With your Venus in ${P.s('venus').name} and your Moon in ${P.s('moon').name}, you feel loved through ${T.LOVE_LANGUAGE[P.el('moon')].needs}. When that goes quiet, insecurity grows.` : ''],
      advice: ['Instead of checking or accusing, try saying the need: I feel unsure lately; can we spend more time together? Needs spoken kindly usually get met.'],
      reflect: ['What would help you feel secure that you have not asked for yet?'] }) },
    { id: 'love_distance', topic: 'Long-distance love', w: 3, re: /long[- ]distance|far away|different (country|city)|abroad (relationship|partner)|live apart/, build: P => ({
      core: ['Distance tests two things: trust, and whether you are building towards the same future.',
        P && P.chart ? `Your Venus in ${P.s('venus').name} shows love through ${T.LOVE_LANGUAGE[P.el('venus')].gives}. Find ways to give that across the distance: calls, surprises, shared plans.` : ''],
      advice: ['Agree a plan with a date on it: when you next see each other, and what closing the distance looks like. Hope without a plan gets heavy.'],
      reflect: ['Are you both moving towards each other, or just waiting?'] }) },
    { id: 'love_fix', topic: 'Making a relationship work', w: 2, re: /(our|my) relationship|we (always )?(fight|argue)|keep (fighting|arguing)|communicat\w* with (my|him|her)|improve (my|our) (relationship|marriage)|save (my|our) (relationship|marriage)/, build: P => ({
      core: [P && P.chart ? `Your chart shows how you fight and how you calm down. Under pressure, you ${lower1(CF.FIGHT[P.el('mars')]).replace(/\.$/, '')}. What calms you is ${CF.CALM[P.el('moon')]}.` : 'Most couples do not fight about the topic; they fight about feeling unheard.'],
      advice: CF.STEPS.love.slice(0, 3).map((s, i) => `Step ${i + 1}: ${s}`).concat(['For a full reading of the two of you, send both names and birthdates with the word conflict.']),
      reflect: ['What would your partner say they need from you right now?'] }) },
    { id: 'love_find', topic: 'Finding love', w: 2, re: /find (love|someone|a partner|my person|the one)|meet (someone|my partner|my person|the one|my soulmate)|still single|be single|ever (find|get) love|get a (boyfriend|girlfriend|partner)|love life|in love/, build: P => ({
      core: [P && P.chart ? `Your Venus in ${P.s('venus').name} tells the story: ${lower1(sentences(ST.venus[P.i.venus], 2))} Love tends to find you when you are ${({ fire: 'doing something you love, out and active', earth: 'in steady, real-life places: work, classes, through friends', air: 'talking, learning and socialising: events, groups, friends of friends', water: 'somewhere you feel safe enough to show your soft side' })[P.el('venus')]}.` : P && P.signOnly ? `As a ${P.s('sun').name}, you are drawn to ${lower1(CN.SIGNS[P.i.sun].attracted).replace(/\.$/, '')}.` : 'Love tends to arrive when we are living a full life, not only waiting for it.'],
      advice: [P && (P.chart || P.signOnly) ? `A good first date for you: ${pick(Math.random, CN.SIGNS[P.chart ? P.i.venus : P.i.sun].dates)}.` : 'Say yes to more invitations, and let friends know you are open to meeting someone.'],
      reflect: ['What would you like a partner to say about how you make them feel?'] }), timing: ['venus', 'moon', 'sun', 'asc'], timingWhat: 'love' },

    // Work, study and money
    { id: 'career_business', topic: 'Starting a business', w: 3, re: /(start|open|run|build)(ing)? (a|an|my|our|my own|our own) (business|company|shop|brand|startup)|own business|entrepreneur|self[- ]?employ|side hustle|my own boss|freelanc/, build: P => ({
      core: [P && P.chart ? `Your chart leans ${P.el('sun')} with a ${P.s('sun').mode} Sun, and that shapes how you would run a business. ${T.WORK_STYLE[P.el('sun')]} ${T.WORK_STYLE[P.s('sun').mode]}` : 'A business needs three things: something people want, a way to reach them, and the stamina to keep going when it is slow.',
        P && P.chart ? `Your Mars in ${P.s('mars').name} shows your drive: ${lower1(sentences(ST.mars[P.i.mars], 1))}` : ''],
      advice: [P && P.chart ? `With money, your Venus says: ${lower1(T.MONEY_BY_SIGN[P.i.venus])} Partner with someone strong where you are not.` : 'Start small, test it with real customers, and keep your costs low until it proves itself.'],
      reflect: ['What is the smallest version of this business you could test in the next thirty days?'] }), timing: ['mc', 'sun', 'saturn'], timingWhat: 'launching something' },
    { id: 'career_change', topic: 'Changing jobs', w: 3, re: /change (my )?(job|career|field)|quit|leave my job|new job|switch (job|career)|resign|stay (in|at) my job|career change/, build: P => ({
      core: [P && P.chart ? `Your chart says you thrive in work that is ${lower1(CR.SIGN_CAREER[P.i.mc ?? P.i.sun].env).replace(/\.$/, '')}. If your job is the opposite, that explains the restlessness.` : 'Restlessness at work usually means one of three things: you are not learning, you are not valued, or the work does not mean anything to you.'],
      advice: [P && P.chart ? `Before you move, ask one question your chart cares about: ${CR.OFFER_CHECK[P.el('sun')]} And one more: ${CR.OFFER_CHECK[P.s('sun').mode]}` : 'Before you jump, line up the next step: savings, a plan, or an offer. Leaving towards something works better than only leaving.'],
      reflect: ['Are you running from something, or towards something?'] }), timing: ['mc', 'sun', 'saturn'], timingWhat: 'a career move' },
    { id: 'career_when', topic: 'Work success and timing', w: 3, re: /get (a|the) job|get hired|find (a )?(job|work)|promotion|succeed(ed)? (in|at) (my )?(career|work)|career success|job interview|interview/, build: P => ({
      core: [P && P.chart ? `Your work signature: roles like ${CR.SIGN_CAREER[P.i.mc ?? P.i.sun].roles.slice(0, 3).join(', ')}. The first step your chart suggests: ${lower1(CR.SIGN_CAREER[P.i.mc ?? P.i.sun].start)}` : 'Success at work is usually preparation meeting the right door. You can control the preparation.'],
      advice: ['For interviews, prepare three short stories about times you solved a real problem. People remember stories, not lists.'],
      reflect: ['What would you want to be known for at work?'] }), timing: ['mc', 'sun', 'jupiter'], timingWhat: 'work' },
    { id: 'career_what', topic: 'Career and calling', w: 2, re: /what (career|job|work|profession)|career (suits|path|for me|should)|what should i do (for work|with my life)|right (job|career)|my calling|what (am i|i am) (good at|meant to do)|which job|career/, build: P => {
      const k = P && P.chart ? (P.i.mc ?? P.i.sun) : P && P.signOnly ? P.i.sun : null;
      return {
        core: [k != null ? `Your ${P.chart && P.i.mc != null ? 'Midheaven' : 'Sun'} in ${E.SIGNS[k].name} points to roles like ${CR.SIGN_CAREER[k].roles.slice(0, 5).join(', ')}.` : 'The right work usually sits where three things meet: what you are good at, what you enjoy, and what someone will pay for.',
          k != null ? `You thrive in work that is ${lower1(CR.SIGN_CAREER[k].env).replace(/\.$/, '')}. Avoid ${lower1(CR.SIGN_CAREER[k].avoid).replace(/\.$/, '')}.` : ''],
        advice: [k != null ? `A first step: ${lower1(CR.SIGN_CAREER[k].start)}` : 'Try things in small doses: a short course, a weekend project, a conversation with someone who does the job.'],
        reflect: ['What kind of work makes you lose track of time?'] }; }, timing: ['mc', 'sun'], timingWhat: 'your career' },
    { id: 'colleagues', topic: 'Bosses and colleagues', w: 3, re: /\bboss\b|cowork|co-work|colleague|manager|workplace|toxic (work|job)|at work people/, build: P => ({
      core: [P && P.chart ? `Under pressure at work, you ${lower1(CF.FIGHT[P.el('mars')]).replace(/\.$/, '')}. Knowing that helps you choose your moment.` : 'Most work conflict comes from unclear expectations, not bad people.'],
      advice: [P && P.chart ? `How people should talk to you: ${lower1(CF.TALK[P.el('mercury')])} Ask for that, and offer the same clarity back.` : 'Put important things in writing, ask what success looks like, and keep your tone calm even when theirs is not.'],
      reflect: ['What do you need from the people you work with, that you have never asked for?'] }) },
    { id: 'study', topic: 'Study and exams', w: 3, re: /\bexam|\bstud(y|ying|ies)\b|school|universit|college|degree|course|test results|\bgrades?\b|pass (my|the)/, build: P => ({
      core: [P && P.chart ? `Your Mercury in ${P.s('mercury').name} shows how you learn: ${lower1(sentences(ST.mercury[P.i.mercury], 2))}` : 'Everyone learns differently: some by reading, some by doing, some by talking it through.'],
      advice: [P && P.chart ? `So study the ${({ fire: 'active way: short bursts, quick tests, a little competition', earth: 'steady way: a fixed schedule, notes you can touch, practice questions', air: 'social way: explain it out loud, study with a friend, mix topics', water: 'calm way: a quiet space, music without words, connect facts to stories and feelings' })[P.el('mercury')]}.` : 'Short, regular sessions beat one long night. Test yourself instead of only rereading.'],
      reflect: ['What would you study just for the joy of it?'] }), timing: ['mercury', 'sun'], timingWhat: 'study and exams' },
    { id: 'invest', topic: 'Investing', w: 3, re: /invest|stocks?|crypto|bitcoin|property|buy a (house|home|flat|land)|real estate/, build: P => ({
      core: ['A reading cannot tell you what to buy or when, and it is not financial advice. For money decisions, speak to a qualified adviser.'],
      advice: [P && P.chart ? `What your chart shows is your money style: ${lower1(T.MONEY_BY_SIGN[P.i.venus])}` : 'A good rule for anyone: never invest money you cannot afford to lose, and be wary of anything that promises quick, guaranteed returns.'],
      reflect: ['What does financial security actually mean to you: a number, or a feeling?'] }) },
    { id: 'debt', topic: 'Debt and money stress', w: 3, re: /\bdebt|\bloan|\bowe\b|\bbroke\b|bills|can'?t pay|money problems|money stress/, build: P => ({
      core: ['Money stress is real stress, and you are not alone in it. The way out is usually boring and brave: look at the numbers and make a plan.',
        P && P.chart ? `Your Saturn in ${P.s('saturn').name} is your best ally here: ${lower1(sentences(ST.saturn[P.i.saturn], 1))}` : ''],
      advice: ['List every debt with its interest, pay the most expensive first, and talk to the lender before you miss a payment. Free debt advice services exist in most countries; use them.'],
      reflect: ['What is one bill you have been avoiding opening?'] }) },
    { id: 'money', topic: 'Money and wealth', w: 2, re: /\brich\b|wealth|millionaire|money|financ|income|salary|earn|abundance|paid more/, build: P => ({
      core: [P && P.chart ? `Your Venus in ${P.s('venus').name} shapes your money story: ${lower1(T.MONEY_BY_SIGN[P.i.venus])}` : P && P.signOnly ? `As a ${P.s('sun').name}: ${lower1(T.MONEY_BY_SIGN[P.i.sun])}` : 'Wealth is mostly built slowly: earning a little more, spending a little less, and letting time do the rest.',
        P && P.chart ? `And your Jupiter in ${P.s('jupiter').name} shows where growth comes most easily: ${lower1(sentences(ST.jupiter[P.i.jupiter], 1))}` : ''],
      advice: ['Pay yourself first: move a small amount into savings the day you get paid, before you can spend it.'],
      reflect: ['If money were not a worry, what would you do with your time?'] }), timing: ['venus', 'jupiter', 'mc'], timingWhat: 'money' },

    // Family, friends, home
    { id: 'family_children', topic: 'Children and parenting', w: 3, re: /\bmy (child|children|kids?|son|daughter)\b|parenting|as a (mother|father|mum|mom|dad|parent)/, build: P => ({
      core: [P && P.chart ? `As a parent, your Moon in ${P.s('moon').name} shapes how you care: ${lower1(sentences(ST.moon[P.i.moon], 1))}` : 'Children remember how we made them feel far longer than what we said.'],
      advice: ['Every child is their own chart. If you would like, send your child\'s first name and birthdate with yours as a family pair, and we will read how you meet.'],
      reflect: ['What did you need as a child that you can now give?'] }) },
    { id: 'family_sibling', topic: 'Brothers and sisters', w: 3, re: /\b(brother|sister|sibling)s?\b/, build: P => ({
      core: [P && P.chart ? `Your Mercury in ${P.s('mercury').name} shows how you talk to family: ${lower1(CF.TALK[P.el('mercury')])}` : 'Siblings often know our oldest buttons, because they helped install them.'],
      advice: ['Treat them like an adult you are meeting again: ask about their life now, not only the old roles. For a full reading, send both birthdates with the word family.'],
      reflect: ['What do you wish your brother or sister knew about you?'] }) },
    { id: 'family', topic: 'Parents and family', w: 2, re: /\b(mother|father|mum|mom|dad|parents?|family|in-laws?)\b/, build: P => ({
      core: [P && P.chart ? `Your Moon in ${P.s('moon').name} carries your family story: ${lower1(sentences(ST.moon[P.i.moon], 2))}` : 'Family shapes how we love, fight and rest, often more than we realise.'],
      advice: ['If there is tension, one calm conversation about the present usually helps more than ten about the past. And for a real look at the two of you, send both birthdates with the word family.'],
      reflect: ['What family pattern do you want to keep, and which one ends with you?'] }) },
    { id: 'friends', topic: 'Friends and belonging', w: 2, re: /\bfriends?\b|friendship|lonely|loneliness|fake friends|belong|fit in|social life|no one understands/, build: P => ({
      core: [P && P.chart ? `In friendship you offer ${T.LOVE_LANGUAGE[P.el('venus')].gives}, and you need friends who bring ${T.LOVE_LANGUAGE[P.el('moon')].needs}.` : 'Good friends are not the ones who never disappoint us; they are the ones who come back and repair.'],
      advice: [P && P.chart ? `You meet your people ${({ fire: 'through activity: sport, events, adventures', earth: 'through shared routines: work, classes, regular meetups', air: 'through ideas and talk: groups, courses, online communities', water: 'through closeness: small groups, faith or care communities, one-to-one time' })[P.el('sun')]}.` : 'Loneliness eases with small repeated contact: the same class, the same group, the same people, week after week.'],
      reflect: ['Who is one person you could message today, just to say you thought of them?'] }) },
    { id: 'move', topic: 'Moving and travel', w: 3, re: /\b(move|moving|relocat\w*|emigrat\w*)\b|abroad|travel|new city|another country|leave (my )?(country|town|city)/, build: P => ({
      core: [P && P.chart ? `Your Jupiter in ${P.s('jupiter').name} shows how you grow through change: ${lower1(sentences(ST.jupiter[P.i.jupiter], 1))} And your Moon in ${P.s('moon').name} shows what you need to feel at home anywhere.` : 'A move changes the scenery; the question is whether it also changes the story you want to change.'],
      advice: ['Visit first if you can, and list what you would need to feel at home there: people, work, faith, food, weather. Then decide.'],
      reflect: ['What are you hoping a new place will give you?'] }), timing: ['jupiter', 'moon', 'sun'], timingWhat: 'a move or a journey' },

    // Self and growth
    { id: 'purpose', topic: 'Purpose and life path', w: 2, re: /purpose|meaning of my life|why am i here|destiny|life path|what am i here (for|to)|my mission|soul/, build: P => ({
      core: [P && P.chart ? `Your North Node in ${P.s('nnode').name} points the way: ${lower1(sentences(ST.nnode[P.i.nnode], 2))}` : 'Purpose is less something you find and more something you build: by noticing what moves you and doing more of it.'],
      advice: [P && P.chart ? `And your Sun in ${P.s('sun').name} is the engine: ${lower1(sentences(ST.sun[P.i.sun], 1))}` : 'Notice what you would do even if no one paid you or praised you. That is a clue.'],
      reflect: ['What did you love doing at the age of ten?'] }) },
    { id: 'confidence', topic: 'Confidence and self-worth', w: 3, re: /confiden|self[- ]?esteem|self[- ]?worth|believe in myself|\bshy\b|not good enough|insecure|love myself|imposter|too much for|people (don'?t|do not) like me|unlovable|am i enough/, build: P => ({
      core: [P && P.chart ? `Your Sun in ${P.s('sun').name} is where your confidence lives: ${lower1(sentences(ST.sun[P.i.sun], 1))} You shine most when you ${({ fire: 'act first and let confidence catch up', earth: 'build skill and let results speak', air: 'share your ideas and hear them land', water: 'feel safe and are seen by people who care' })[P.el('sun')]}.` : 'Confidence is not a feeling you wait for. It is the memory of times you did something hard and survived.'],
      advice: ['Keep a small list of things you did well this week. Read it when the doubt gets loud.'],
      reflect: ['Whose voice is it that says you are not enough, and is it really yours?'] }) },
    { id: 'stress', topic: 'Stress and energy', w: 2, re: /stress|overwhelm|tired|burn ?out|exhaust|no energy|can'?t sleep|calm down|worried|worry|overthink/, build: P => ({
      core: [P && (P.chart || P.signOnly) ? `For a ${P.s('sun').name}: ${T.WELLBEING[P.i.sun]}` : 'Stress shrinks when the body feels safe: sleep, food, movement, daylight and kind people.'],
      advice: [P && P.chart && P.moonSure ? `What calms you, from your Moon in ${P.s('moon').name}: ${CF.CALM[P.el('moon')]}.` : 'Pick one thing to drop this week. Rest is productive too.', 'This is reflection, not medical advice; if stress feels too big, talk to a doctor or someone you trust.'],
      reflect: ['What is one thing you can say no to this week?'] }) },
    { id: 'strengths', topic: 'Strengths and challenges', w: 2, re: /strength|talent|gift|good at|weakness|flaw|personality|who am i|what am i like|describe me/, build: P => ({
      core: [P && P.chart ? `Your gift: ${lower1(C.ELEMENTS[P.el('sun')].text)} With Sun in ${P.s('sun').name} and Moon in ${P.s('moon').name}, people meet ${lower1(CN.SIGNS[P.i.sun].energy).replace(/\.$/, '')}.` : P && P.signOnly ? `As a ${P.s('sun').name}: ${lower1(CN.SIGNS[P.i.sun].energy)}` : 'Your strengths are usually the things you find so easy that you forget they are special.'],
      advice: [P && P.chart ? `Your growth edge, from Saturn in ${P.s('saturn').name}: ${lower1(sentences(ST.saturn[P.i.saturn], 1))}` : 'Ask three people who know you well what they come to you for. You will hear your strengths.'],
      reflect: ['What would you do more of if you trusted your strengths?'] }) },
    { id: 'decision', topic: 'A decision', w: 1, re: /should i\b|\bdecid|decision|choose between|which (one|option|path)|or should|crossroads|stay or (go|leave)/, build: P => ({
      core: ['We do not make decisions for anyone; we help you see how you decide.',
        P && P.chart ? `With a ${P.s('sun').mode} Sun in ${P.s('sun').name}, ${({ cardinal: 'you decide best by starting: take one small step and see how it feels', fixed: 'you decide best with time: sleep on it, then trust what still feels solid', mutable: 'you decide best by trying options out: talk it through, test it, then commit' })[P.s('sun').mode]}. ${({ fire: 'Your gut usually knows first.', earth: 'Write the practical pros and cons; your clarity lives on paper.', air: 'Say both options out loud to someone; you will hear which one you lean towards.', water: 'Notice which option feels like relief. That is your answer talking.' })[P.el('sun')]}` : 'Try this: imagine you have already chosen one option. Notice whether you feel relief or disappointment. Then do the same with the other.'],
      advice: ['Ask yourself which choice the person you want to become would make.'],
      reflect: ['A year from now, which choice would you be proud of?'] }) },
    { id: 'luck', topic: 'Luck', w: 3, re: /\bluck(y)?\b|fortune|lucky (day|colou?r|number)|colou?r (should|to wear|for)/, build: P => {
      const s = P && (P.chart || P.signOnly) ? { ...P.s('sun'), ruler: TRAD_RULER[P.i.sun] } : null;
      const col = { fire: 'red, orange and gold', earth: 'green, brown and cream', air: 'yellow, sky blue and silver', water: 'deep blue, sea green and silver' };
      return {
        core: [s ? `Traditionally, a ${s.name} is ruled by ${upper1(s.ruler)}, so your lucky day is ${RH.DAYS[s.ruler] ? RH.DAYS[s.ruler].day : 'the day you begin'}: a good day for ${lower1(RH.DAYS[s.ruler] ? RH.DAYS[s.ruler].use : 'new starts')} Your element colours are ${col[s.element]}.` : 'Traditionally, each sign has a lucky day and colour. Drop your birthdate and we will tell you yours.'],
        advice: ['And remember, luck loves preparation: the more often you show up, the more often you are there when it arrives.'],
        reflect: ['Where would you take a chance this week if you felt lucky?'] }; } },
    { id: 'spiritual', topic: 'Spirit and intuition', w: 2, re: /spiritual|intuition|psychic|universe|manifest|\bsigns from\b|\bfaith\b|\bpray|\bangel|energy/, build: P => ({
      core: [P && P.chart ? `Your Neptune and Moon speak to your inner life. With your Moon in ${P.s('moon').name}, your intuition speaks through ${({ fire: 'sudden certainty, a gut yes or no', earth: 'your body: tension, ease, sleep', air: 'ideas that keep coming back', water: 'feelings and dreams' })[P.el('moon')]}.` : 'Intuition is often the quiet voice that is calm, not the loud one that is afraid.'],
      advice: ['Give it space: a few minutes of quiet each day, a walk without your phone, writing down your dreams.'],
      reflect: ['When did your intuition last turn out to be right?'] }) },
    { id: 'happiness', topic: 'Happiness and peace', w: 1, re: /happy|happiness|\bjoy\b|\bpeace\b|content/, build: P => ({
      core: [P && P.chart ? `For you, joy comes through ${({ fire: 'adventure, play and doing what excites you', earth: 'comfort, nature and building something real', air: 'people, ideas and freedom', water: 'closeness, creativity and feeling understood' })[P.el('moon')]}, from your Moon in ${P.s('moon').name}.` : 'Happiness is usually built from small, repeated good things more than from big events.'],
      advice: ['Notice three good moments a day, however small. It trains the mind to see them.'],
      reflect: ['When did you last feel truly at peace, and what was around you?'] }) },
    { id: 'year', topic: 'The year ahead', w: 2, re: /this year|next year|20[2-3]\d|coming (year|months)|future (hold|bring)|what is coming|year ahead|new year|what does my future|(a )?good year|my year/, build: P => ({
      core: [P && P.chart ? 'Let us look at the year ahead through the two big teachers, Jupiter, which opens doors, and Saturn, which asks for structure.' : 'For the year ahead, we need your birthdate, so we can see what the planets are doing to your chart.'],
      advice: P && P.chart ? [] : ['In the meantime: name one thing you want to grow this year, and one thing you want to let go of.'],
      reflect: ['What would make this the year you look back on with pride?'] }), timing: ['sun', 'moon', 'venus', 'mars', 'mercury', 'mc', 'asc'], timingWhat: 'growth', alwaysTiming: true },
  ];

  // Two signs named: compatibility, no chart needed.
  function signCompat(a, b) {
    const A = E.SIGNS[a], B = E.SIGNS[b];
    const pair = root.KIReadings && root.KIReadings.elementPair ? root.KIReadings.elementPair(A.element, B.element) : '';
    return { id: 'signs', topic: `${A.name} and ${B.name}`, lines: {
      open: [`${A.name} and ${B.name}: ${A.element} meets ${B.element}.`],
      core: [pair, `${A.name} is drawn to ${lower1(CN.SIGNS[a].attracted).replace(/\.$/, '')}. ${B.name} is drawn to ${lower1(CN.SIGNS[b].attracted).replace(/\.$/, '')}.`],
      advice: ['But Sun signs are only the headline. Two people are a whole chart each, so for the real story, send both names and birthdates for a pair reading.'],
      reflect: [`${A.name} and ${B.name} in the chat, tell us: does this match your experience?`] } };
  }
  function signAbout(i) {
    const s = E.SIGNS[i];
    return { id: 'sign', topic: `The ${s.name} story`, lines: {
      open: [`${s.name}: ${an(s.element)} sign, ${s.mode}, ruled by ${upper1(s.ruler)}.`],
      core: [sentences(ST.sun[i], 2), `The vibe a ${s.name} walks in with: ${lower1(CN.SIGNS[i].energy)}`],
      advice: [`In love, a ${s.name} is drawn to ${lower1(CN.SIGNS[i].attracted).replace(/\.$/, '')}. At work, think ${CR.SIGN_CAREER[i].roles.slice(0, 3).join(', ')}.`],
      reflect: [`${s.name}s in the chat, say hello. Does that sound like you?`] } };
  }

  function classify(q) {
    let best = null, score = 0;
    for (const it of Q) {
      const m = q.match(new RegExp(it.re.source, 'g'));
      const s = m ? m.reduce((a, x) => a + x.length, 0) * it.w : 0;
      if (s > score) { best = it; score = s; }
    }
    return best;
  }

  function answer(question, opts = {}) {
    const q = String(question || '').toLowerCase().replace(/[’]/g, "'"), name = opts.name || '', r = opts.r || Math.random;
    const safe = safetyAnswer(q, name);
    if (safe) return { ...safe, kind: 'safety' };
    const kind = kindOf(q), named = signsIn(q);
    if (named.length >= 2 && /compat|match|together|get along|good with|\band\b|\bwith\b|\bvs\b/.test(q)) return { ...signCompat(named[0], named[1]), kind };
    const it = classify(q);
    if (named.length === 1 && (!it || /\b(what|like|mean|traits?|about)\b/.test(q) && it.w <= 2) && !/\b(i|my|me)\b/.test(q.replace(/\b(a|an) \w+ like\b/, ''))) return { ...signAbout(named[0]), kind };
    const P = profile(opts.c, !opts.c && named.length ? named[0] : null);
    if (P) P.q = q;
    const you = name ? `${name}, ` : '';
    if (!it) {
      // Not recognised: answer through the person's core story, and be honest about it.
      return { id: 'general', topic: 'A personal question', kind, lines: {
        open: [`${you}that is a very personal question, and we will not pretend a chart answers everything. Here is how your story would approach it.`],
        core: [P && P.chart ? `Your Sun in ${P.s('sun').name} and Moon in ${P.s('moon').name}: ${lower1(T.WORK_STYLE[P.el('sun')])}` : P && P.signOnly ? `As a ${P.s('sun').name}: ${lower1(CN.SIGNS[P.i.sun].energy)}` : 'When a question has no easy answer, it usually means it is asking you to know yourself a little better first.'],
        advice: [P && P.chart ? `And your North Node in ${P.s('nnode').name} reminds you where growth lies: ${lower1(sentences(ST.nnode[P.i.nnode], 1))}` : 'Try asking it a little differently: what do I want, what am I afraid of, and what is one step I could take?'],
        reflect: ['What answer are you secretly hoping to hear?'] } };
    }
    const b = it.build(P) || {};
    const lines = { open: [], core: (b.core || []).filter(Boolean), advice: (b.advice || []).filter(Boolean), reflect: (b.reflect || []).filter(Boolean) };
    // How it was asked.
    const other = ABOUT_OTHER.test(q) && !/^love_other|love_cheat/.test(it.id);
    if (kind === 'will' && !/death|gamble|health|legal/.test(it.id)) lines.open.push(pick(r, [`${you}we do not hand out yes or no answers here; a chart shows conditions, not a verdict. So let us look at what makes a yes more likely.`, `${you}the honest answer to a will I question is: that depends on what you do next. Here is what your story is leaning towards.`]));
    else if (kind === 'should' && it.id !== 'decision') lines.open.push(`${you}we will not decide for you, but we can show you how this choice fits your nature.`);
    else lines.open.push(pick(r, [`${you}this is a question about ${it.topic.toLowerCase()}.`, `${you}let us look at ${it.topic.toLowerCase()}.`]));
    if (other) lines.open.push('One thing first: we cannot read another person from your birthdate, so we will read you, and how you can see this more clearly.');
    if (P && P.signOnly) lines.open.push(`We are reading this from the ${P.s('sun').name} Sun you mentioned. With your full birthdate, it gets much more personal.`);
    // Timing comes from real planetary contacts and is kept apart, so other wording never replaces it.
    lines.timing = it.timing && (kind === 'when' || it.alwaysTiming) ? timingLines(P, opts.c, it.timing, it.timingWhat, opts.now) : [];
    return { id: it.id, topic: it.topic, kind, lines };
  }

  const isCrisis = q => CRISIS.test(String(q || '').toLowerCase()) || ABUSE.test(String(q || '').toLowerCase());
  root.KIAnswers = { answer, classify: q => { const it = classify(String(q).toLowerCase()); return it ? it.id : null; }, kindOf, isCrisis, QUESTION_TYPES: Q.length + 4 };
})(typeof window !== 'undefined' ? window : globalThis);
