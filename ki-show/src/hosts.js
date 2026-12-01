/*
 * The two KI co-hosts: layered SVG portraits (an African woman and an African man) with
 * breathing, head movement, natural blinking, eye movement, expressive brows and lip sync
 * driven by spoken words. One animation loop drives every host on the page.
 */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const f = n => Math.round(n * 10) / 10;

  // Proportions shared by both faces (viewBox 400 x 520).
  const EYE = { y: 258, lx: 162, rx: 238, w: 23, top: 245, bottom: 266 };

  const LOOKS = {
    lady: {
      skin: ['#B07650', '#8E5A3B', '#5F3824'], lip: ['#7A3530', '#5A2421'], cheek: '#C0715A', iris: ['#5A3420', '#24130A'],
      face: 'M200,146 C256,146 290,186 291,244 C292,294 279,334 257,364 C239,389 221,402 200,404 C179,402 161,389 143,364 C121,334 108,294 109,244 C110,186 144,146 200,146 Z',
      mouthY: 354, mouthW: 31, browY: 232, browThick: 5, noseW: 22
    },
    guy: {
      skin: ['#8A5A3A', '#6A4129', '#40261A'], lip: ['#5C3027', '#3E1E18'], cheek: '#8A4A36', iris: ['#4A2A18', '#1C0E07'],
      face: 'M200,140 C262,140 298,182 299,240 C300,296 290,334 270,366 C251,394 227,408 200,410 C173,408 149,394 130,366 C110,334 100,296 101,240 C102,182 138,140 200,140 Z',
      mouthY: 358, mouthW: 33, browY: 230, browThick: 7, noseW: 27
    }
  };

  // ---------- drawing ----------
  function defs(id, L, kind) {
    const k = kind === 'lady';
    return `<defs>
      <radialGradient id="${id}-skin" cx="46%" cy="38%" r="70%"><stop offset="0" stop-color="${L.skin[0]}"/><stop offset=".55" stop-color="${L.skin[1]}"/><stop offset="1" stop-color="${L.skin[2]}"/></radialGradient>
      <linearGradient id="${id}-neck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.skin[2]}"/><stop offset=".35" stop-color="${L.skin[1]}"/><stop offset="1" stop-color="${L.skin[1]}"/></linearGradient>
      <radialGradient id="${id}-iris" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="${L.iris[0]}"/><stop offset=".7" stop-color="${L.iris[1]}"/><stop offset="1" stop-color="#0d0603"/></radialGradient>
      <radialGradient id="${id}-sclera" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#FBF6EF"/><stop offset="1" stop-color="#D9CBBE"/></radialGradient>
      <linearGradient id="${id}-lip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.lip[0]}"/><stop offset="1" stop-color="${L.lip[1]}"/></linearGradient>
      <radialGradient id="${id}-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <filter id="${id}-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
      <filter id="${id}-softer" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
      <clipPath id="${id}-faceclip"><path d="${L.face}"/></clipPath>
      ${k ? `
      <pattern id="${id}-ankara" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
        <rect width="44" height="44" fill="#C8461E"/>
        <circle cx="22" cy="22" r="13" fill="#F2B233"/><circle cx="22" cy="22" r="8" fill="#0F6E6A"/><circle cx="22" cy="22" r="3.4" fill="#F7E7C6"/>
        <path d="M0 0 L11 11 M44 0 L33 11 M0 44 L11 33 M44 44 L33 33" stroke="#0F6E6A" stroke-width="5"/>
        <circle cx="0" cy="0" r="5" fill="#F7E7C6"/><circle cx="44" cy="0" r="5" fill="#F7E7C6"/><circle cx="0" cy="44" r="5" fill="#F7E7C6"/><circle cx="44" cy="44" r="5" fill="#F7E7C6"/>
      </pattern>
      <linearGradient id="${id}-wrapshade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
      <linearGradient id="${id}-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE9A8"/><stop offset=".45" stop-color="#D9A333"/><stop offset="1" stop-color="#8A5E12"/></linearGradient>` : `
      <pattern id="${id}-hairtex" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#16100c"/><circle cx="2" cy="2" r="1.5" fill="#2b2019"/><circle cx="5.5" cy="5" r="1.2" fill="#0b0705"/></pattern>
      <pattern id="${id}-beardtex" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#140d09"/><circle cx="1.5" cy="1.5" r="1.1" fill="#2a1d15"/><circle cx="4" cy="3.8" r=".9" fill="#070403"/></pattern>
      <pattern id="${id}-kente" width="60" height="24" patternUnits="userSpaceOnUse">
        <rect width="60" height="24" fill="#E0A21B"/><rect y="0" width="60" height="5" fill="#0C6B3A"/><rect y="12" width="60" height="4" fill="#B3261E"/><rect y="19" width="60" height="5" fill="#111"/>
        <rect x="0" y="5" width="12" height="7" fill="#111"/><rect x="30" y="5" width="12" height="7" fill="#0C6B3A"/><rect x="15" y="16" width="10" height="3" fill="#0C6B3A"/><rect x="45" y="16" width="10" height="3" fill="#B3261E"/>
      </pattern>
      <linearGradient id="${id}-shirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E2C3F"/><stop offset="1" stop-color="#121B28"/></linearGradient>`}
    </defs>`;
  }

  function eye(id, cx, side, kind) {
    const w = EYE.w, t = EYE.top, b = EYE.bottom, y = EYE.y;
    const outer = cx + side * w, inner = cx - side * w;
    const shape = `M${inner},${y} Q${f(cx - side * 10)},${t - 1} ${cx},${t} Q${f(cx + side * 13)},${t} ${outer},${y - 2} Q${f(cx + side * 11)},${b} ${cx},${b} Q${f(cx - side * 11)},${b} ${inner},${y} Z`;
    const lady = kind === 'lady';
    return `<g class="eye" data-side="${side}">
      <clipPath id="${id}-eye${side}"><path d="${shape}"/></clipPath>
      <path d="M${inner - 3},${y + 1} Q${cx},${t - 16} ${outer + 4},${y - 4}" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="5" filter="url(#${id}-softer)"/>
      ${lady ? `<path d="M${inner},${y - 4} Q${cx},${t - 14} ${outer + 3},${y - 6} Q${cx},${t - 4} ${inner},${y - 4} Z" fill="#6B3A2A" opacity=".55" filter="url(#${id}-softer)"/>` : ''}
      <path d="${shape}" fill="url(#${id}-sclera)"/>
      <g clip-path="url(#${id}-eye${side})">
        <g class="iris"><circle cx="${cx}" cy="${y}" r="9.4" fill="url(#${id}-iris)"/><circle cx="${cx}" cy="${y}" r="9.4" fill="none" stroke="#0b0603" stroke-opacity=".6" stroke-width="1.2"/>
          <circle cx="${cx}" cy="${y}" r="4" fill="#060302"/><circle cx="${cx + 3.2}" cy="${y - 3.4}" r="2.2" fill="#fff" opacity=".95"/><circle cx="${cx - 2.6}" cy="${y + 2.8}" r="1" fill="#fff" opacity=".6"/></g>
        <path d="M${inner},${y} Q${cx},${t - 4} ${outer},${y - 2} L${outer},${t - 6} L${inner},${t - 6} Z" fill="#000" opacity=".22"/>
      </g>
      <path class="lid" fill="url(#${id}-skin)" d=""/>
      <path class="lash" fill="none" stroke="#120a06" stroke-width="${lady ? 2.8 : 2.2}" stroke-linecap="round" d=""/>
      ${lady ? `<path d="M${outer - side * 2},${y - 3} q${side * 7},-3 ${side * 10},-8" stroke="#120a06" stroke-width="2.2" fill="none" stroke-linecap="round"/>` : ''}
      <path d="M${inner + side * 3},${y + 3} Q${cx},${b + 2.5} ${outer - side * 2},${y + 1}" fill="none" stroke="#3a2014" stroke-opacity=".45" stroke-width="1.1"/>
      <path d="M${inner - side * 2},${t - 3} Q${cx},${t - 13} ${outer + side * 2},${t - 5}" fill="none" stroke="#3a2014" stroke-opacity=".35" stroke-width="1.3"/>
    </g>`;
  }

  function brow(cx, side, L) {
    const y = L.browY, th = L.browThick, inner = cx - side * 22, outer = cx + side * 26;
    // Inner end slightly raised and the arch toward the outer third: a warm, open expression.
    return `<path class="brow" data-side="${side}" fill="#1a100a" d="M${inner},${y + 1} Q${f(cx + side * 6)},${y - 9} ${outer},${y + 4} Q${f(cx + side * 6)},${y - 9 + th} ${inner},${y + 1 + th * 0.6} Z"/>`;
  }

  function nose(L) {
    const w = L.noseW, y = 318;
    return `<g class="nose">
      <path d="M190,262 Q186,292 ${200 - w},${y - 2}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="4" filter="url(#ID-softer)"/>
      <path d="M210,262 Q214,292 ${200 + w},${y - 2}" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="4" filter="url(#ID-softer)"/>
      <ellipse cx="200" cy="${y - 4}" rx="${w * 0.55}" ry="9" fill="#fff" opacity=".1" filter="url(#ID-softer)"/>
      <path d="M${200 - w},${y} Q${200 - w - 4},${y + 10} ${200 - w * 0.45},${y + 11} Q200,${y + 16} ${200 + w * 0.45},${y + 11} Q${200 + w + 4},${y + 10} ${200 + w},${y}" fill="none" stroke="#2b160d" stroke-opacity=".55" stroke-width="2"/>
      <ellipse cx="${200 - w * 0.48}" cy="${y + 7}" rx="5" ry="3" fill="#1d0e08" opacity=".75"/><ellipse cx="${200 + w * 0.48}" cy="${y + 7}" rx="5" ry="3" fill="#1d0e08" opacity=".75"/>
    </g>`;
  }

  function ladyHair(id) {
    return {
      back: `<path d="M96,250 C82,150 140,96 205,94 C270,94 322,150 304,250 C296,214 280,190 200,186 C120,190 104,214 96,250 Z" fill="#160d08"/>`,
      front: `<g class="gele">
        <path d="M92,214 C70,150 96,58 190,34 C268,16 336,58 330,150 C328,190 312,214 300,226 C282,190 250,168 200,166 C150,168 116,190 92,214 Z" fill="url(#${id}-ankara)"/>
        <path d="M150,58 C212,8 312,20 344,86 C330,64 290,48 240,54 C210,58 178,66 150,58 Z" fill="url(#${id}-ankara)"/>
        <path d="M262,34 C300,8 352,22 352,70 C332,48 300,42 262,34 Z" fill="url(#${id}-ankara)"/>
        <path d="M92,214 C70,150 96,58 190,34 C268,16 336,58 330,150 C328,190 312,214 300,226 C282,190 250,168 200,166 C150,168 116,190 92,214 Z" fill="url(#${id}-wrapshade)"/>
        <path d="M110,170 C150,120 250,110 316,150 M104,128 C160,80 262,74 326,112 M128,82 C180,48 262,44 318,78 M210,40 C250,64 268,110 262,168" fill="none" stroke="#5a1a08" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>
        <path d="M112,176 C160,128 248,118 312,156" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>
        <path d="M120,206 C150,182 182,176 200,176 C222,176 254,184 284,208" fill="none" stroke="#160d08" stroke-width="5" stroke-linecap="round"/>
      </g>`,
      ears: `<g class="earrings">
        <path d="M108,262 C98,264 96,292 110,296 C116,284 116,270 108,262 Z" fill="url(#${id}-skin)"/><path d="M292,262 C302,264 304,292 290,296 C284,284 284,270 292,262 Z" fill="url(#${id}-skin)"/>
        <circle cx="106" cy="318" r="17" fill="none" stroke="url(#${id}-gold)" stroke-width="4.5"/><circle cx="294" cy="318" r="17" fill="none" stroke="url(#${id}-gold)" stroke-width="4.5"/>
        <circle cx="106" cy="300" r="3.2" fill="url(#${id}-gold)"/><circle cx="294" cy="300" r="3.2" fill="url(#${id}-gold)"/>
      </g>`
    };
  }

  function guyHair(id) {
    return {
      back: '',
      front: `<g class="hair">
        <path d="M101,236 C96,170 132,118 200,114 C268,118 304,170 299,236 C292,206 282,186 272,178 C246,166 222,163 200,163 C178,163 154,166 128,178 C118,186 108,206 101,236 Z" fill="url(#${id}-hairtex)"/>
        <path d="M101,236 C98,214 104,196 112,186 L112,240 Z M299,236 C302,214 296,196 288,186 L288,240 Z" fill="#1b130e" opacity=".55"/>
        <path d="M128,178 C154,166 178,163 200,163 C222,163 246,166 272,178" fill="none" stroke="#0b0705" stroke-width="2.4" opacity=".7"/>
      </g>`,
      ears: `<path d="M103,250 C88,252 86,292 104,300 C112,286 112,262 103,250 Z" fill="url(#${id}-skin)"/><path d="M297,250 C312,252 314,292 296,300 C288,286 288,262 297,250 Z" fill="url(#${id}-skin)"/>
        <path d="M100,262 C94,270 96,284 102,290" fill="none" stroke="#2b160d" stroke-opacity=".5" stroke-width="2"/><path d="M300,262 C306,270 304,284 298,290" fill="none" stroke="#2b160d" stroke-opacity=".5" stroke-width="2"/>`
    };
  }

  function beard(id) {
    return `<g class="beard">
      <path d="M118,318 C122,352 140,384 166,400 C182,410 192,412 200,412 C208,412 218,410 234,400 C260,384 278,352 282,318 C276,340 266,356 254,366 C246,372 236,375 226,378 C222,372 212,369 200,369 C188,369 178,372 174,378 C164,375 154,372 146,366 C134,356 124,340 118,318 Z" fill="url(#${id}-beardtex)" opacity=".96"/>
      <path class="moustache" d="M168,340 C176,332 190,330 200,334 C210,330 224,332 232,340 C224,342 212,340 200,343 C188,340 176,342 168,340 Z" fill="url(#${id}-beardtex)"/>
      <path d="M190,392 C194,398 206,398 210,392 L208,404 C204,406 196,406 192,404 Z" fill="url(#${id}-beardtex)"/>
    </g>`;
  }

  function body(id, kind) {
    if (kind === 'lady') return `<g class="body">
      <path d="M160,372 L160,452 C178,468 222,468 240,452 L240,372 Z" fill="url(#${id}-neck)"/>
      <ellipse cx="200" cy="404" rx="44" ry="16" fill="#000" opacity=".28" filter="url(#${id}-soft)"/>
      <path d="M26,520 C34,470 80,446 150,436 C170,470 230,470 250,436 C320,446 366,470 374,520 Z" fill="url(#${id}-ankara)"/>
      <path d="M26,520 C34,470 80,446 150,436 C170,470 230,470 250,436 C320,446 366,470 374,520 Z" fill="url(#${id}-wrapshade)" opacity=".8"/>
      <path d="M150,436 C170,470 230,470 250,436" fill="none" stroke="#5a1a08" stroke-width="4"/>
      <path d="M164,446 C180,466 220,466 236,446" fill="none" stroke="url(#${id}-gold)" stroke-width="3.5"/>
      <circle cx="200" cy="466" r="6" fill="url(#${id}-gold)"/>
    </g>`;
    return `<g class="body">
      <path d="M158,376 L158,450 C178,466 222,466 242,450 L242,376 Z" fill="url(#${id}-neck)"/>
      <ellipse cx="200" cy="410" rx="48" ry="17" fill="#000" opacity=".3" filter="url(#${id}-soft)"/>
      <path d="M18,520 C26,466 82,440 152,430 L200,470 L248,430 C318,440 374,466 382,520 Z" fill="url(#${id}-shirt)"/>
      <path d="M152,430 L172,420 L200,470 L180,476 Z M248,430 L228,420 L200,470 L220,476 Z" fill="#253751"/>
      <path d="M40,520 C52,476 96,452 150,440 L176,520 Z" fill="url(#${id}-kente)"/><path d="M360,520 C348,476 304,452 250,440 L224,520 Z" fill="url(#${id}-kente)"/>
      <path d="M40,520 C52,476 96,452 150,440 L176,520 Z M360,520 C348,476 304,452 250,440 L224,520 Z" fill="#000" opacity=".18"/>
    </g>`;
  }

  function svgFor(id, kind) {
    const L = LOOKS[kind], hair = kind === 'lady' ? ladyHair(id) : guyHair(id);
    return `<svg class="host-svg" viewBox="0 0 400 520" role="img" aria-label="${kind === 'lady' ? 'KI co-host, a woman' : 'KI co-host, a man'}">
      ${defs(id, L, kind)}
      <ellipse cx="200" cy="250" rx="190" ry="210" fill="url(#${id}-glow)"/>
      <g class="torso">${body(id, kind)}</g>
      <g class="head">
        ${hair.back}
        <g class="ears">${hair.ears}</g>
        <path d="${L.face}" fill="url(#${id}-skin)"/>
        <g clip-path="url(#${id}-faceclip)">
          <ellipse cx="200" cy="196" rx="62" ry="30" fill="#fff" opacity=".1" filter="url(#${id}-soft)"/>
          <ellipse cx="150" cy="300" rx="28" ry="18" fill="${L.cheek}" opacity=".28" filter="url(#${id}-soft)"/>
          <ellipse cx="250" cy="300" rx="28" ry="18" fill="${L.cheek}" opacity=".28" filter="url(#${id}-soft)"/>
          <ellipse cx="146" cy="284" rx="22" ry="10" fill="#fff" opacity=".1" filter="url(#${id}-soft)"/>
          <ellipse cx="254" cy="284" rx="22" ry="10" fill="#fff" opacity=".1" filter="url(#${id}-soft)"/>
          <path d="M108,250 C120,330 160,392 200,404 C240,392 280,330 292,250 L300,420 L100,420 Z" fill="#000" opacity=".16" filter="url(#${id}-soft)"/>
        </g>
        ${eye(id, EYE.lx, -1, kind)}${eye(id, EYE.rx, 1, kind)}
        <g class="brows">${brow(EYE.lx, -1, L)}${brow(EYE.rx, 1, L)}</g>
        ${nose(L).replace(/ID-/g, id + '-')}
        <g class="mouth">
          <path class="m-inner" fill="#2a0e0b"/>
          <path class="m-teeth" fill="#F4EEE6"/>
          <path class="m-tongue" fill="#9A4040" opacity=".85"/>
          <path class="m-upper" fill="url(#${id}-lip)"/>
          <path class="m-lower" fill="url(#${id}-lip)"/>
          <path class="m-shine" fill="#fff" opacity="${kind === 'lady' ? 0.32 : 0.12}"/>
        </g>
        ${kind === 'guy' ? beard(id) : ''}
        ${hair.front}
      </g>
    </svg>`;
  }

  // ---------- animation ----------
  const hosts = [];
  let counter = 0;

  // Mouth shape from the letters of a word: [openness, width, roundness].
  function visemes(word) {
    const w = String(word).toLowerCase().replace(/[^a-z']/g, '');
    const out = [];
    if (/^[mbp]/.test(w)) out.push([0.02, 0.95, 0]);
    for (const ch of w) {
      if ('a'.includes(ch)) out.push([0.85, 1.06, 0.05]);
      else if ('ei'.includes(ch)) out.push([0.46, 1.12, 0]);
      else if ('ou'.includes(ch)) out.push([0.62, 0.84, 0.85]);
      else if ('y'.includes(ch) && out.length === 0) out.push([0.4, 1.08, 0]);
      else if ('fv'.includes(ch)) out.push([0.16, 1.0, 0]);
      else if ('w'.includes(ch)) out.push([0.3, 0.8, 0.9]);
    }
    if (!out.length) out.push([0.35, 1, 0.2]);
    return out.slice(0, 6);
  }

  function create(container, kind, opts = {}) {
    const id = `ki${++counter}`;
    container.innerHTML = svgFor(id, kind);
    const svg = container.querySelector('svg');
    const L = LOOKS[kind];
    const q = s => svg.querySelector(s);
    const h = {
      kind, container, svg, L,
      torso: q('.torso'), head: q('.head'), brows: [...svg.querySelectorAll('.brow')],
      irises: [...svg.querySelectorAll('.iris')], lids: [...svg.querySelectorAll('.lid')], lashes: [...svg.querySelectorAll('.lash')],
      m: { inner: q('.m-inner'), teeth: q('.m-teeth'), tongue: q('.m-tongue'), upper: q('.m-upper'), lower: q('.m-lower'), shine: q('.m-shine') },
      speaking: false, lastWord: 0, mouth: { o: 0, k: 1, r: 0 }, target: { o: 0, k: 1, r: 0 }, schedule: [],
      blink: { next: performance.now() + 1500 + Math.random() * 3000, phase: 0, start: 0, double: false },
      look: { x: 0, y: 0, tx: 0, ty: 0, next: 0 }, browLift: 0, browTarget: 0, nod: 0, smile: opts.smile ?? 0.35,
      seed: Math.random() * 100, rate: 1
    };
    // Public controls.
    h.setSpeaking = on => { h.speaking = on; container.classList.toggle('is-speaking', on); if (!on) { h.schedule = []; h.target = { o: 0, k: 1, r: 0 }; } };
    h.setRate = r => { h.rate = r || 1; };
    h.word = word => {
      const now = performance.now();
      h.lastWord = now;
      const vs = visemes(word);
      const dur = Math.max(160, Math.min(620, String(word).length * 62)) / h.rate;
      h.schedule = vs.map((v, i) => ({ at: now + (i * dur) / vs.length, o: v[0], k: v[1], r: v[2] }));
      h.schedule.push({ at: now + dur, o: 0.08, k: 1, r: 0 });
      if (/[?!]$/.test(word) || (word.length > 7 && Math.random() < 0.25)) h.browTarget = 1;
      h.nod = Math.min(1, h.nod + 0.35);
    };
    h.react = type => { if (type === 'raise') h.browTarget = 1; if (type === 'smile') h.smile = 0.7; };
    hosts.push(h);
    draw(h, performance.now());
    return h;
  }

  function mouthPaths(h, o, k, r, s) {
    const cx = 200, cy = h.L.mouthY, hw = h.L.mouthW * k * (1 - 0.24 * r);
    const corner = cy - s * 5 + o * 1.5;
    const gapTop = cy - o * 3.2, gapBot = cy + o * 17 * (1 + 0.18 * r);
    const lx = cx - hw, rx = cx + hw;
    const lipT = h.kind === 'lady' ? 10 : 7, lipB = h.kind === 'lady' ? 13 : 10;
    const upper = `M${f(lx)},${f(corner)} C${f(cx - hw * 0.62)},${f(cy - lipT * 0.8)} ${f(cx - hw * 0.28)},${f(cy - lipT * 1.15)} ${cx},${f(cy - lipT * 0.72)} C${f(cx + hw * 0.28)},${f(cy - lipT * 1.15)} ${f(cx + hw * 0.62)},${f(cy - lipT * 0.8)} ${f(rx)},${f(corner)} C${f(cx + hw * 0.5)},${f(gapTop + 2.4)} ${f(cx - hw * 0.5)},${f(gapTop + 2.4)} ${f(lx)},${f(corner)} Z`;
    const inner = `M${f(lx + 2)},${f(corner)} C${f(cx - hw * 0.5)},${f(gapTop + 2)} ${f(cx + hw * 0.5)},${f(gapTop + 2)} ${f(rx - 2)},${f(corner)} C${f(cx + hw * 0.55)},${f(gapBot + 1)} ${f(cx - hw * 0.55)},${f(gapBot + 1)} ${f(lx + 2)},${f(corner)} Z`;
    const lower = `M${f(lx)},${f(corner)} C${f(cx - hw * 0.55)},${f(gapBot + 1.2)} ${f(cx + hw * 0.55)},${f(gapBot + 1.2)} ${f(rx)},${f(corner)} C${f(cx + hw * 0.62)},${f(gapBot + lipB + 2)} ${f(cx - hw * 0.62)},${f(gapBot + lipB + 2)} ${f(lx)},${f(corner)} Z`;
    const tH = Math.min(6, o * 9);
    const teeth = o > 0.12 ? `M${f(cx - hw * 0.62)},${f(gapTop + 1)} L${f(cx + hw * 0.62)},${f(gapTop + 1)} L${f(cx + hw * 0.55)},${f(gapTop + 1 + tH)} Q${cx},${f(gapTop + 2.6 + tH)} ${f(cx - hw * 0.55)},${f(gapTop + 1 + tH)} Z` : '';
    const tongue = o > 0.3 ? `M${f(cx - hw * 0.5)},${f(gapBot)} Q${cx},${f(gapBot - o * 9)} ${f(cx + hw * 0.5)},${f(gapBot)} Z` : '';
    const shine = `M${f(cx - hw * 0.4)},${f(gapBot + lipB * 0.45)} Q${cx},${f(gapBot + lipB * 0.25)} ${f(cx + hw * 0.32)},${f(gapBot + lipB * 0.45)} Q${cx},${f(gapBot + lipB * 0.62)} ${f(cx - hw * 0.4)},${f(gapBot + lipB * 0.45)} Z`;
    return { upper, inner, lower, teeth, tongue, shine };
  }

  function lidPaths(h, side, closed) {
    const cx = side < 0 ? EYE.lx : EYE.rx, w = EYE.w, y = EYE.y;
    const outer = cx + side * w, inner = cx - side * w;
    const top = EYE.top + (EYE.bottom - EYE.top + 1) * closed;      // lid edge moves down to the lower lash line
    const edge = `M${inner},${y} Q${f(cx - side * 10)},${f(top - 1 + closed * 3)} ${cx},${f(top)} Q${f(cx + side * 13)},${f(top)} ${outer},${y - 2}`;
    return { lid: `${edge} L${outer + side * 4},${EYE.top - 12} L${inner - side * 4},${EYE.top - 12} Z`, lash: edge };
  }

  function draw(h, now) {
    const t = now / 1000 + h.seed;
    // Breathing and gentle head movement.
    const breath = Math.sin(t * Math.PI * 2 / 4.4);
    h.torso.setAttribute('transform', `translate(0 ${f(-breath * 1.6)}) scale(1 ${1 + breath * 0.006})`);
    h.nod *= 0.92;
    const sway = Math.sin(t * 0.37) * 1.4 + Math.sin(t * 0.91) * 0.6 + (h.speaking ? Math.sin(t * 2.3) * 0.8 : 0);
    const tilt = -breath * 1.4 + h.nod * 3.2 + (h.speaking ? Math.sin(t * 1.7) * 1.2 : 0);
    h.head.setAttribute('transform', `translate(${f(Math.sin(t * 0.53) * 1.5)} ${f(tilt)}) rotate(${f(sway)} 200 400)`);

    // Blinking (with the occasional double blink).
    const b = h.blink; let closed = 0;
    if (!b.phase && now > b.next) { b.phase = 1; b.start = now; }
    if (b.phase) {
      const p = (now - b.start) / 150;
      closed = p < 0.5 ? p * 2 : Math.max(0, 2 - p * 2);
      if (p >= 1) {
        b.phase = 0;
        if (!b.double && Math.random() < 0.18) { b.double = true; b.next = now + 120; }
        else { b.double = false; b.next = now + 2200 + Math.random() * 4200; }
      }
    }
    const rest = 0.08 + (h.speaking ? 0 : 0.04 * (1 + Math.sin(t * 0.7)));
    const lidClose = Math.max(rest, closed);
    [-1, 1].forEach((side, i) => { const p = lidPaths(h, side, lidClose); h.lids[i].setAttribute('d', p.lid); h.lashes[i].setAttribute('d', p.lash); });

    // Eye movement: small glances, mostly to camera while speaking.
    const lk = h.look;
    if (now > lk.next) { lk.tx = h.speaking ? (Math.random() - 0.5) * 2.2 : (Math.random() - 0.5) * 5; lk.ty = (Math.random() - 0.5) * (h.speaking ? 1.2 : 2.6); lk.next = now + 900 + Math.random() * 2400; }
    lk.x += (lk.tx - lk.x) * 0.25; lk.y += (lk.ty - lk.y) * 0.25;
    h.irises.forEach(el => el.setAttribute('transform', `translate(${f(lk.x)} ${f(lk.y + lidClose * 2)})`));

    // Brows: lift on questions and emphasis, relax back.
    h.browLift += (h.browTarget - h.browLift) * 0.18; h.browTarget *= 0.93;
    const browIdle = Math.sin(t * 0.8) * 0.4;
    h.brows.forEach((el, i) => el.setAttribute('transform', `translate(0 ${f(-h.browLift * 5 - browIdle + closed * 1.5)}) rotate(${f((i ? -1 : 1) * h.browLift * 2)} ${i ? EYE.rx : EYE.lx} ${h.L.browY})`));

    // Mouth: scheduled visemes from spoken words, babble if a voice gives no word events.
    while (h.schedule.length && h.schedule[0].at <= now) { const s = h.schedule.shift(); h.target = { o: s.o, k: s.k, r: s.r }; }
    if (h.speaking && now - h.lastWord > 420 && !h.schedule.length) {
      const n = Math.abs(Math.sin(t * 8.7) * Math.sin(t * 3.1 + 1));
      h.target = { o: 0.12 + n * 0.55, k: 1 + Math.sin(t * 2) * 0.06, r: Math.max(0, Math.sin(t * 1.3)) * 0.4 };
    } else if (!h.speaking && !h.schedule.length) h.target = { o: 0, k: 1, r: 0 };
    const m = h.mouth, sp = 0.38;
    m.o += (h.target.o - m.o) * sp; m.k += (h.target.k - m.k) * sp; m.r += (h.target.r - m.r) * sp;
    h.smile += ((h.speaking ? 0.35 : 0.6) - h.smile) * 0.02;
    const mp = mouthPaths(h, Math.max(0, m.o), m.k, m.r, h.smile);
    h.m.upper.setAttribute('d', mp.upper); h.m.lower.setAttribute('d', mp.lower); h.m.inner.setAttribute('d', mp.inner);
    h.m.teeth.setAttribute('d', mp.teeth); h.m.tongue.setAttribute('d', mp.tongue); h.m.shine.setAttribute('d', mp.shine);
  }

  let running = false;
  function loop(now) {
    hosts.forEach(h => { if (h.container.isConnected) draw(h, now); });
    requestAnimationFrame(loop);
  }
  function start() { if (!running) { running = true; requestAnimationFrame(loop); } }

  root.KIHosts = { create, start, visemes };
})(typeof window !== 'undefined' ? window : globalThis);
