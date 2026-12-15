/*
 * The KI co-hosts: layered SVG portraits of a cast of characters (African, British and Asian
 * women and men) with
 * breathing, head movement, natural blinking, eye movement, expressive brows and lip sync
 * driven by spoken words. One animation loop drives every host on the page.
 */
(function (root) {
  'use strict';
  const f = n => Math.round(n * 10) / 10;

  // Proportions shared by every face (viewBox 400 x 520).
  const EYE = { y: 258, lx: 162, rx: 238, w: 23, top: 245, bottom: 266 };
  const FACE_F = 'M200,146 C256,146 290,186 291,244 C292,294 279,334 257,364 C239,389 221,402 200,404 C179,402 161,389 143,364 C121,334 108,294 109,244 C110,186 144,146 200,146 Z';
  const FACE_M = 'M200,140 C262,140 298,182 299,240 C300,296 290,334 270,366 C251,394 227,408 200,410 C173,408 149,394 130,366 C110,334 100,296 101,240 C102,182 138,140 200,140 Z';
  const gold = id => `<linearGradient id="${id}-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE9A8"/><stop offset=".45" stop-color="#D9A333"/><stop offset="1" stop-color="#8A5E12"/></linearGradient>`;
  const hairGrad = (id, c) => `<linearGradient id="${id}-hair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[2]}"/><stop offset=".45" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>`;
  const texture = (id, name, base, a, b) => `<pattern id="${id}-${name}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="${base}"/><circle cx="1.6" cy="1.6" r="1.2" fill="${a}"/><circle cx="4.6" cy="4.4" r="1" fill="${b}"/></pattern>`;
  const earsPlain = id => `<path d="M103,250 C88,252 86,292 104,300 C112,286 112,262 103,250 Z" fill="url(#${id}-skin)"/><path d="M297,250 C312,252 314,292 296,300 C288,286 288,262 297,250 Z" fill="url(#${id}-skin)"/>
        <path d="M100,262 C94,270 96,284 102,290" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2"/><path d="M300,262 C306,270 304,284 298,290" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2"/>`;
  const neck = (id, f) => `<path d="M160,372 L160,452 C178,468 222,468 240,452 L240,372 Z" fill="url(#${id}-neck)"/><ellipse cx="200" cy="${f ? 404 : 410}" rx="${f ? 44 : 48}" ry="16" fill="#000" opacity=".28" filter="url(#${id}-soft)"/>`;

  // The cast. Each character brings its own skin, eyes, brows, lips, hair, clothes and accessories.
  const CHARACTERS = {
    amara: {
      name: 'Amara', label: 'African woman', gender: 'f', face: FACE_F,
      skin: ['#B07650', '#8E5A3B', '#5F3824'], lip: ['#7A3530', '#5A2421'], cheek: '#C0715A', iris: ['#5A3420', '#24130A'],
      mouthY: 354, mouthW: 31, lipT: 10, lipB: 13, shine: 0.32, browY: 232, browThick: 5, brow: '#1a100a', noseW: 22,
      liner: '#6B3A2A', lash: '#120a06', line: '#2b160d', nostril: '#1d0e08', eyeLine: '#3a2014',
      defs: id => `
        <pattern id="${id}-ankara" width="44" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
          <rect width="44" height="44" fill="#C8461E"/>
          <circle cx="22" cy="22" r="13" fill="#F2B233"/><circle cx="22" cy="22" r="8" fill="#0F6E6A"/><circle cx="22" cy="22" r="3.4" fill="#F7E7C6"/>
          <path d="M0 0 L11 11 M44 0 L33 11 M0 44 L11 33 M44 44 L33 33" stroke="#0F6E6A" stroke-width="5"/>
          <circle cx="0" cy="0" r="5" fill="#F7E7C6"/><circle cx="44" cy="0" r="5" fill="#F7E7C6"/><circle cx="0" cy="44" r="5" fill="#F7E7C6"/><circle cx="44" cy="44" r="5" fill="#F7E7C6"/>
        </pattern>
        <linearGradient id="${id}-wrapshade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>${gold(id)}`,
      hair: id => ({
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
      }),
      body: id => `${neck(id, true)}
        <path d="M26,520 C34,470 80,446 150,436 C170,470 230,470 250,436 C320,446 366,470 374,520 Z" fill="url(#${id}-ankara)"/>
        <path d="M26,520 C34,470 80,446 150,436 C170,470 230,470 250,436 C320,446 366,470 374,520 Z" fill="url(#${id}-wrapshade)" opacity=".8"/>
        <path d="M150,436 C170,470 230,470 250,436" fill="none" stroke="#5a1a08" stroke-width="4"/>
        <path d="M164,446 C180,466 220,466 236,446" fill="none" stroke="url(#${id}-gold)" stroke-width="3.5"/>
        <circle cx="200" cy="466" r="6" fill="url(#${id}-gold)"/>`
    },
    kwame: {
      name: 'Kwame', label: 'African man', gender: 'm', face: FACE_M,
      skin: ['#8A5A3A', '#6A4129', '#40261A'], lip: ['#5C3027', '#3E1E18'], cheek: '#8A4A36', iris: ['#4A2A18', '#1C0E07'],
      mouthY: 358, mouthW: 33, lipT: 7, lipB: 10, shine: 0.12, browY: 230, browThick: 7, brow: '#1a100a', noseW: 27,
      lash: '#120a06', line: '#2b160d', nostril: '#1d0e08', eyeLine: '#3a2014',
      defs: id => `${texture(id, 'hairtex', '#16100c', '#2b2019', '#0b0705')}${texture(id, 'beardtex', '#140d09', '#2a1d15', '#070403')}
        <pattern id="${id}-kente" width="60" height="24" patternUnits="userSpaceOnUse">
          <rect width="60" height="24" fill="#E0A21B"/><rect y="0" width="60" height="5" fill="#0C6B3A"/><rect y="12" width="60" height="4" fill="#B3261E"/><rect y="19" width="60" height="5" fill="#111"/>
          <rect x="0" y="5" width="12" height="7" fill="#111"/><rect x="30" y="5" width="12" height="7" fill="#0C6B3A"/><rect x="15" y="16" width="10" height="3" fill="#0C6B3A"/><rect x="45" y="16" width="10" height="3" fill="#B3261E"/>
        </pattern>
        <linearGradient id="${id}-shirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E2C3F"/><stop offset="1" stop-color="#121B28"/></linearGradient>`,
      hair: id => ({
        back: '',
        front: `<g class="hair">
          <path d="M101,236 C96,170 132,118 200,114 C268,118 304,170 299,236 C292,206 282,186 272,178 C246,166 222,163 200,163 C178,163 154,166 128,178 C118,186 108,206 101,236 Z" fill="url(#${id}-hairtex)"/>
          <path d="M101,236 C98,214 104,196 112,186 L112,240 Z M299,236 C302,214 296,196 288,186 L288,240 Z" fill="#1b130e" opacity=".55"/>
          <path d="M128,178 C154,166 178,163 200,163 C222,163 246,166 272,178" fill="none" stroke="#0b0705" stroke-width="2.4" opacity=".7"/>
        </g>`,
        ears: earsPlain(id)
      }),
      facial: id => `<g class="beard">
        <path d="M118,318 C122,352 140,384 166,400 C182,410 192,412 200,412 C208,412 218,410 234,400 C260,384 278,352 282,318 C276,340 266,356 254,366 C246,372 236,375 226,378 C222,372 212,369 200,369 C188,369 178,372 174,378 C164,375 154,372 146,366 C134,356 124,340 118,318 Z" fill="url(#${id}-beardtex)" opacity=".96"/>
        <path class="moustache" d="M168,340 C176,332 190,330 200,334 C210,330 224,332 232,340 C224,342 212,340 200,343 C188,340 176,342 168,340 Z" fill="url(#${id}-beardtex)"/>
        <path d="M190,392 C194,398 206,398 210,392 L208,404 C204,406 196,406 192,404 Z" fill="url(#${id}-beardtex)"/>
      </g>`,
      body: id => `${neck(id, false)}
        <path d="M18,520 C26,466 82,440 152,430 L200,470 L248,430 C318,440 374,466 382,520 Z" fill="url(#${id}-shirt)"/>
        <path d="M152,430 L172,420 L200,470 L180,476 Z M248,430 L228,420 L200,470 L220,476 Z" fill="#253751"/>
        <path d="M40,520 C52,476 96,452 150,440 L176,520 Z" fill="url(#${id}-kente)"/><path d="M360,520 C348,476 304,452 250,440 L224,520 Z" fill="url(#${id}-kente)"/>
        <path d="M40,520 C52,476 96,452 150,440 L176,520 Z M360,520 C348,476 304,452 250,440 L224,520 Z" fill="#000" opacity=".18"/>`
    },
    charlotte: {
      name: 'Charlotte', label: 'British woman', gender: 'f', face: FACE_F,
      skin: ['#F7DAC7', '#EBBFA4', '#C08B70'], lip: ['#C45E66', '#9E414C'], cheek: '#EE8F8C', iris: ['#79A9D0', '#2E5A80'],
      mouthY: 354, mouthW: 28, lipT: 8, lipB: 10, shine: 0.3, browY: 233, browThick: 4, brow: '#7A5534', noseW: 15,
      liner: '#A97B68', lash: '#2B1A12', line: '#9A6450', nostril: '#8A5040', eyeLine: '#9A6A58', hairColors: ['#C99A5B', '#8E6630', '#EBCB8E'],
      defs: id => `${hairGrad(id, ['#C99A5B', '#8E6630', '#EBCB8E'])}
        <radialGradient id="${id}-pearl" cx="35%" cy="35%" r="70%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#CFC6BC"/></radialGradient>
        <linearGradient id="${id}-blazer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26355A"/><stop offset="1" stop-color="#151E36"/></linearGradient>`,
      hair: id => ({
        back: `<path d="M94,300 C80,190 120,104 202,98 C284,102 324,190 308,300 C310,352 300,404 284,434 C264,440 248,424 242,404 L158,404 C152,424 136,440 116,434 C100,404 90,352 94,300 Z" fill="url(#${id}-hair)"/>`,
        front: `<g class="hair">
          <path d="M174,138 C128,144 102,192 101,252 C102,296 108,336 118,366 C112,324 113,284 121,244 C131,200 160,172 204,170 C238,170 262,182 282,204 C270,168 232,140 174,138 Z" fill="url(#${id}-hair)"/>
          <path d="M226,148 C276,154 302,200 300,258 C300,304 292,340 282,366 C285,322 286,286 281,250 C276,212 258,186 232,176 Z" fill="url(#${id}-hair)"/>
          <path d="M150,156 C126,180 116,222 118,272 M176,150 C150,170 136,206 134,246 M240,166 C266,190 278,226 280,270 M206,146 C236,150 260,168 276,192" fill="none" stroke="#F3DBA8" stroke-opacity=".55" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M140,190 C122,216 116,250 116,290 M262,196 C280,226 286,260 286,300" fill="none" stroke="#7A5526" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>
        </g>`,
        ears: `${earsPlain(id)}<circle cx="108" cy="300" r="5" fill="url(#${id}-pearl)"/><circle cx="292" cy="300" r="5" fill="url(#${id}-pearl)"/>`
      }),
      body: id => `${neck(id, true)}
        <path d="M150,436 L200,506 L250,436 Z" fill="#F4F1EC"/>
        <path d="M24,520 C32,470 80,446 150,436 L184,520 Z M376,520 C368,470 320,446 250,436 L216,520 Z" fill="url(#${id}-blazer)"/>
        <path d="M150,436 L172,430 L196,500 L184,520 Z M250,436 L228,430 L204,500 L216,520 Z" fill="#33446E"/>
        <path d="M176,452 C188,462 212,462 224,452" fill="none" stroke="#E8D9B0" stroke-width="2"/><circle cx="200" cy="463" r="3.4" fill="#F4F1EC" stroke="#CFC6BC"/>`
    },
    james: {
      name: 'James', label: 'British man', gender: 'm', face: FACE_M,
      skin: ['#F3D2BC', '#E0AE91', '#AE765E'], lip: ['#B8726B', '#8F504B'], cheek: '#E58C82', iris: ['#8FADC4', '#3E5A72'],
      mouthY: 358, mouthW: 31, lipT: 6, lipB: 8, shine: 0.1, browY: 231, browThick: 6, brow: '#4A3020', noseW: 17,
      lash: '#3A2418', line: '#93604C', nostril: '#6E4232', eyeLine: '#94664F',
      defs: id => `${hairGrad(id, ['#5E3E22', '#3A2512', '#86603A'])}${texture(id, 'stubble', 'transparent', '#5a3c26', '#3a2616')}
        <linearGradient id="${id}-blazer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5A5F68"/><stop offset="1" stop-color="#3A3E45"/></linearGradient>`,
      hair: id => ({
        back: '',
        front: `<g class="hair">
          <path d="M101,238 C94,166 134,112 204,108 C272,110 308,160 299,236 C294,206 288,190 280,182 C262,168 240,160 214,162 C188,156 158,158 138,170 C118,182 106,206 101,238 Z" fill="url(#${id}-hair)"/>
          <path d="M150,124 C176,112 214,108 248,118 C226,120 196,128 176,140 Z" fill="#86603A" opacity=".7"/>
          <path d="M160,150 C190,128 236,124 276,146 M140,164 C170,140 214,134 258,146" fill="none" stroke="#2A1A0C" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
          <path d="M101,238 C99,218 104,200 112,188 L112,244 Z M299,236 C301,216 296,200 288,190 L288,244 Z" fill="#3A2512" opacity=".8"/>
        </g>`,
        ears: earsPlain(id)
      }),
      facial: id => `<path d="M122,320 C128,356 146,386 170,400 C184,408 194,410 200,410 C206,410 216,408 230,400 C254,386 272,356 278,320 C270,346 258,362 244,372 C232,378 216,381 200,381 C184,381 168,378 156,372 C142,362 130,346 122,320 Z" fill="url(#${id}-stubble)" opacity=".35"/>
        <path d="M168,338 C180,332 192,332 200,335 C208,332 220,332 232,338 C220,340 210,339 200,341 C190,339 180,340 168,338 Z" fill="url(#${id}-stubble)" opacity=".45"/>`,
      body: id => `${neck(id, false)}
        <path d="M150,432 L200,512 L250,432 Z" fill="#C9DAEA"/>
        <path d="M150,432 L176,424 L198,470 L184,478 Z M250,432 L224,424 L202,470 L216,478 Z" fill="#E3EDF6"/>
        <path d="M194,462 L206,462 L212,520 L188,520 Z" fill="#22314F"/><path d="M192,452 L208,452 L206,464 L194,464 Z" fill="#2C3E63"/>
        <path d="M18,520 C26,466 82,440 150,432 L186,520 Z M382,520 C374,466 318,440 250,432 L214,520 Z" fill="url(#${id}-blazer)"/>
        <path d="M150,432 L170,428 L190,500 L186,520 Z M250,432 L230,428 L210,500 L214,520 Z" fill="#6A707A"/>`
    },
    mei: {
      name: 'Mei', label: 'East Asian woman', gender: 'f', face: FACE_F,
      skin: ['#F6D8BD', '#E8BC98', '#BD8A64'], lip: ['#CC6670', '#A24852'], cheek: '#F09C92', iris: ['#4A2A18', '#1C0E07'],
      mouthY: 354, mouthW: 27, lipT: 8, lipB: 10, shine: 0.3, browY: 233, browThick: 4.5, brow: '#1A1210', noseW: 16,
      liner: '#9A6A58', lash: '#140C08', line: '#9A6448', nostril: '#7A4A34', eyeLine: '#9A6A50', eye: { top: 248, bottom: 264, tilt: 3, crease: 0.08 },
      defs: id => `${hairGrad(id, ['#141116', '#050406', '#45404C'])}
        <linearGradient id="${id}-silk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16856F"/><stop offset=".5" stop-color="#0E6B59"/><stop offset="1" stop-color="#08493D"/></linearGradient>
        <radialGradient id="${id}-jade" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#9BE3C4"/><stop offset="1" stop-color="#1E7F5C"/></radialGradient>${gold(id)}`,
      hair: id => ({
        back: `<path d="M96,250 C88,150 136,98 200,96 C264,98 312,150 304,250 L314,476 L258,476 L250,388 L150,388 L142,476 L86,476 Z" fill="url(#${id}-hair)"/>`,
        front: `<g class="hair">
          <path d="M106,232 C104,152 146,114 200,112 C254,114 296,152 294,232 C284,218 276,212 268,210 L266,222 C244,212 222,214 200,214 C178,214 156,212 134,222 L132,210 C124,212 116,218 106,232 Z" fill="url(#${id}-hair)"/>
          <path d="M106,232 C100,284 104,344 118,398 L140,398 C126,344 124,286 128,236 Z M294,232 C300,284 296,344 282,398 L260,398 C274,344 276,286 272,236 Z" fill="url(#${id}-hair)"/>
          <path d="M140,138 C170,122 230,122 262,140" fill="none" stroke="#8A8494" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/>
          <path d="M150,214 L152,196 M172,215 L173,194 M196,215 L196,192 M220,215 L219,193 M244,214 L242,195" stroke="#000" stroke-opacity=".35" stroke-width="1.6"/>
        </g>`,
        ears: `${earsPlain(id)}<path d="M108,300 L108,312" stroke="url(#${id}-gold)" stroke-width="1.6"/><ellipse cx="108" cy="318" rx="4.5" ry="6" fill="url(#${id}-jade)"/>
          <path d="M292,300 L292,312" stroke="url(#${id}-gold)" stroke-width="1.6"/><ellipse cx="292" cy="318" rx="4.5" ry="6" fill="url(#${id}-jade)"/>`
      }),
      body: id => `${neck(id, true)}
        <path d="M26,520 C34,470 80,446 150,436 C164,452 236,452 250,436 C320,446 366,470 374,520 Z" fill="url(#${id}-silk)"/>
        <path d="M156,430 C170,446 230,446 244,430 L244,444 C230,458 170,458 156,444 Z" fill="#0B5A4B"/>
        <path d="M200,452 L200,520" stroke="#08493D" stroke-width="2"/><circle cx="200" cy="470" r="3" fill="url(#${id}-gold)"/><circle cx="200" cy="492" r="3" fill="url(#${id}-gold)"/>`
    },
    arjun: {
      name: 'Arjun', label: 'South Asian man', gender: 'm', face: FACE_M,
      skin: ['#BE8B65', '#9D6C4A', '#6C4430'], lip: ['#7E4C40', '#5C352B'], cheek: '#A8644C', iris: ['#3A2416', '#170C06'],
      mouthY: 358, mouthW: 32, lipT: 7, lipB: 10, shine: 0.12, browY: 230, browThick: 7, brow: '#120C08', noseW: 22,
      lash: '#120a06', line: '#4a2a18', nostril: '#2a160d', eyeLine: '#4a2a18',
      defs: id => `${hairGrad(id, ['#15100C', '#060403', '#3A2E26'])}${texture(id, 'beardtex', '#120C08', '#2A1E16', '#060403')}
        <linearGradient id="${id}-nehru" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6B2432"/><stop offset="1" stop-color="#40141E"/></linearGradient>`,
      hair: id => ({
        back: '',
        front: `<g class="hair">
          <path d="M101,236 C94,158 134,98 206,96 C272,98 310,152 299,236 C294,206 286,188 276,178 C252,160 226,154 200,156 C174,154 150,160 126,176 C114,188 106,206 101,236 Z" fill="url(#${id}-hair)"/>
          <path d="M140,128 C172,104 236,100 270,130 M132,150 C170,122 238,118 284,152 M156,116 C188,106 226,106 252,118" fill="none" stroke="#5A4A3E" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M101,236 C99,216 104,198 112,188 L112,242 Z M299,236 C301,216 296,198 288,188 L288,242 Z" fill="#0A0705" opacity=".75"/>
        </g>`,
        ears: earsPlain(id)
      }),
      facial: id => `<g class="beard">
        <path d="M124,330 C130,362 148,390 170,402 C184,410 194,412 200,412 C206,412 216,410 230,402 C252,390 270,362 276,330 C268,352 256,366 244,374 C236,378 226,381 218,383 C214,378 208,376 200,376 C192,376 186,378 182,383 C174,381 164,378 156,374 C144,366 132,352 124,330 Z" fill="url(#${id}-beardtex)" opacity=".92"/>
        <path class="moustache" d="M170,340 C178,333 190,332 200,336 C210,332 222,333 230,340 C222,342 212,341 200,344 C188,341 178,342 170,340 Z" fill="url(#${id}-beardtex)"/>
      </g>`,
      body: id => `${neck(id, false)}
        <path d="M154,426 C170,444 230,444 246,426 L246,444 C230,460 170,460 154,444 Z" fill="#F3EFE6"/>
        <path d="M18,520 C26,466 82,440 154,434 C170,456 230,456 246,434 C318,440 374,466 382,520 Z" fill="url(#${id}-nehru)"/>
        <path d="M150,434 C164,452 184,460 200,462 C216,460 236,452 250,434 L246,446 C232,462 216,468 200,470 C184,468 168,462 154,446 Z" fill="#7E2C3C"/>
        <path d="M200,470 L200,520" stroke="#2A0C12" stroke-width="2"/><circle cx="200" cy="482" r="3.2" fill="#D9A333"/><circle cx="200" cy="504" r="3.2" fill="#D9A333"/>`
    }
  };

  // ---------- lifelike style ----------
  // Textures are painted once on a canvas and shared by every host: skin (pores and tone
  // variation), hair strands, tight coils and woven fabric. They are laid over the drawing with
  // a soft-light blend, so they add surface detail without changing the character's colours.
  const HAIR_TEX = { amara: 'weave', kwame: 'coil', charlotte: 'strand', james: 'strand', mei: 'strand', arjun: 'strand' };
  const TEX = {};
  function tex(kind) {
    if (TEX[kind]) return TEX[kind];
    // Painted at double resolution so the texture stays crisp on large frames and 1080p captures.
    const N = 256, P = 512, cv = document.createElement('canvas'); cv.width = cv.height = P;
    const g = cv.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0);
    let seed = { pores: 7, strand: 11, coil: 5, weave: 3 }[kind] || 1;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const wrap = fn => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { g.save(); g.translate(dx, dy); fn(); g.restore(); } };
    g.fillStyle = '#808080'; g.fillRect(0, 0, N, N);
    const noise = amt => { const d = g.getImageData(0, 0, P, P), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (rnd() - 0.5) * amt; p[i] += n; p[i + 1] += n; p[i + 2] += n; } g.putImageData(d, 0, 0); };
    if (kind === 'pores') {
      for (let i = 0; i < 46; i++) {
        const x = rnd() * N, y = rnd() * N, r = 18 + rnd() * 46, c = rnd() < 0.55 ? '150,84,74' : rnd() < 0.5 ? '70,60,58' : '170,150,140';
        wrap(() => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},.2)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); });
      }
      noise(34);
      for (let i = 0; i < 650; i++) { const x = rnd() * N, y = rnd() * N, r = 0.5 + rnd() * 0.9; g.fillStyle = `rgba(45,30,28,${0.12 + rnd() * 0.22})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    } else if (kind === 'strand') {
      noise(18);
      for (let i = 0; i < 1100; i++) {
        const x = rnd() * N, y = rnd() * N, len = 26 + rnd() * 70, a = Math.PI / 2 + (rnd() - 0.5) * 0.55, bend = (rnd() - 0.5) * 14;
        const light = rnd() < 0.42, w = 0.4 + rnd() * 1.1, al = light ? 0.12 + rnd() * 0.22 : 0.15 + rnd() * 0.3;
        wrap(() => { g.strokeStyle = light ? `rgba(255,240,220,${al})` : `rgba(0,0,0,${al})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
          g.quadraticCurveTo(x + Math.cos(a) * len / 2 + bend, y + Math.sin(a) * len / 2, x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); });
      }
    } else if (kind === 'coil') {
      noise(30);
      for (let i = 0; i < 1500; i++) {
        const x = rnd() * N, y = rnd() * N, r = 0.9 + rnd() * 2.2, light = rnd() < 0.4;
        wrap(() => { g.strokeStyle = light ? `rgba(255,235,215,${0.12 + rnd() * 0.18})` : `rgba(0,0,0,${0.2 + rnd() * 0.3})`; g.lineWidth = 0.5 + rnd() * 0.7; g.beginPath(); g.arc(x, y, r, rnd() * 6, rnd() * 6 + 3.5); g.stroke(); });
      }
    } else if (kind === 'weave') {
      for (let y = 0; y < N; y += 3) { g.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.08})`; g.fillRect(0, y, N, 1); }
      for (let x = 0; x < N; x += 3) { g.fillStyle = `rgba(255,255,255,${0.04 + rnd() * 0.07})`; g.fillRect(x, 0, 1, N); }
      noise(22);
      for (let i = 0; i < 60; i++) { const x = rnd() * N, y = rnd() * N, len = 40 + rnd() * 90, a = rnd() * Math.PI;
        wrap(() => { g.strokeStyle = `rgba(0,0,0,${0.04 + rnd() * 0.06})`; g.lineWidth = 4 + rnd() * 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); }); }
    }
    return (TEX[kind] = cv.toDataURL('image/png'));
  }
  const pat = (id, kind, size) => `<pattern id="${id}-t-${kind}" patternUnits="userSpaceOnUse" width="${size}" height="${size}"><image href="${tex(kind)}" width="${size}" height="${size}"/></pattern>`;
  const MASK = (id, name, inner) => `<mask id="${id}-${name}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="440" height="560"><g class="ki-sil">${inner}</g></mask>`;

  function lifeDefs(id, C, parts) {
    const hairKind = HAIR_TEX[C.id] || 'strand';
    return `${pat(id, 'pores', 110)}${pat(id, hairKind, hairKind === 'strand' ? 150 : hairKind === 'coil' ? 70 : 54)}${hairKind === 'weave' ? '' : pat(id, 'weave', 54)}
      <linearGradient id="${id}-lipU" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.lip[1]}"/><stop offset="1" stop-color="${C.lip[1]}" stop-opacity=".92"/></linearGradient>
      <radialGradient id="${id}-lipL" cx="50%" cy="35%" r="65%"><stop offset="0" stop-color="${C.lip[0]}"/><stop offset=".75" stop-color="${C.lip[1]}"/><stop offset="1" stop-color="${C.lip[1]}"/></radialGradient>
      <linearGradient id="${id}-key" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFF3E2" stop-opacity=".16"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
      <linearGradient id="${id}-cloth" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>
      <filter id="${id}-b8" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>
      <filter id="${id}-b3" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>
      <filter id="${id}-b1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.55"/></filter>
      ${MASK(id, 'mhb', parts.hair.back)}${MASK(id, 'mhf', parts.hair.front)}${MASK(id, 'mcl', parts.clothes)}`;
  }
  const hairTexOf = (id, C) => `url(#${id}-t-${HAIR_TEX[C.id] || 'strand'})`;

  // Light from the front left: contouring, eye sockets, cheekbones, the shadow the hair casts on
  // the forehead, a warm rim light on the right edge, and skin texture.
  function lifeFace(id, C, hairFront) {
    const w = C.noseW, my = C.mouthY, mw = C.mouthW, fem = C.gender === 'f', sh = '#4A1E10';
    // Light skin shows shading more strongly, so it gets softer contouring.
    const hx = C.skin[0].replace('#', ''), lum = (0.3 * parseInt(hx.slice(0, 2), 16) + 0.59 * parseInt(hx.slice(2, 4), 16) + 0.11 * parseInt(hx.slice(4, 6), 16)) / 255;
    const k = lum > 0.62 ? 0.55 : lum > 0.5 ? 0.75 : 1;
    const rim = fem ? 'M291,244 C292,294 279,334 257,364 C239,389 221,402 200,404' : 'M299,240 C300,296 290,334 270,366 C251,394 227,408 200,410';
    return `
      <g filter="url(#${id}-b8)" opacity="${f(0.3 * k)}" transform="translate(2 6)"><g class="ki-sil ki-dark">${hairFront}</g></g>
      <g filter="url(#${id}-b8)" opacity="${k}">
        <ellipse cx="200" cy="156" rx="124" ry="30" fill="${sh}" opacity=".32"/>
        <ellipse cx="162" cy="252" rx="36" ry="21" fill="${sh}" opacity=".15"/><ellipse cx="238" cy="252" rx="36" ry="21" fill="${sh}" opacity=".2"/>
        <ellipse cx="108" cy="228" rx="20" ry="58" fill="${sh}" opacity=".2"/><ellipse cx="294" cy="228" rx="26" ry="62" fill="${sh}" opacity=".32"/>
        <ellipse cx="128" cy="320" rx="13" ry="36" transform="rotate(-24 128 320)" fill="${sh}" opacity=".15"/><ellipse cx="272" cy="320" rx="15" ry="38" transform="rotate(24 272 320)" fill="${sh}" opacity=".26"/>
        <ellipse cx="266" cy="364" rx="24" ry="48" transform="rotate(-32 266 364)" fill="${sh}" opacity=".2"/>
        <ellipse cx="186" cy="200" rx="46" ry="24" fill="#fff" opacity=".12"/>
        <ellipse cx="150" cy="286" rx="22" ry="12" fill="#fff" opacity=".13"/><ellipse cx="252" cy="286" rx="18" ry="10" fill="#fff" opacity=".05"/>
        <ellipse cx="200" cy="${my - 18}" rx="22" ry="6" fill="${sh}" opacity=".14"/>
      </g>
      <g filter="url(#${id}-b3)" fill="none" stroke-linecap="round" opacity="${f(0.5 + 0.5 * k)}">
        <path d="M198,262 L197,306" stroke="#fff" stroke-width="5" opacity=".15"/>
        <path d="M211,262 Q217,292 ${200 + w + 3},${316}" stroke="${sh}" stroke-width="7" opacity=".14"/>
        <path d="M${200 - w - 4},${324} Q${200 - w - 15},${my - 8} ${200 - mw - 7},${my + 10}" stroke="${sh}" stroke-width="3" opacity=".1"/>
        <path d="M${200 + w + 4},${324} Q${200 + w + 15},${my - 8} ${200 + mw + 7},${my + 10}" stroke="${sh}" stroke-width="3.4" opacity=".15"/>
        <path d="M195,330 L194,${my - 11}" stroke="${sh}" stroke-width="2" opacity=".09"/><path d="M205,330 L206,${my - 11}" stroke="${sh}" stroke-width="2" opacity=".12"/>
        <path d="M200,331 L200,${my - 12}" stroke="#fff" stroke-width="2" opacity=".07"/>
        <ellipse cx="200" cy="${my + C.lipB + 13}" rx="17" ry="4" fill="${sh}" stroke="none" opacity=".17"/>
        <circle cx="${200 - mw - 2}" cy="${my - 2}" r="3.2" fill="${sh}" stroke="none" opacity=".22"/><circle cx="${200 + mw + 2}" cy="${my - 2}" r="3.2" fill="${sh}" stroke="none" opacity=".26"/>
        <ellipse cx="200" cy="${fem ? 394 : 398}" rx="15" ry="6" fill="#fff" stroke="none" opacity=".11"/>
        <ellipse cx="162" cy="274" rx="19" ry="3.6" fill="${sh}" stroke="none" opacity=".12"/><ellipse cx="238" cy="274" rx="19" ry="3.6" fill="${sh}" stroke="none" opacity=".15"/>
        <path d="${rim}" stroke="#FFE0B8" stroke-width="3" opacity=".22"/>
      </g>
      <ellipse cx="199" cy="313" rx="5" ry="3.4" fill="#fff" opacity=".2" filter="url(#${id}-b1)"/>
      <rect x="0" y="0" width="400" height="520" fill="url(#${id}-key)"/>`;
  }
  // Brows drawn hair by hair over a faint base, as real brows are.
  function browHairs(cx, side, C) {
    const y = C.browY, th = C.browThick, inner = cx - side * 22, outer = cx + side * 26, ctl = cx + side * 6;
    const q = (t, a, b, c) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
    const n = 30, hairs = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), j = Math.sin(i * 12.9898 + cx) * 43758.5453 % 1;
      const bx = q(t, inner, ctl, outer), by = q(t, y + 1 + th * 0.6, y - 9 + th, y + 4) - 0.5;
      const ang = (75 - 62 * t + j * 8) * Math.PI / 180, len = th * (1.15 - 0.45 * t) + 1.4 + Math.abs(j) * 1.2;
      const ex = bx + side * Math.cos(ang) * len, ey = by - Math.sin(ang) * len;
      hairs.push(`<path d="M${f(bx)},${f(by)} Q${f(bx + side * Math.cos(ang) * len * 0.5)},${f(by - Math.sin(ang) * len * 0.7)} ${f(ex)},${f(ey)}" stroke-width="${f(1.1 + Math.abs(j) * 0.7)}" opacity="${f(0.75 + Math.abs(j) * 0.25)}"/>`);
    }
    return `<g class="brow" data-side="${side}"><path fill="${C.brow}" opacity=".62" d="M${inner},${y + 1} Q${ctl},${y - 9} ${outer},${y + 4} Q${ctl},${y - 9 + th} ${inner},${y + 1 + th * 0.6} Z"/><g fill="none" stroke="${C.brow}" stroke-linecap="round">${hairs.join('')}</g></g>`;
  }

  // ---------- drawing ----------
  function defs(id, C) {
    return `<defs>
      <radialGradient id="${id}-skin" cx="46%" cy="38%" r="70%"><stop offset="0" stop-color="${C.skin[0]}"/><stop offset=".55" stop-color="${C.skin[1]}"/><stop offset="1" stop-color="${C.skin[2]}"/></radialGradient>
      <linearGradient id="${id}-neck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.skin[2]}"/><stop offset=".35" stop-color="${C.skin[1]}"/><stop offset="1" stop-color="${C.skin[1]}"/></linearGradient>
      <radialGradient id="${id}-iris" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="${C.iris[0]}"/><stop offset=".7" stop-color="${C.iris[1]}"/><stop offset="1" stop-color="#0d0603"/></radialGradient>
      <radialGradient id="${id}-sclera" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#FBF6EF"/><stop offset="1" stop-color="#D9CBBE"/></radialGradient>
      <linearGradient id="${id}-lip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.lip[0]}"/><stop offset="1" stop-color="${C.lip[1]}"/></linearGradient>
      <radialGradient id="${id}-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <filter id="${id}-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter>
      <filter id="${id}-softer" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
      <clipPath id="${id}-faceclip"><path d="${C.face}"/></clipPath>
      ${C.defs(id)}
    </defs>`;
  }
  const eyeOf = C => ({ top: EYE.top, bottom: EYE.bottom, tilt: 0, crease: 0.35, ...(C.eye || {}) });

  function eye(id, cx, side, C, life) {
    const G = eyeOf(C), w = EYE.w, t = G.top, b = G.bottom, y = EYE.y;
    const outer = cx + side * w, inner = cx - side * w, oy = y - 2 - G.tilt;
    const shape = `M${inner},${y} Q${f(cx - side * 10)},${t - 1} ${cx},${t} Q${f(cx + side * 13)},${t - G.tilt * 0.5} ${outer},${oy} Q${f(cx + side * 11)},${b} ${cx},${b} Q${f(cx - side * 11)},${b} ${inner},${y} Z`;
    return `<g class="eye" data-side="${side}">
      <clipPath id="${id}-eye${side}"><path d="${shape}"/></clipPath>
      <path d="M${inner - 3},${y + 1} Q${cx},${t - 16} ${outer + 4},${oy - 2}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="5" filter="url(#${id}-softer)"/>
      ${C.liner ? `<path d="M${inner},${y - 4} Q${cx},${t - 14} ${outer + 3},${oy - 4} Q${cx},${t - 4} ${inner},${y - 4} Z" fill="${C.liner}" opacity=".5" filter="url(#${id}-softer)"/>` : ''}
      <path d="${shape}" fill="url(#${id}-sclera)"/>
      <g clip-path="url(#${id}-eye${side})">
        <g class="iris"><circle cx="${cx}" cy="${y}" r="9.4" fill="url(#${id}-iris)"/><circle cx="${cx}" cy="${y}" r="9.4" fill="none" stroke="#0b0603" stroke-opacity=".6" stroke-width="1.2"/>
          ${life ? Array.from({ length: 32 }, (_, i) => { const a = i / 32 * Math.PI * 2, r1 = 4.6, r2 = 8.4 + (i % 3) * 0.3; return `<path d="M${f(cx + Math.cos(a) * r1)},${f(y + Math.sin(a) * r1)} L${f(cx + Math.cos(a) * r2)},${f(y + Math.sin(a) * r2)}" stroke="${i % 2 ? '#fff' : '#000'}" stroke-opacity="${i % 2 ? 0.13 : 0.22}" stroke-width=".6"/>`; }).join('') + `<circle cx="${cx}" cy="${y}" r="8.8" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="1.6"/><circle cx="${cx}" cy="${y}" r="5.4" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="1.4"/>` : ''}
          <circle cx="${cx}" cy="${y}" r="4" fill="#060302"/><circle cx="${cx + 3.2}" cy="${y - 3.4}" r="2.2" fill="#fff" opacity=".95"/><circle cx="${cx - 2.6}" cy="${y + 2.8}" r="1" fill="#fff" opacity=".6"/></g>
        <path d="M${inner},${y} Q${cx},${t - 4} ${outer},${oy} L${outer},${t - 6} L${inner},${t - 6} Z" fill="#000" opacity=".2"/>
        ${life ? `<ellipse cx="${inner + side * 3.4}" cy="${y + 0.6}" rx="3.4" ry="2.6" fill="#C47E76" opacity=".8"/><path d="M${inner},${y} Q${cx},${t + 2} ${outer},${oy}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="4" filter="url(#${id}-b1)"/>
        <path d="M${inner + side * 4},${y + 3.4} Q${cx},${b + 1.2} ${outer - side * 3},${oy + 2.6}" fill="none" stroke="#E7B3A4" stroke-opacity=".55" stroke-width="1.3"/>` : ''}
      </g>
      <path class="lid" fill="url(#${id}-skin)" d=""/>
      <path class="lash" fill="none" stroke="${C.lash}" stroke-width="${C.gender === 'f' ? 2.8 : 2.2}" stroke-linecap="round" d=""/>
      ${life ? `<path class="lash2" fill="none" stroke="${C.lash}" stroke-width="${C.gender === 'f' ? 4.2 : 2.8}" stroke-dasharray="0.6 1.9" stroke-linecap="round" transform="translate(${side * 0.8} -1.4)" opacity="${C.gender === 'f' ? 0.7 : 0.5}" d=""/>
      <path d="M${inner + side * 6},${y + 4.5} Q${cx},${b + 3.4} ${outer - side * 1},${oy + 3.5}" fill="none" stroke="${C.lash}" stroke-opacity="${C.gender === 'f' ? 0.32 : 0.18}" stroke-width="1.4" stroke-dasharray="0.5 3" stroke-linecap="round"/>` : ''}
      ${C.liner ? `<path d="M${outer - side * 2},${oy - 1} q${side * 7},-3 ${side * 10},-8" stroke="${C.lash}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` : ''}
      <path d="M${inner + side * 3},${y + 3} Q${cx},${b + 2.5} ${outer - side * 2},${oy + 3}" fill="none" stroke="${C.eyeLine}" stroke-opacity=".45" stroke-width="1.1"/>
      <path d="M${inner - side * 2},${t - 3} Q${cx},${t - 13} ${outer + side * 2},${oy - 3}" fill="none" stroke="${C.eyeLine}" stroke-opacity="${G.crease}" stroke-width="1.3"/>
    </g>`;
  }

  function brow(cx, side, C) {
    const y = C.browY, th = C.browThick, inner = cx - side * 22, outer = cx + side * 26;
    // Inner end slightly raised and the arch toward the outer third: a warm, open expression.
    return `<path class="brow" data-side="${side}" fill="${C.brow}" d="M${inner},${y + 1} Q${f(cx + side * 6)},${y - 9} ${outer},${y + 4} Q${f(cx + side * 6)},${y - 9 + th} ${inner},${y + 1 + th * 0.6} Z"/>`;
  }

  function nose(id, C) {
    const w = C.noseW, y = 318;
    return `<g class="nose">
      <path d="M190,262 Q186,292 ${200 - w},${y - 2}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="4" filter="url(#${id}-softer)"/>
      <path d="M210,262 Q214,292 ${200 + w},${y - 2}" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="4" filter="url(#${id}-softer)"/>
      <ellipse cx="200" cy="${y - 4}" rx="${w * 0.55}" ry="9" fill="#fff" opacity=".1" filter="url(#${id}-softer)"/>
      <path d="M${200 - w},${y} Q${200 - w - 4},${y + 10} ${200 - w * 0.45},${y + 11} Q200,${y + 16} ${200 + w * 0.45},${y + 11} Q${200 + w + 4},${y + 10} ${200 + w},${y}" fill="none" stroke="${C.line}" stroke-opacity=".55" stroke-width="2"/>
      <ellipse cx="${200 - w * 0.48}" cy="${y + 7}" rx="${f(Math.max(3.2, w * 0.22))}" ry="${f(Math.max(2.2, w * 0.13))}" fill="${C.nostril}" opacity=".7"/><ellipse cx="${200 + w * 0.48}" cy="${y + 7}" rx="${f(Math.max(3.2, w * 0.22))}" ry="${f(Math.max(2.2, w * 0.13))}" fill="${C.nostril}" opacity=".7"/>
    </g>`;
  }

  function svgFor(id, C, life) {
    const hair = C.hair(id);
    let body = C.body(id);
    if (life) {
      const nk = neck(id, C.gender === 'f'), clothes = body.replace(nk, '');
      const neckPath = 'M160,372 L160,452 C178,468 222,468 240,452 L240,372 Z';
      body = `${nk}<path d="${neckPath}" fill="url(#${id}-t-pores)" style="mix-blend-mode:soft-light"/><path d="${neckPath}" fill="url(#${id}-key)"/><path d="${neckPath}" fill="${C.skin[2]}" opacity=".35"/>
        <ellipse cx="200" cy="${C.gender === 'f' ? 384 : 390}" rx="44" ry="20" fill="#000" opacity=".3" filter="url(#${id}-b8)"/>${clothes}
        <rect x="0" y="380" width="400" height="140" fill="url(#${id}-t-${HAIR_TEX[C.id] === 'weave' ? 'weave' : 'weave'})" mask="url(#${id}-mcl)" style="mix-blend-mode:soft-light" opacity=".8"/>
        <rect x="0" y="380" width="400" height="140" fill="url(#${id}-cloth)" mask="url(#${id}-mcl)"/>`;
      hair.parts = { hair: { back: hair.back, front: hair.front }, clothes };
    }
    return `<svg class="host-svg" viewBox="0 0 400 520" role="img" aria-label="${esc(C.name)}, KI co-host, ${esc(C.label)}">
      ${defs(id, C).replace('</defs>', life ? lifeDefs(id, C, hair.parts) + '</defs>' : '</defs>')}
      <ellipse cx="200" cy="250" rx="190" ry="210" fill="url(#${id}-glow)"/>
      <g class="torso"><g class="body">${body}</g></g>
      <g class="head">
        ${hair.back}
        ${life ? `<rect x="0" y="0" width="400" height="520" fill="${hairTexOf(id, C)}" mask="url(#${id}-mhb)" style="mix-blend-mode:soft-light"/>` : ''}
        <g class="ears">${hair.ears}</g>
        <path d="${C.face}" fill="url(#${id}-skin)"/>
        <g clip-path="url(#${id}-faceclip)">
          <ellipse cx="200" cy="196" rx="62" ry="30" fill="#fff" opacity=".1" filter="url(#${id}-soft)"/>
          <ellipse cx="150" cy="300" rx="28" ry="18" fill="${C.cheek}" opacity=".28" filter="url(#${id}-soft)"/>
          <ellipse cx="250" cy="300" rx="28" ry="18" fill="${C.cheek}" opacity=".28" filter="url(#${id}-soft)"/>
          <ellipse cx="146" cy="284" rx="22" ry="10" fill="#fff" opacity=".1" filter="url(#${id}-soft)"/>
          <ellipse cx="254" cy="284" rx="22" ry="10" fill="#fff" opacity=".1" filter="url(#${id}-soft)"/>
          <path d="M108,250 C120,330 160,392 200,404 C240,392 280,330 292,250 L300,420 L100,420 Z" fill="#000" opacity=".14" filter="url(#${id}-soft)"/>
          ${life ? lifeFace(id, C, hair.front) : ''}
        </g>
        ${life ? `<path d="${C.face}" fill="url(#${id}-t-pores)" style="mix-blend-mode:soft-light"/>` : ''}
        ${eye(id, EYE.lx, -1, C, life)}${eye(id, EYE.rx, 1, C, life)}
        <g class="brows">${life ? browHairs(EYE.lx, -1, C) + browHairs(EYE.rx, 1, C) : brow(EYE.lx, -1, C) + brow(EYE.rx, 1, C)}</g>
        ${nose(id, C)}
        <g class="mouth"${life ? ` filter="url(#${id}-b1)"` : ''}>
          <path class="m-inner" fill="#2a0e0b"/>
          <path class="m-teeth" fill="#F4EEE6"/>
          <path class="m-tongue" fill="#9A4040" opacity=".85"/>
          <path class="m-upper" fill="url(#${id}-${life ? 'lipU' : 'lip'})"/>
          <path class="m-lower" fill="url(#${id}-${life ? 'lipL' : 'lip'})"/>
          <path class="m-shine" fill="#fff" opacity="${C.shine}"/>
        </g>
        ${C.facial ? C.facial(id) : ''}
        ${hair.front}
        ${life ? `<rect x="0" y="0" width="400" height="520" fill="${hairTexOf(id, C)}" mask="url(#${id}-mhf)" style="mix-blend-mode:soft-light"/>` : ''}
      </g>
    </svg>`;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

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

  // Draw a character into a container. Replaces any host already drawn there.
  function create(container, charId, opts = {}) {
    const C = CHARACTERS[charId] || CHARACTERS.amara;
    destroy(container); container.classList.remove("is-speaking");
    const id = `ki${++counter}`;
    const life = opts.style === 'lifelike';
    container.innerHTML = svgFor(id, { ...C, id: CHARACTERS[charId] ? charId : 'amara' }, life);
    container.dataset.style = life ? 'lifelike' : 'illustrated';
    const svg = container.querySelector('svg');
    const L = C;
    const kind = C.gender === 'f' ? 'lady' : 'guy';
    const q = s => svg.querySelector(s);
    const h = {
      kind, charId: C === CHARACTERS[charId] ? charId : 'amara', container, svg, L, eye: eyeOf(C),
      torso: q('.torso'), head: q('.head'), brows: [...svg.querySelectorAll('.brow')],
      irises: [...svg.querySelectorAll('.iris')], lids: [...svg.querySelectorAll('.lid')], lashes: [...svg.querySelectorAll('.lash')], lash2: [...svg.querySelectorAll('.lash2')],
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
    const lipT = h.L.lipT, lipB = h.L.lipB;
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
    const G = h.eye, cx = side < 0 ? EYE.lx : EYE.rx, w = EYE.w, y = EYE.y;
    const outer = cx + side * w, inner = cx - side * w, oy = y - 2 - G.tilt;
    const top = G.top + (G.bottom - G.top + 1) * closed;      // lid edge moves down to the lower lash line
    const edge = `M${inner},${y} Q${f(cx - side * 10)},${f(top - 1 + closed * 3)} ${cx},${f(top)} Q${f(cx + side * 13)},${f(top - G.tilt * 0.5 * (1 - closed))} ${outer},${f(oy + G.tilt * closed)}`;
    return { lid: `${edge} L${outer + side * 4},${G.top - 12} L${inner - side * 4},${G.top - 12} Z`, lash: edge };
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
    [-1, 1].forEach((side, i) => { const p = lidPaths(h, side, lidClose); h.lids[i].setAttribute('d', p.lid); h.lashes[i].setAttribute('d', p.lash); if (h.lash2[i]) h.lash2[i].setAttribute('d', p.lash); });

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

  // One animation loop for every host. When the stage is shown in its own window, the loop runs
  // on that window's frames (the window viewers see), timed with this page's clock.
  let running = false, clockWin = root, loopId = 0;
  function frame(id) {
    const w = clockWin && !clockWin.closed ? clockWin : root;
    w.requestAnimationFrame(() => loop(id));
  }
  function loop(id) {
    if (id !== loopId) return;
    const now = performance.now();
    hosts.forEach(h => { if (h.container.isConnected) draw(h, now); });
    frame(id);
  }
  function start() { if (!running) { running = true; frame(loopId); } }
  function setClock(win) { clockWin = win || root; if (running) frame(++loopId); }

  function destroy(container) { const i = hosts.findIndex(h => h.container === container); if (i >= 0) hosts.splice(i, 1); }
  // The cast, for menus: id, default name, description, gender.
  const CAST = Object.entries(CHARACTERS).map(([id, c]) => ({ id, name: c.name, label: c.label, gender: c.gender }));
  root.KIHosts = { create, destroy, start, setClock, visemes, CAST };
})(typeof window !== 'undefined' ? window : globalThis);
