/*
 * Personal reports: a polished, printable page for one entry (person, pair, question or card),
 * always at full depth. Opens in a new window to print or save as PDF; downloads as an HTML
 * file when the browser blocks new windows.
 */
(function (root) {
  'use strict';
  const R = root.KIReadings, E = root.ChartEngine, KC = root.KICards;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EL = { fire: '#D9643A', earth: '#A7862A', air: '#5D8FBF', water: '#2A9C8E' };
  // Lines meant for the live chat do not belong in a personal report.
  const forReport = line => !/\bchat\b|drop your first name|type your name|next up, it could be you/i.test(line);
  const fmt = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  function chapters(rd) {
    return rd.sections.map((s, i) => {
      const lines = s.lines.filter(forReport);
      return lines.length ? `<section class="chapter"><div class="ch-num">Chapter ${i + 1}</div><h2>${esc(s.label)}</h2>${lines.map(l => `<p>${esc(l)}</p>`).join('')}</section>` : '';
    }).join('');
  }

  function personParts(rd) {
    const f = rd.facts, m = f.element, pct = k => Math.round(m.el[k] / m.tot * 100);
    const tiles = [['Sun', f.sun], ['Moon', f.moon], ['Rising', f.rising || 'Needs birth time'], ['Venus', f.venus], ['Mars', f.mars], ['Mercury', f.mercury], ['Born under', f.phase]];
    const year = f.ahead ? f.ahead.year.slice(0, 6) : [], cycles = f.ahead ? f.ahead.cycles : [];
    const PN = k => (root.ChartContent.POINTS[k] || { name: k }).name;
    return `
      <div class="tiles">${tiles.map(([k, v]) => `<div class="tile"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}</div>
      <div class="two">
        <div class="box"><h3>Element balance</h3>${['fire', 'earth', 'air', 'water'].map(k => `<div class="bar"><span>${k[0].toUpperCase() + k.slice(1)}</span><i><em style="width:${pct(k)}%;background:${EL[k]}"></em></i><b>${pct(k)}%</b></div>`).join('')}
          <p class="small">Strongest: ${esc(f.dominant)}, ${esc(f.mode)}.</p></div>
        <div class="box"><h3>In love</h3><p><b>Drawn to:</b> ${esc(f.love.attracted)}</p><p><b>The way in:</b> ${esc(f.love.connect)}</p><p><b>To feel safe:</b> ${esc(f.love.needs)}</p><p><b>Gives love through</b> ${esc(f.love.gives)}; <b>feels loved through</b> ${esc(f.love.feels)}.</p></div>
      </div>
      ${chapters(rd)}
      <div class="two print-stack">
        <div class="box"><h3>Work and calling</h3><p class="small">From the ${rd.facts.rising ? 'Midheaven' : 'Sun'} in ${esc(f.career.sign)}</p><ul>${f.career.roles.slice(0, 6).map(r => `<li>${esc(r)}</li>`).join('')}</ul><p><b>Thrives in:</b> ${esc(f.career.env)}</p><p><b>Avoid:</b> ${esc(f.career.avoid)}</p><p><b>First step:</b> ${esc(f.career.start)}</p></div>
        <div class="box flow"><h3>The year ahead</h3>${year.length ? `<table>${year.map(x => `<tr><td class="date">${esc(fmt(x.date))}</td><td><b>${esc(PN(x.mover))} ${esc(x.aspect)} your ${esc(PN(x.natal))}</b><br><span class="small">${esc(x.text)}</span></td></tr>`).join('')}</table>` : '<p>No major Jupiter or Saturn contacts to your personal points in the next twelve months: a steadier year for building quietly.</p>'}
          ${cycles.length ? `<h3 style="margin-top:12px">Turning points</h3><table>${cycles.map(x => `<tr><td class="date">around ${x.date.getUTCFullYear()} (age ${x.age})</td><td><b>${esc(x.name)}</b><br><span class="small">${esc(x.note)}</span></td></tr>`).join('')}</table>` : ''}</div>
      </div>`;
  }

  function pairParts(rd) {
    const v = rd.visual, C = 2 * Math.PI * 42;
    const ring = `<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#EEE6DA" stroke-width="9"/><circle cx="50" cy="50" r="42" fill="none" stroke="#B98B2E" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - v.score / 100)).toFixed(1)}" transform="rotate(-90 50 50)"/><text x="50" y="47" text-anchor="middle" font-size="24" font-weight="700" fill="#2A2220" font-family="Georgia, serif">${v.score}</text><text x="50" y="64" text-anchor="middle" font-size="8" letter-spacing="1.2" fill="#6B625C" font-family="Arial, sans-serif">${esc(v.label.toUpperCase())}</text></svg>`;
    return `<div class="two"><div class="box center">${ring}<p class="small">Out of 100. 50 and above is healthy; 65 and above is a real strength.</p></div>
      <div class="box"><h3>By area</h3>${v.areas.slice().sort((a, b) => b.score - a.score).map(a => `<div class="bar"><span>${esc(a.name)}</span><i><em style="width:${a.score}%;background:${a.score >= 65 ? '#2A8C6E' : a.score >= 50 ? '#B98B2E' : '#C2553F'}"></em></i><b>${a.score}</b></div>`).join('')}</div></div>
      ${chapters(rd)}`;
  }

  function cardParts(rd) {
    const card = rd.visual && rd.visual.card;
    return `${card ? `<div class="cardwrap">${KC.cardSVG(card)}<div><h3>${esc(card.name)}</h3><p>${esc(card.key)}</p></div></div>` : ''}${chapters(rd)}`;
  }

  function build(entry, show = {}) {
    const deepEntry = { ...entry, depth: 'deep', person: entry.person ? { ...entry.person } : entry.person };
    const rd = R.reading(deepEntry);
    const kind = rd.kind === 'person' ? 'Personal reading' : rd.kind === 'pair' ? (rd.subtitle.split(' · ')[0] + ' reading') : rd.kind === 'card' ? 'Card reading' : 'Question reading';
    const birth = rd.kind === 'person' && rd.birth ? `Born ${R.spokenDate(rd.birth.date).replace(/^the /, 'on the ')}${rd.birth.time ? ' at ' + rd.birth.time : ''}${rd.birth.place ? ', ' + rd.birth.place : ''}` : esc(rd.subtitle || '');
    const body = rd.kind === 'person' ? personParts(rd) : rd.kind === 'pair' ? pairParts(rd) : cardParts(rd);
    const name = rd.kind === "question" && /chat/i.test(rd.title) ? "Your question" : rd.title;
    const title = `${show.title || 'Reading Room'} · ${name}`;
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 16mm 15mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; background: #F4EFE7; color: #2A2220; font: 15px/1.6 "Segoe UI", system-ui, -apple-system, Arial, sans-serif; }
  .page { max-width: 820px; margin: 24px auto; background: #FFFDF9; padding: 40px 48px; border-radius: 14px; box-shadow: 0 10px 40px #0001; }
  .bar-top { display: flex; justify-content: space-between; gap: 12px; align-items: center; margin: 0 auto; max-width: 820px; padding: 0 8px; }
  .bar-top button { font: 600 14px inherit; padding: 9px 16px; border-radius: 9px; border: 1px solid #C9B48A; background: #E8C36A; color: #241A08; cursor: pointer; }
  .bar-top button.ghost { background: transparent; color: #5A4A30; }
  header { border-bottom: 2px solid #E8C36A; padding-bottom: 16px; margin-bottom: 20px; }
  .brand { font: 700 13px Arial, sans-serif; letter-spacing: .22em; text-transform: uppercase; color: #9A7424; }
  h1 { font: 700 34px/1.15 Georgia, "Times New Roman", serif; margin: 6px 0 4px; }
  .sub { color: #6B625C; }
  .intro { font: italic 17px/1.6 Georgia, serif; color: #3E3430; margin: 18px 0 8px; }
  .tiles { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; margin: 18px 0; }
  @media (max-width: 640px) { .tiles { grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); } }
  .tile { border: 1px solid #EADFCB; border-radius: 10px; padding: 8px 8px; min-width: 0; background: #FBF6EE; }
  .tile span { display: block; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: #8A7E74; }
  .tile b { font: 700 15px Georgia, serif; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 16px 0; }
  .box { border: 1px solid #EADFCB; border-radius: 12px; padding: 14px 16px; background: #FFFCF6; break-inside: avoid; }
  .box.center { text-align: center; }
  .box h3, .cardwrap h3 { font: 700 16px Georgia, serif; margin: 0 0 8px; }
  .box p { margin: 6px 0; }
  .box ul { margin: 6px 0; padding-left: 18px; }
  .small { font-size: 13px; color: #6B625C; }
  .bar { display: grid; grid-template-columns: 9.5em 1fr 2.6em; gap: 8px; align-items: center; font-size: 13.5px; margin: 5px 0; }
  .bar i { height: 9px; border-radius: 6px; background: #EFE7DA; overflow: hidden; display: block; }
  .bar em { display: block; height: 100%; border-radius: 6px; }
  .bar b { text-align: right; }
  .ring { width: 150px; height: 150px; }
  table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
  td { padding: 6px 4px; vertical-align: top; border-top: 1px solid #F0E7D8; }
  td.date { white-space: nowrap; color: #9A7424; font-weight: 600; width: 1%; padding-right: 10px; }
  .chapter { margin: 22px 0; break-inside: auto; }
  .chapter h2 { font: 700 22px Georgia, serif; margin: 2px 0 8px; break-after: avoid; }
  .ch-num { font: 700 11px Arial, sans-serif; letter-spacing: .2em; text-transform: uppercase; color: #B98B2E; }
  .chapter p { margin: 0 0 9px; orphans: 3; widows: 3; }
  .cardwrap { display: flex; gap: 18px; align-items: center; margin: 18px 0; }
  .cardwrap svg { width: 120px; height: auto; flex: none; }
  footer { margin-top: 26px; padding-top: 12px; border-top: 1px solid #EADFCB; font-size: 12.5px; color: #8A7E74; }
  @media (max-width: 640px) { .page { padding: 24px 18px; margin: 8px; } .two { grid-template-columns: 1fr; } h1 { font-size: 27px; } }
  .box.flow { break-inside: auto; } tr { break-inside: avoid; }
  @media print { .print-stack { grid-template-columns: 1fr; } body { background: #fff; } .page { box-shadow: none; margin: 0; padding: 0; max-width: none; border-radius: 0; } .bar-top { display: none; } }
</style></head><body>
<div class="bar-top"><span class="small">Your report is ready. Print it, or choose "Save as PDF" in the print window.</span><span><button type="button" onclick="window.print()">Print or save as PDF</button> <button type="button" class="ghost" onclick="window.close()">Close</button></span></div>
<main class="page">
  <header><div class="brand">${esc(show.title || 'Reading Room')} · ${esc(kind)}</div><h1>${esc(name)}</h1><div class="sub">${birth}</div></header>
  <p class="intro">${esc(forReport(rd.intro) ? rd.intro : 'Your question, read layer by layer.')}</p>
  ${body}
  <footer>Prepared ${esc(fmt(new Date()))}${show.hosts ? ` · read by ${esc(show.hosts)}` : ''}. This reading is for reflection and entertainment only. It is not a prediction, and not medical, legal or financial advice. Take what resonates and leave the rest.</footer>
</main></body></html>`;
  }

  // Open the report in a new window; if the browser blocks it, download it as a file instead.
  function open(entry, show) {
    const html = build(entry, show);
    const w = root.open('', '_blank');
    if (w && w.document) { w.document.open(); w.document.write(html); w.document.close(); return 'window'; }
    const name = (entry.person && entry.person.name) || (entry.a && `${entry.a.name}-${entry.b.name}`) || entry.name || 'reading';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    a.download = `report-${String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    document.body.appendChild(a); a.click(); a.remove();
    return 'download';
  }

  root.KIReport = { build, open };
})(typeof window !== 'undefined' ? window : globalThis);
