/* Follow the Money: renders a race page or the index from the JSON embedded in the page (built by build_site.py). */
(function () {
  /* SINIFI brand: logo top-right on every page, small source mark on shareable pieces */
  const ASSET = ((document.currentScript && document.currentScript.src) || '').replace(/[^/]*$/, '');
  const LOGO = ASSET + 'sinifi-logo.png';
  const MARK = `<div class="mark"><img src="${LOGO}" alt="" width="22" height="18">See It. Name It. Fight It. · data.seeitnameitfightit.com</div>`;
  setTimeout(() => { const app = document.getElementById('app'); if (app && !app.querySelector('.brand')) app.insertAdjacentHTML('afterbegin', `<a class="brand" href="https://seeitnameitfightit.com" target="_blank" rel="noopener"><img src="${LOGO}" alt="See It. Name It. Fight It." width="64" height="52"></a>`); }, 0);

  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt$ = v => '$' + Math.round(v).toLocaleString('en-US');
  const fmtN = v => Math.round(v).toLocaleString('en-US');
  const fmtK = v => {
    const a = Math.abs(v);
    if (a >= 1e6) return '$' + (v / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M';
    if (a >= 1e3) return '$' + Math.round(v / 1e3) + 'K';
    return '$' + Math.round(v);
  };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FULLM = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dlabel = s => { const [y, m, d] = s.split('-'); return `${MONTHS[+m - 1]} ${+d}, ${y}`; };
  const T = s => new Date(s + 'T12:00:00').getTime();
  const niceMax = v => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const poss = s => s + (s.endsWith('s') ? '’' : '’s');
  const V = (x, one, many) => (x && x.plural ? many : one);  // verb agreement for plural names like 'Republicans'
  function tipPos(tip, box, x, y) {
    const w = box.clientWidth, tw = tip.offsetWidth;
    let left = x + 14; if (left + tw > w) left = x - tw - 14; if (left < 0) left = 0;
    tip.style.left = left + 'px'; tip.style.top = Math.max(0, y - 10) + 'px';
  }
  const ratioText = r => (r >= 10 ? Math.round(r) : r.toFixed(1).replace(/\.0$/, '')) + '\u2011to\u20111';

  /* ================= INDEX (home + section pages) ================= */
  const idxEl = $('#index-data');
  if (idxEl) {
    const I = JSON.parse(idxEl.textContent), M = I.meta;
    const raceHref = (slug, depth) => `${depth ? '../' : ''}races/${slug}/index.html`;
    const card = (r, depth) => {
      const max = Math.max(r.r[1], r.d[1]) || 1;
      const line = (c, k) => `<span class="nm"><i class="dot ${k}"></i>${esc(c[0])}</span><span class="trk"><i style="width:${Math.max(1, c[1] / max * 100)}%;background:var(--${k === 'r' ? 'rep' : 'dem'})"></i></span><span class="amt">${fmtK(c[1])}</span>`;
      return `<a class="card" href="${raceHref(r.slug, depth)}" data-q="${esc((r.office + ' ' + r.r[0] + ' ' + r.d[0] + ' ' + (r.district || '')).toLowerCase())}"><div class="office">${esc(r.office)}<span>Spent since ${dlabel(r.since || M.cycle_start)} ›</span></div>
        <div class="cm">${line(r.r, 'r')}${line(r.d, 'd')}</div>
        <div class="foot num" title="Through ${dlabel(r.thru || M.period_end)}">Raised: ${fmtK(r.r[2])} (R) · ${fmtK(r.d[2])} (D)</div></a>`;
    };
    const asof = `<div class="asof">Total spent since ${dlabel(M.cycle_start)}, through the latest pre-election report both candidates filed</div>`;
    const foot = `<footer>Figures come from <a href="https://www.ethics.state.tx.us/search/cf/" target="_blank" rel="noopener">Texas Ethics Commission</a> filings, downloaded ${esc(M.data_downloaded)}, and from local filings for Tarrant County races. Records replaced by amended reports are left out. <a href="https://seeitnameitfightit.com" target="_blank" rel="noopener">${esc(M.org)}</a></footer>`;
    if (I.page === 'home') {
      // Home: three branches (Tarrant County, Elections, The Money Web). Offices, calendar and trend come from build_offices.py
      // and build_electorate.py; the section cards' counts from each builder.
      const S = Object.fromEntries(I.sections.map(s => [s.key, s])), O = I.offices, TR = I.trend;
      const today = new Date(); today.setHours(12, 0, 0, 0);
      const days = s => Math.round((new Date(s + 'T12:00:00') - today) / 864e5);
      const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dlong = s => { const d = new Date(s + 'T12:00:00'); return `${DOW[d.getDay()]}, ${FULLM[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; };
      const CAL = (I.calendar || []).filter(c => days(c.date) >= 0), NX = CAL[0];
      const PN = { D: 'Democrat', R: 'Republican' }, PC = { D: 'var(--dem)', R: 'var(--rep)' };
      const M2 = v => `${v >= 0 ? 'D' : 'R'}+${Math.abs(v).toFixed(1)}`;
      const n = k => S[k] && S[k].count;
      const nextHtml = NX ? `<section class="next-up" aria-labelledby="nx-h"><div><small>Next on the ballot</small><h2 id="nx-h">${dlong(NX.date)}</h2>
          <p>${esc(NX.label)}.${NX.detail && !/seats confirmed/.test(NX.detail) ? ` ${esc(NX.detail)}.` : ''}${O && O.may_fw && /#may/.test(NX.href || '') ? ' In Fort Worth alone, the mayor and every council seat are up.' : ''}</p>${NX.href ? `<a href="${NX.href}">${/#may/.test(NX.href) ? 'See every seat on the ballot' : 'See the seats'}</a>` : ''}</div>
          <div class="nu-n"><b class="num">${fmtN(days(NX.date))}</b><small>days away</small></div>
          <ul class="nu-list">${CAL.slice(1, 4).map(c => `<li><b>${dlabel(c.date)}</b><span>${esc(c.label.replace(/,? plus .*$/, '').replace(/, Tarrant County College and the water district$/, ' and more'))}</span></li>`).join('')}</ul></section>` : '';
      const branch = (href, eyebrow, title, stat, statTxt, text, go, extra = '') => `<div class="br-card"><a class="br-main" href="${href}"><span class="br-eye">${eyebrow}</span><b class="br-t">${title}</b>
          ${stat ? `<span class="br-stat"><b class="num">${stat}</b><span>${statTxt}</span></span>` : ''}<span class="br-x">${text}</span><span class="br-go">${go} ›</span></a>${extra}</div>`;
      const moneyLinks = [['explorer', 'Who funds Texas politics?'], ['web', 'The Money Web'], ['club', 'The Million Plus Club'], ['statewide', 'Statewide'], ['senate', 'Texas Senate'], ['house', 'Texas House'], ['sboe', 'State Board of Education'], ['courts', 'High courts'], ['local', 'Tarrant County races'], ['parties', 'County parties']]
        .filter(([k]) => k === 'explorer' || k === 'club' || (S[k] && S[k].count)).map(([k, l]) => `<a href="${k}/index.html">${l}</a>`).join('');
      const branches = `<section class="br" aria-label="Five ways in">
          ${branch('tarrant/index.html', 'Tarrant County', 'Who serves, and when they’re up', O && O.total, 'federal, state and county offices, from Congress to constable', 'Who holds every seat and when it’s next on the ballot · the election calendar · voter profiles for every district and precinct, with results back to 2000 and a precinct map', 'Explore Tarrant County')}
          ${branch('texas/index.html', 'Texas', 'Every county, 1992 to 2026', '254', 'counties, each with its own page', 'How every Texas county has voted in every November election on record, with the vote by race, who lives there, and how it compares with the state', 'Explore the counties')}
          ${branch('legislature/index.html', 'Legislature', 'The 90th session, bill by bill', '90th', 'Texas Legislature, opening Jan 12, 2027', 'Which bills are moving, who filed them, the deadlines they have to beat, and what the Tarrant delegation is carrying · updated daily', 'Track the bills')}
          ${branch('elections/index.html', 'Elections', '2026, and every election to come', n('turnout'), 'ballots cast in Nov 2026', 'Results and turnout by area · 2026 across Texas · seven statewide races · the March primaries · May 2027 next', 'See the elections')}
          ${branch('money/index.html', 'TX Campaign Finance', 'Who funds Texas politics', n('web'), 'major donors traced through every PAC and campaign in the Money Web', 'Search any candidate, PAC or party for its top donors, the Money Web, and the money in each race from statewide to county', 'Follow the money', moneyLinks ? `<div class="br-sub">${moneyLinks}</div>` : '')}</section>`;
      let changed = '';
      if (O && O.court && O.court.length) {
        const tally = k => { const d = O.court.filter(c => c[k] === 'D').length, r = O.court.filter(c => c[k] === 'R').length; return [Math.max(d, r), Math.min(d, r), d > r ? 'Democratic' : 'Republican']; };
        const [a, b, ma] = tally('was_p'), [c, d, mb] = tally('now_p');
        const flip = O.court.some(x => x.new);
        const h = ma !== mb || a !== c ? `In January, Commissioners Court goes from ${a}–${b} ${ma} to ${c}–${d} ${mb}` : `Commissioners Court stays ${c}–${d} ${mb}`;
        const also = [...(O.newcw || []).map(x => `${x.office === 'Criminal District Attorney' ? 'Criminal District Attorney' : x.office} ${x.name}`), O.tad && O.tad.length ? `${O.tad.length === 1 ? 'one' : O.tad.length} elected appraisal district director${O.tad.length === 1 ? '' : 's'}${O.tad_runoff ? ` (${O.tad_runoff === 2 ? 'two more seats go' : 'one more seat goes'} to a December 12 runoff)` : ''}` : ''].filter(Boolean);
        changed = `<section aria-labelledby="chg-h"><div class="eyebrow"><span>What changed in November</span></div><h2 id="chg-h">${esc(h)}</h2>
          <p class="sub">Official canvassed results. New officeholders take office January 1, 2027.</p>
          <div class="court">${O.court.map(x => `<a class="court-seat" href="tarrant/index.html#g-countywide" style="border-top-color:${PC[x.now_p] || 'var(--rule)'}"><small>${esc(x.office)}</small><b>${esc(x.now)}</b><small style="${x.new ? `color:${PC[x.now_p]};font-weight:600` : ''}">${PN[x.now_p] || ''} · ${x.new ? 'new' : `term ends ${x.term}`}</small></a>`).join('')}</div>
          ${flip && also.length ? `<p class="note">Also new in January: ${esc(also.slice(0, -1).join(', '))}${also.length > 1 ? ', and ' : ''}${esc(also[also.length - 1])}. <a href="tarrant/index.html">Every countywide office</a></p>` : ''}</section>`;
      }
      const trend = TR && TR.g02 != null && TR.g26 != null ? `<section class="panel tr-teaser" aria-labelledby="tr-h"><h2 id="tr-h">Tarrant moved ${Math.abs(TR.g26 - TR.g02).toFixed(0)} points toward ${TR.g26 >= TR.g02 ? 'Democrats' : 'Republicans'} in midterms since 2002</h2>
          <p class="sub">From ${M2(TR.g02)} in the 2002 governor’s race to ${M2(TR.g26)} in 2026.${TR.p00 != null && TR.p24 != null ? ` For president, from ${M2(TR.p00)} in 2000 to ${M2(TR.p24)} in 2024.` : ''}</p>
          <a href="electorate/index.html">See every district’s trend and the precinct map</a></section>` : '';
      $('#app').innerHTML = `<header class="home-h"><div class="eyebrow"><span>Tarrant County, by the numbers</span></div>
          <h1>Who holds power in Tarrant County, how they got there, and who paid for it</h1>
          <p class="dek">A running record of the elected offices that represent Tarrant County, the elections that fill them back to 2000, and the money behind the races. Updated as results, filings and new terms come in.</p></header>
        ${nextHtml}${branches}${changed}${trend}
        <section aria-label="Find a race"><h2>Find a 2026 race</h2><label class="srch"><span>Find a race</span><input id="q" type="search" placeholder="District number or candidate name" autocomplete="off"></label><ul class="hits" id="hits"></ul></section>
        <footer>Sources: Tarrant County Elections (precinct results, voter file and the roster of elected officials), <a href="https://www.ethics.state.tx.us/search/cf/" target="_blank" rel="noopener">Texas Ethics Commission</a> filings and local campaign finance reports, and Texas Legislative Council precinct maps. Tarrant County results are the official canvass; statewide results are unofficial until the state canvass. <a href="https://seeitnameitfightit.com" target="_blank" rel="noopener">${esc(M.org)}</a></footer>`;
      const q = $('#q'), hits = $('#hits'), label = Object.fromEntries(I.sections.map(s => [s.key, s.label]));
      q.addEventListener('input', () => {
        const v = q.value.trim().toLowerCase(); if (!v) { hits.innerHTML = ''; return; }
        const m = I.races.filter(r => (r.office + ' ' + r.r + ' ' + r.d + ' ' + (r.district || '')).toLowerCase().includes(v) || String(r.district) === v).slice(0, 12);
        hits.innerHTML = m.length ? m.map(r => `<li><a href="races/${r.slug}/index.html"><b>${esc(r.office)}</b><small>${esc(r.r)} (R) vs. ${esc(r.d)} (D) · ${esc(label[r.group])}</small></a></li>`).join('') : '<li class="none">No matching races yet.</li>';
      });
      return;
    }
    if (I.page === 'section') {
      const S = I.section, list = I.races;
      $('#app').insertAdjacentHTML('beforeend', `<header><div class="eyebrow"><span>${esc(M.org)}</span><span>${esc(M.election)}</span></div>
        <h1>${esc(S.label)}</h1><p class="dek">${esc(S.desc)}</p>${asof}</header>
        ${list.length > 8 ? `<section aria-label="Filter"><label class="srch"><span>Filter</span><input id="f" type="search" placeholder="District number or candidate name" autocomplete="off"></label></section>` : ''}
        <section class="idx-list" id="list" aria-label="Races">${list.length ? list.map(r => card(r, 1)).join('') : '<p class="note">Races for this section are coming soon.</p>'}</section>${foot}`);
      const f = $('#f'); if (f) f.addEventListener('input', () => { const v = f.value.trim().toLowerCase();
        document.querySelectorAll('#list .card').forEach(c => { c.hidden = !!v && !c.dataset.q.includes(v); }); });
      return;
    }
    return;
  }

  /* ================= RACE ================= */
  const dataEl = $('#race-data'); if (!dataEl) return;
  const D = JSON.parse(dataEl.textContent), M = D.meta, R = D.r, Dm = D.d;
  const LOCAL = !!D.local, CYC_FROM = D.local ? (D.since || M.cycle_start) : M.cycle_start, SINCE = LOCAL ? `in county reports since ${dlabel(D.since || M.period_end)}` : `since ${dlabel(M.cycle_start)}`, CYC = LOCAL ? 'in county reports on file' : 'this cycle';
  const C = { r: R, d: Dm };

  // ---- headline & dek
  const lead = R.period.spent >= Dm.period.spent ? 'r' : 'd', trail = lead === 'r' ? 'd' : 'r';
  const a = C[lead].period.spent, b = C[trail].period.spent, gap = a - b, ratio = b > 0 ? a / b : Infinity;
  let h1;
  // the election is over (Nov 3, 2026): money lines in the past tense, and the result first where we have it
  if (ratio < 1.2) h1 = `${fmt$(gap)} separated ${R.short} and ${Dm.short} in spending`;
  else if (ratio >= 3) h1 = `${C[lead].short} outspent ${C[trail].short} ${ratio === Infinity ? `${fmtK(a)} to $0` : ratioText(ratio)}`;
  else h1 = `${C[lead].short} outspent ${C[trail].short}, ${fmtK(a)} to ${fmtK(b)}`;
  const RES = D.electorate && (D.electorate.last || []).find(r => r.key === 'g26');
  const dlead = R.period.donors >= Dm.period.donors ? 'r' : 'd', dtrail = dlead === 'r' ? 'd' : 'r';
  const dr = C[dtrail].period.donors ? C[dlead].period.donors / C[dtrail].period.donors : 0;
  let dek = `${R.short} had <b class="num">${fmtN(R.period.donors)}</b> donors this cycle. ${Dm.short} had <b class="num">${fmtN(Dm.period.donors)}</b>.`;
  if (dr >= 2) dek += ` That’s ${dr >= 10 ? Math.round(dr) : dr.toFixed(1).replace(/\.0$/, '')} times as many for ${C[dlead].short}.`;
  const rlead = R.period.raised >= Dm.period.raised ? 'r' : 'd';
  dek += ` ${C[rlead].short} raised more: ${fmtK(C[rlead].period.raised)} to ${fmtK(C[rlead === 'r' ? 'd' : 'r'].period.raised)}.`;
  const SWD = D.statewide;                     // Nov 2026 statewide results (unofficial), from statewide26.py
  if (SWD && SWD.cands && SWD.cands.length >= 2) {
    const sd = SWD.cands.find(x => x[1] === 'DEM'), sr = SWD.cands.find(x => x[1] === 'REP'), tt = SWD.total || 1;
    if (sd && sr) {
      const dw = sd[2] >= sr[2], W_ = dw ? Dm : R, L_ = dw ? R : Dm, wv = dw ? sd[2] : sr[2], lv = dw ? sr[2] : sd[2];
      const T_ = SWD.tarrant, td = T_ && T_.cands.find(x => x[1] === 'DEM'), tr = T_ && T_.cands.find(x => x[1] === 'REP');
      const tl = td && tr ? (() => { const tw = td[2] >= tr[2], t2 = T_.total || 1; return `; in Tarrant County, ${esc((tw ? Dm : R).short)} won ${(Math.max(td[2], tr[2]) / t2 * 100).toFixed(1)}% to ${(Math.min(td[2], tr[2]) / t2 * 100).toFixed(1)}%`; })() : '';
      dek = `Unofficial results: ${esc(W_.short)} ${fmtN(wv)}, ${esc(L_.short)} ${fmtN(lv)} across Texas${tl}. Over the cycle, ${esc(h1)}. ` + dek;
      h1 = `${W_.short} beat ${L_.short}, ${(wv / tt * 100).toFixed(1)}% to ${(lv / tt * 100).toFixed(1)}%`;
    }
  }
  if (RES) {
    const rd = RES.cands.find(x => x[1] === 'DEM'), rr = RES.cands.find(x => x[1] === 'REP'), t2 = (rd ? rd[2] : 0) + (rr ? rr[2] : 0) || 1;
    if (rd && rr) {
      const dw = rd[2] >= rr[2], W_ = dw ? Dm : R, L_ = dw ? R : Dm, wv = dw ? rd[2] : rr[2], lv = dw ? rr[2] : rd[2];
      dek = `Unofficial results: ${esc(W_.short)} ${fmtN(wv)}, ${esc(L_.short)} ${fmtN(lv)}. Over the cycle, ${esc(h1)}. ` + dek;
      h1 = `${W_.short} beat ${L_.short}, ${(wv / t2 * 100).toFixed(1)}% to ${(lv / t2 * 100).toFixed(1)}%`;
    }
  }

  // ---- tape
  const tape = [
    ['Raised this cycle', 'raised', fmt$, true], ['Spent this cycle', 'spent', fmt$, false], ['Donors this cycle', 'donors', fmtN, true],
    ['Cash on hand at close', 'coh', fmt$, true], ['Loans owed at close', 'loans', fmt$, false], ['Median contribution', 'median', fmt$, false]
  ].map(([label, k, f, mark]) => {
    const rv = R.period[k], dv = Dm.period[k];
    const show = (c, v) => c.status === 'none' ? '<span class="na">—</span>' : f(v);
    return `<div class="row"><div class="v r${mark && rv > dv ? ' win' : ''}">${show(R, rv)}</div><div class="lbl">${label}</div><div class="v d${mark && dv > rv ? ' win' : ''}">${show(Dm, dv)}</div></div>`;
  }).join('');

  const flag = c => c.status === 'late' ? `<span class="flag">No 30-day report · figures through ${dlabel(c.period_end)}</span>` : c.status === 'none' ? '<span class="flag">No reports on file</span>' : '';
  const notes = (D.notes || []).map(n => `<p>${esc(n)}</p>`).join('');
  const periodStart = M.period_label;

  // ---- how Texas voted (statewide races): statewide, Tarrant, and counties grouped by the 2024 presidential vote
  const swHtml = (() => {
    if (!SWD || !SWD.cands) return '';
    const mgn = (d, r) => { const g = (d - r) / ((d + r) || 1) * 100; return `${g >= 0 ? 'D' : 'R'}+${Math.abs(g).toFixed(1)}`; };
    const seg = (v, col, fg, txt) => v > 0 ? `<div class="sb-seg" style="flex:${v} 1 0;background:${col};color:${fg}">${v >= .12 ? txt : ''}</div>` : '';
    const row = (lab, d, r, o, sub, big) => { const t = d + r + o || 1;
      return `<div class="sb-row"><div class="sb-label"><b>${lab}</b><span class="num">${sub}</span></div><div class="sb-track" style="height:${big ? 26 : 20}px">${seg(d / t, 'var(--dem)', '#fff', `D ${(d / t * 100).toFixed(0)}%`)}${seg(o / t, 'var(--grid)', 'var(--ink)', '')}${seg(r / t, 'var(--rep)', '#fff', `R ${(r / t * 100).toFixed(0)}%`)}</div></div>`; };
    const pick = (cs, p) => (cs.find(x => x[1] === p) || [0, 0, 0])[2];
    const sd = pick(SWD.cands, 'DEM'), sr = pick(SWD.cands, 'REP'), so = SWD.total - sd - sr;
    const h24 = SWD.harris24 != null ? `2024 president: ${mgn(SWD.harris24, 1 - SWD.harris24)}` : '';
    const T_ = SWD.tarrant, Dn = SWD.cands.find(x => x[1] === 'DEM'), Rn = SWD.cands.find(x => x[1] === 'REP');
    const dShort = Dm.short, rShort = R.short, won = sd >= sr ? dShort : rShort;
    let out = row('Texas', sd, sr, so, `${fmtN(SWD.total)} votes · ${mgn(sd, sr)}${h24 ? ` · ${h24}` : ''}`, true);
    if (T_) { const td = pick(T_.cands, 'DEM'), tr = pick(T_.cands, 'REP'); out += row('Tarrant County', td, tr, T_.total - td - tr, `${fmtN(T_.total)} votes · ${mgn(td, tr)}`, true); }
    out += `<p class="note" style="margin:14px 0 4px"><b>Counties grouped by the 2024 presidential vote</b> (the margin, then Trump–Harris 2024 in the same counties)</p>`;
    out += SWD.groups.filter(g => g.counties).map(g => row(`${g.label} <small style="font-weight:400;color:var(--ink-3)">${g.counties} counties</small>`, g.d, g.r, g.other, `${mgn(g.d, g.r)} · 2024: ${mgn(g.d24, g.r24)}`)).join('');
    const sh = SWD.groups.filter(g => g.counties && g.d24 + g.r24).map(g => ((g.d - g.r) / ((g.d + g.r) || 1) - (g.d24 - g.r24) / (g.d24 + g.r24)) * 100);
    const lo = Math.min(...sh), hi = Math.max(...sh);
    return `<section aria-labelledby="sw-h"><h2 id="sw-h">${esc(won)} won ${sd >= sr ? SWD.d_counties : SWD.r_counties} of Texas’s ${SWD.n_counties} counties${sd >= sr && SWD.flips ? `, including ${SWD.flips} that Trump carried in 2024` : ''}</h2>
      <p class="sub">Unofficial election-night results by county.${sd >= sr && SWD.flip_top && SWD.flip_top.length ? ` The biggest of those ${SWD.flips}: ${SWD.flip_top.slice(0, 6).map(esc).join(', ')}.` : ''}${sh.length && lo > 0 ? ` Every group of counties moved toward Democrats compared with the 2024 presidential race, by ${lo.toFixed(0)} to ${hi.toFixed(0)} points on the margin; the biggest move was in the counties where ${(() => { const gs = SWD.groups.filter(g => g.counties && g.d24 + g.r24), g = gs[sh.indexOf(hi)]; return g.label === 'Harris won' ? 'Harris won' : `Trump won ${g.label.replace('Trump ', '')}`; })()} in 2024.` : ''}</p>
      <div class="sizebar">${out}</div>
      <div class="sb-key">${SWD.cands.filter(c => c[2] > 0).slice(0, 4).map(c => `<span>${c[1] === 'DEM' ? '<i class="dot d"></i>' : c[1] === 'REP' ? '<i class="dot r"></i>' : '<i class="sw" style="background:var(--grid)"></i>'}${esc(c[0].replace(/\s*\(I\)/, ''))} <b class="num">${fmtN(c[2])}</b></span>`).join('')}</div>
      <p class="note">Margins are Democrat minus Republican, as a share of the two of them; gray is third-party candidates. Counties are grouped by Donald Trump’s share of the Trump + Harris vote in 2024 (Texas Secretary of State canvass). Source: statewide election-night results by county (unofficial, all 254 counties); official totals come with the state canvass.</p>${MARK}</section>`;
  })();
  // ---- who votes here (totals from the county voter file; see build_electorate.py)
  const W = D.electorate, perV = v => '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
  const wp = (a, b) => b && a != null ? Math.round(a / b * 100) + '%' : '—', wn = v => v == null ? 'fewer than 10' : fmtN(v);
  // 2026 voters so far by primary history, next to the last November result for this office (see build_electorate.py)
  const whoBars = () => {
    const SF = W.so_far, ok = a => a && a.length === 3 && a.every(v => v != null), sum = a => a[0] + a[1] + a[2];
    if (!SF || !ok(SF.lean) || sum(SF.lean) < 50) return '';
    const gt = (d, r) => `${d >= r ? 'D' : 'R'}+${(Math.abs(d - r) * 100).toFixed(1)}`;
    const seg = (v, col, txt, fg) => v > 0 ? `<div class="sb-seg" style="flex:${v} 1 0;background:${col};color:${fg}">${v >= .12 ? txt + ' ' + Math.round(v * 100) + '%' : ''}</div>` : '';
    const bar = (lab, sub, d, n, r, nl) => `<div class="sb-row"><div class="sb-label"><b>${esc(lab)}</b><span class="num">${sub}</span></div><div class="sb-track" style="height:22px">${seg(d, 'var(--dem)', 'D', '#fff')}${seg(n, 'var(--grid)', nl, 'var(--ink)')}${seg(r, 'var(--rep)', 'R', '#fff')}</div></div>`;
    const lean = (lab, a) => { const t = sum(a); return bar(lab, `${fmtN(t)} · ${gt(a[0] / t, a[1] / t)}`, a[0] / t, a[2] / t, a[1] / t, 'Neither'); };
    const allIn = SF.through && SF.through >= '2026-11-03';           // Election Day voters are in
    let out = lean(allIn ? 'All 2026 voters' : '2026 voters so far', SF.lean);
    const L22 = allIn && ok(SF.lean22all) ? ['All 2022 voters', SF.lean22all] : ['2022 early and mail voters', SF.lean22];   // like with like
    if (ok(L22[1]) && sum(L22[1]) >= 50) out += lean(L22[0], L22[1]);
    // this office's own 2026 race (election-night results), then its last contested race before 2026 (or the 2024 presidential)
    const resBar = (lab, C) => {
      const t = C.total || 1, d = C.cands.find(x => x[1] === 'DEM'), r = C.cands.find(x => x[1] === 'REP'), oth = C.cands.filter(x => x !== d && x !== r);
      const ov = oth.reduce((a, x) => a + x[2], 0), ol = oth.length === 1 && oth[0][0] !== 'Others' ? oth[0][0].split(' ').pop() : 'Other';
      const top = [...C.cands].filter(x => x[0] !== 'Others').sort((a, b) => b[2] - a[2]);
      const mg = d && r ? gt(d[2] / t, r[2] / t) : top.length > 1 ? `${top[0][0].split(' ').pop()} +${((top[0][2] - top[1][2]) / t * 100).toFixed(1)}` : top.length ? `${top[0][0].split(' ').pop()} unopposed` : '';
      return bar(lab, `${fmtN(C.total)} votes · ${mg}`, d ? d[2] / t : 0, ov / t, r ? r[2] / t : 0, ol);
    };
    const N = (W.last || []).find(r => r.key === 'g26') || null;
    const L = (W.last || []).find(r => r.contested && r.key !== 'g26') || null, P = !L && W.r24 ? W.r24 : null, C = L || P;
    if (N) out += resBar(`Result: ${N.contest}, 2026${N.official === false ? ' (unofficial)' : ''}`, N);
    if (C) out += resBar(`Result: ${L ? `${L.contest}, ${L.short}` : 'President, 2024'}`, C);
    return `<h3 style="margin:20px 0 4px">${allIn ? 'Who voted' : 'Who has voted'}, by primary history${SF.through ? ` <small style="font-weight:400;color:var(--ink-3)">${allIn ? 'early, mail and Election Day voters' : `early and mail voting through ${dlabel(SF.through)}`}</small>` : ''}</h3><div class="sizebar">${out}</div>
      <p class="note">The most recent party primary each voter chose since 2022: Democratic, Republican, or neither. A primary ballot is not a November vote; the large 2026 Democratic primary also makes 2026 voters look more Democratic on this measure.${N ? ` The 2026 result bar is the county’s ${N.official === false ? 'unofficial election-night count; official totals come with the canvass' : 'official canvass'}.` : ''}${C ? ` The ${N ? 'final' : 'last'} bar is the actual November result ${L ? `the last time this office was contested${L.same_lines === false ? ' (under the district lines of that election)' : ''}` : 'in the 2024 presidential race'}, for comparison.` : ''}</p>`;
  };
  // primary history (D / neither / R) of each early-voting day's voters here, as 100% bars building to Election Day
  const dayLeanHtml = (SF, where, refs) => {
    if (!SF || !SF.days || !SF.days.length || !SF.day1) return '';
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const d0 = new Date(SF.day1 + 'T12:00:00'), dd = i => { const d = new Date(d0); d.setDate(d.getDate() + i); return `${MON[d.getMonth()]} ${d.getDate()}`; };
    const z = v => v == null ? 0 : v, tot = r => r ? z(r[0]) + z(r[1]) + z(r[2]) : 0, ok = r => tot(r) >= 50;
    const P = (r, i) => z(r[i]) / (tot(r) || 1), mg = r => { const g = (P(r, 0) - P(r, 1)) * 100; return `${g >= 0 ? 'D' : 'R'}+${Math.abs(g).toFixed(1)}`; };
    const f = v => Math.round(v).toLocaleString('en-US'), p1 = x => (x * 100).toFixed(1) + '%';
    const segs = r => [[P(r, 0), 'var(--dem)', '#fff'], [P(r, 2), 'var(--grid)', 'var(--ink)'], [P(r, 1), 'var(--rep)', '#fff']];
    const tip = s => s.r ? (ok(s.r) ? `${s.lab}${s.sub ? ` (${s.sub})` : ''}: ${f(tot(s.r))} voters · D ${p1(P(s.r, 0))} · Neither ${p1(P(s.r, 2))} · R ${p1(P(s.r, 1))} · ${mg(s.r)}` : `${s.lab}: fewer than 50 voters`) : `${s.lab}: still to come`;
    const build = arr => {
      const sl = Array.from({ length: 12 }, (_, i) => ({ lab: `Day ${i + 1}`, sm: String(i + 1), sub: dd(i), r: arr[i] || null, fut: i >= arr.length }));
      sl.push({ lab: 'Election Day', sm: 'ED', sub: 'Nov 3', r: arr[12] || null, fut: !arr[12], gap: true });
      (refs || []).forEach(([lab, sm, r], i) => r && sl.push({ lab, sm, sub: '', r, ref: true, gap: i === 0 }));
      // columns (wide screens)
      const W = 680, H = 290, m = { l: 34, r: 2, t: 20, b: 38 }, ng = sl.filter(x => x.gap).length, gw = (W - m.l - m.r) / (sl.length + ng * 0.6), bw = Math.min(40, gw * 0.78), ch = H - m.t - m.b;
      let x = m.l, svg = '';
      sl.forEach(s => { if (s.gap) x += gw * 0.6; const cx = x + gw / 2, x0 = cx - bw / 2;
        if (!s.r || !ok(s.r)) svg += `<rect x="${x0}" y="${m.t}" width="${bw}" height="${ch}" fill="none" stroke="var(--grid)" stroke-dasharray="3 3"><title>${tip(s)}</title></rect>` + (s.r && !s.fut ? `<text x="${cx}" y="${m.t + ch / 2}" text-anchor="middle" font-size="9" fill="var(--ink-3)">few</text>` : '');
        else { let y = m.t + ch; svg += `<g opacity="${s.ref ? .75 : 1}"><title>${tip(s)}</title>` + segs(s.r).map(([v, col, fg]) => { const h = v * ch; y -= h;
            return `<rect x="${x0}" y="${y.toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" fill="${col}"/>` + (h >= 15 ? `<text x="${cx}" y="${(y + h / 2 + 4).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${fg}" class="num">${Math.round(v * 100)}</text>` : ''); }).join('') + '</g>'
            + `<text x="${cx}" y="${m.t - 6}" text-anchor="middle" font-size="9.5" fill="var(--ink-2)" class="num">${mg(s.r)}</text>`; }
        svg += `<text x="${cx}" y="${H - 21}" text-anchor="middle" font-size="10.5" fill="${s.fut && !s.ref ? 'var(--ink-3)' : 'var(--ink-2)'}">${s.sm}</text><text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="9" fill="var(--ink-3)">${s.ref ? '' : s.sub}</text>`;
        x += gw; });
      svg += [0, .5, 1].map(v => `<text x="${m.l - 5}" y="${(m.t + (1 - v) * ch + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--ink-3)" class="num">${v * 100}%</text>`).join('');
      const cols = `<svg class="dl-cols" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Primary history of each early-voting day's voters, as shares adding to 100%">${svg}</svg>`;
      // rows (phones)
      const rows = `<div class="dl-rows sizebar">${sl.filter(s => !s.fut || s.lab === 'Election Day').map(s => `<div class="sb-row" style="margin:${s.gap ? '12px' : '3px'} 0 3px" title="${tip(s)}"><div class="sb-label"><b>${s.lab}${s.sub ? ` <small style="font-weight:400;color:var(--ink-3)">${s.sub}</small>` : ''}</b><span class="num">${s.r && ok(s.r) ? `${f(tot(s.r))} · ${mg(s.r)}` : s.r ? 'fewer than 50' : ''}</span></div>
        <div class="sb-track" style="height:18px;${s.r && ok(s.r) ? '' : 'background:none;border:1px dashed var(--grid)'}${s.ref ? ';opacity:.75' : ''}">${s.r && ok(s.r) ? segs(s.r).map(([v, col, fg]) => v > 0 ? `<div class="sb-seg" style="flex:${v} 1 0;background:${col};color:${fg}">${v >= .12 ? Math.round(v * 100) + '%' : ''}</div>` : '').join('') : ''}</div></div>`).join('')}</div>`;
      return cols + rows;
    };
    const last = SF.days.at(-1), n = SF.days.length, prev = SF.days[n - 2];
    const e0 = n > 12 && SF.cum && SF.cum[11];
    const h = n > 12 && ok(last) ? `On Election Day ${where}, ${Math.round(P(last, 0) * 100)}% of in-person voters chose a Democratic primary last, ${Math.round(P(last, 2) * 100)}% neither, ${Math.round(P(last, 1) * 100)}% Republican (${mg(last)}${e0 && ok(e0) ? `, against ${mg(e0)} for everyone who voted early or by mail` : ''})`
      : ok(last) ? `Day ${n} here: ${Math.round(P(last, 0) * 100)}% of the day’s in-person voters chose a Democratic primary last, ${Math.round(P(last, 2) * 100)}% neither, ${Math.round(P(last, 1) * 100)}% Republican (${mg(last)}${prev && ok(prev) ? `, against ${mg(prev)} on Day ${n - 1}` : ''})` : 'Who voted each day, by primary history';
    const id = 'dl' + Math.random().toString(36).slice(2, 7);
    return `<style>.dl-rows{display:none!important}@media (max-width:599px){.dl-cols{display:none!important}.dl-rows{display:block!important}}</style>
      <h3 style="margin:22px 0 4px">${h}</h3>
      <p class="note" style="margin-top:0">Each early-voting day ${where}, by the most recent party primary each voter chose since 2022. “Each day on its own” counts only that day’s in-person voters; “Running total” adds them up, mail ballots included.${n > 12 ? ' The Election Day bar is the county’s list of Election Day in-person voters (from the county’s voter list; provisional and late mail ballots are not in it).' : ''} Days with fewer than 50 voters are left blank.</p>
      <div class="seg" role="group" aria-label="Voters shown" id="${id}"><button type="button" aria-pressed="true" data-m="d">Each day on its own</button><button type="button" aria-pressed="false" data-m="c">Running total</button></div>
      <div class="chart" data-dl="${id}" data-m="d">${build(SF.days)}</div><div class="chart" data-dl="${id}" data-m="c" hidden>${build(SF.cum || [])}</div>
      <div class="sb-key"><span><i class="sw" style="background:var(--dem)"></i>Democratic primary</span><span><i class="sw" style="background:var(--grid)"></i>Neither</span><span><i class="sw" style="background:var(--rep)"></i>Republican primary</span></div>
      <p class="note">A primary ballot is not a November vote.${(refs || []).some(r => r[2]) ? ' The bars on the right are for comparison.' : ''}</p>`;
  };
  document.addEventListener('click', e => { const b = e.target.closest('button[data-m]'); const g = b && b.parentElement; if (!g || !g.id || !g.id.startsWith('dl')) return;
    g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    document.querySelectorAll(`[data-dl="${g.id}"]`).forEach(c => { c.hidden = c.dataset.m !== b.dataset.m; }); });
  // "what if" sliders: how the votes cast so far would add up under the reader's own assumptions about crossover and the Neither break
  const scenarioHtml = (lean, o) => {
    if (!lean || lean.length !== 3 || lean.some(v => v == null) || lean[0] + lean[1] + lean[2] < 100) return '';
    const id = 'sc' + Math.random().toString(36).slice(2, 7);
    // starting points: D-primary 99%; R-primary 100 minus (3-point base + this area's governor crossover), rounded up;
    // Neither at the share that reproduces the actual result here, when there is one
    const gx = o && o.gx != null && isFinite(o.gx) ? o.gx : null, rl = gx != null ? Math.max(50, Math.min(100, 100 - Math.ceil(3 + gx))) : 95;
    let nd0 = 50;
    if (o && o.actual) { const [Dl, Rl, Nl] = lean, Tl = Dl + Rl + Nl, p0 = (o.actual[1] * Tl - .99 * Dl - (1 - rl / 100) * Rl) / Nl; if (Nl && p0 >= 0 && p0 <= 1) nd0 = Math.round(p0 * 100); }
    const defNote = gx != null ? ` The Republican-primary slider starts at ${rl}%: a 3-point base crossover plus the ${gx >= 0 ? '' : '−'}${Math.abs(gx).toFixed(1)}-point governor crossover here (the governor’s margin minus the County Judge margin), rounded up.${o && o.actual && nd0 !== 50 ? ` Neither starts at ${nd0}%, the share that matches the actual ${esc(o.actual[0])} result.` : ''}` : '';
    const sl = (k, lab, v, min) => `<label style="display:block;margin:10px 0 2px"><span style="display:flex;justify-content:space-between;gap:8px"><span>${lab}</span><b class="num" data-scv="${k}">${v}%</b></span>
      <input type="range" min="${min}" max="100" step="1" value="${v}" data-sck="${k}" style="width:100%;accent-color:var(--ink)" aria-label="${lab}"></label>`;
    return `<div class="panel" id="${id}" data-sc="${lean.join(',')}" data-def="99,${rl},${nd0}"${o && o.actual ? ` data-act="${esc(o.actual[0])}|${o.actual[1]}"` : ''} style="margin-top:18px">
      <h3 style="margin-top:0">What if? Add up the 2026 vote your way</h3>
      <p class="note" style="margin-top:0">Move the sliders to set how each group votes${o && o.where ? ' ' + o.where : ''}. Every voter is grouped by the most recent party primary they chose since 2022. It counts the voters on record${o && o.through ? `, through ${o.through}` : ''}. It is not how anyone actually voted: ballots are secret.${defNote}${o && o.actual ? ' Compare the result with the actual one below.' : ''}</p>
      ${sl('d', 'Democratic primary voters who vote Democratic', 99, 50)}
      ${sl('r', 'Republican primary voters who vote Republican', rl, 50)}
      ${sl('n', 'Voters with neither primary who vote Democratic', nd0, 0)}
      <div data-sco style="margin-top:14px"></div>
      <p class="note"><button type="button" data-screset style="font:inherit;cursor:pointer;background:none;border:0;padding:0;text-decoration:underline;color:inherit">Reset</button> · Third-party and write-in votes are left out.</p></div>`;
  };
  // the actual result, and the Neither share that reproduces it at the chosen loyalty settings
  const actualHtml = (box, D, R, N, a, b) => {
    const A = box.dataset.act; if (!A || !N) return '';
    const i = A.lastIndexOf('|'), lab = A.slice(0, i), ds = +A.slice(i + 1), g = (2 * ds - 1) * 100;
    const p = (ds * (D + R + N) - D * a - R * (1 - b)) / N, ok = p >= 0 && p <= 1;
    return `<p class="note" style="margin:10px 0 0;padding-top:8px;border-top:1px solid var(--rule)"><b>Actual result, ${esc(lab)}: ${g >= 0 ? 'D' : 'R'}+${Math.abs(g).toFixed(1)}</b> (two-party). ${ok
      ? `With Democratic primary voters at ${Math.round(a * 100)}% and Republican primary voters at ${Math.round(b * 100)}%, voters with neither primary would have had to vote about <b>${Math.round(p * 100)}%</b> Democratic to produce it. <button type="button" data-scmatch="${Math.round(p * 100)}" style="font:inherit;cursor:pointer;background:none;border:0;padding:0;text-decoration:underline;color:inherit">Set the Neither slider to match</button>`
      : 'No Neither share matches it at these loyalty settings.'} This is an estimate from totals; ballots are secret.</p>`;
  };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-scmatch]'); if (!b) return; const box = b.closest('[data-sc]');
    box.querySelector('[data-sck="n"]').value = b.dataset.scmatch; scenarioDraw(box); });
  const scenarioDraw = box => {
    const [D, R, N] = box.dataset.sc.split(',').map(Number), v = k => +box.querySelector(`[data-sck="${k}"]`).value / 100;
    const a = v('d'), b = v('r'), c = v('n'), dv = D * a + R * (1 - b) + N * c, rv = D * (1 - a) + R * b + N * (1 - c), t = dv + rv || 1;
    box.querySelectorAll('[data-sck]').forEach(i => { box.querySelector(`[data-scv="${i.dataset.sck}"]`).textContent = i.value + '%'; });
    const f = x => Math.round(x).toLocaleString('en-US'), m = (dv - rv) / t * 100, lead = dv >= rv ? 'D' : 'R';
    box.querySelector('[data-sco]').innerHTML = `<div class="sb-track" style="height:26px"><div class="sb-seg" style="flex:${dv / t} 1 0;background:var(--dem);color:#fff">D ${(dv / t * 100).toFixed(1)}%</div><div class="sb-seg" style="flex:${rv / t} 1 0;background:var(--rep);color:#fff">R ${(rv / t * 100).toFixed(1)}%</div></div>
      <p style="margin:8px 0 0"><b>${Math.abs(m) < 0.05 ? 'Dead even' : `${lead}+${Math.abs(m).toFixed(1)}`}</b>${Math.abs(m) < 0.05 ? '' : `, a lead of <b class="num">${f(Math.abs(dv - rv))}</b> votes`}: about <span class="num">${f(dv)}</span> Democratic to <span class="num">${f(rv)}</span> Republican, out of <span class="num">${f(D + R + N)}</span> voters.</p>${actualHtml(box, D, R, N, a, b)}`;
  };
  document.addEventListener('input', e => { const i = e.target; if (!i.dataset || !i.dataset.sck) return; scenarioDraw(i.closest('[data-sc]')); });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-screset]'); if (!b) return; const box = b.closest('[data-sc]');
    const df = (box.dataset.def || '99,95,50').split(',').map(Number);
    box.querySelectorAll('[data-sck]').forEach(i => { i.value = i.dataset.sck === 'n' ? df[2] : i.dataset.sck === 'd' ? df[0] : df[1]; }); scenarioDraw(box); });
  const scenarioInit = () => document.querySelectorAll('[data-sc]').forEach(scenarioDraw);
  setTimeout(scenarioInit, 0);
  // who voted, by age, sex and estimated race: all voters so far, or one early-voting day (in person) or mail ballots alone
  const demoDayHtml = (SF, G, bands, o) => {
    if (!SF || !SF.age || !SF.sex || !G || !G.age || !G.sex || !bands) return '';
    const z = v => v == null ? 0 : v, T = a => (a || []).reduce((s, v) => s + z(v), 0) || 1;
    const fN = v => Math.round(v).toLocaleString('en-US'), p0 = (a, b) => b && a != null ? Math.round(a / b * 100) + '%' : '—';
    const r10 = v => v == null || v < 10 ? '<10' : (Math.round(v / 10) * 10).toLocaleString('en-US');
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dlb = i => { const d = new Date((SF.day1 || '2026-10-19') + 'T12:00:00'); d.setDate(d.getDate() + i); return `${WD[d.getDay()]} ${MON[d.getMonth()]} ${d.getDate()}`; };
    const rc = !!(SF.race && G.race), RL = ['Hispanic', 'White', 'Black', 'Asian or Pacific Islander', 'Other or multiracial'];
    const groups = [['Age on Election Day', 'age', bands], ['Sex, as recorded', 'sex', ['Women', 'Men', 'Not recorded']]].concat(rc ? [['Race and ethnicity, estimated', 'race', RL]] : []);
    const view = (V, all) => {          // V: {age, sex, race} for the voters shown
      const grp = l => `<tr><th colspan="${all ? 5 : 5}" style="text-align:left;padding-top:12px">${l}</th></tr>`;
      const body = groups.map(([h, k, labs]) => !V[k] ? '' : grp(h) + labs.map((l, i) => { const v = V[k][i], g = G[k][i], est = k === 'race';
        return `<tr><td style="overflow-wrap:normal">${l}</td><td class="r num">${est ? r10(v) : v == null ? '<10' : fN(v)}</td><td class="r num">${p0(v, T(V[k]))}</td>`
          + (all ? `<td class="r num">${p0(g, T(G[k]))}</td><td class="r num">${g && v != null ? p0(v, g) : '—'}</td>` : `<td class="r num">${p0(SF[k][i], T(SF[k]))}</td><td class="r num">${p0(g, T(G[k]))}</td>`) + '</tr>'; }).join('')).join('');
      const head = all ? '<th class="r">Voted</th><th class="r">Share of voters</th><th class="r">Share of active voters</th><th class="r">Turnout</th>'
                       : '<th class="r">Voters</th><th class="r">Share of these voters</th><th class="r">Share of all 2026 voters</th><th class="r">Share of active voters</th>';
      return `<div style="overflow-x:auto"><table class="ntab race-tab" style="white-space:nowrap"><thead><tr><th>Group</th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
    };
    const DD = SF.dd, n = DD && DD.age ? DD.age.length - 1 : 0, pick = i => ({ age: DD.age[i], sex: DD.sex[i], race: DD.race && DD.race[i] });
    const opts = [['all', 'All 2026 voters', view(SF, true)]];
    for (let i = n; i >= 1; i--) if (T(DD.age[i]) > 1) opts.push([String(i), i > 12 ? 'Election Day, Tue Nov 3: in person' : `Day ${i}, ${dlb(i - 1)}: in person`, view(pick(i), false)]);
    if (n && T(DD.age[0]) > 1) opts.push(['0', 'Mail ballots', view(pick(0), false)]);
    if (SF.ld) opts.splice(1, 0, ...[['D', 'Democratic primary voters'], ['none', 'Neither: no primary since 2022'], ['R', 'Republican primary voters']]
      .filter(([k]) => SF.ld[k] && SF.ld[k].n).map(([k, l]) => { const x = SF.ld[k]; return ['l' + k, `${l} (all 2026 voters)`, view({ age: x.age, sex: x.sex, race: x.race }, false)]; }));
    const id = 'dm' + Math.random().toString(36).slice(2, 7);
    return `<h3 style="margin:22px 0 4px">${o.title}</h3>
      ${opts.length > 1 ? `<label class="note" style="display:block;margin:4px 0 8px">Show <select id="${id}" data-dm="${id}" style="font:inherit;margin-left:4px">${opts.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>` : ''}
      ${opts.map(([k, , h], i) => `<div data-dmv="${id}" data-k="${k}"${i ? ' hidden' : ''}>${h}</div>`).join('')}
      <p class="note">“All 2026 voters” compares each group’s share of the voters with its share of active voters: a group whose share of voters is bigger turned out ahead of the rest. Pick a day to see only the people who voted in person that day (or on Election Day), next to the share among all 2026 voters.${SF.ld ? ' The primary-history choices cover every 2026 voter in that group, early, mail and Election Day, by the most recent party primary they chose since 2022.' : ''}${rc ? ' Race and ethnicity are estimates, rounded to the nearest 10.' : ''} Counts under 10 are withheld.${o.note || ''}</p>`;
  };
  document.addEventListener('change', e => { const s = e.target; if (!s.dataset || !s.dataset.dm) return;
    document.querySelectorAll(`[data-dmv="${s.dataset.dm}"]`).forEach(d => { d.hidden = d.dataset.k !== s.value; }); });
  // who has voted so far by age, sex and estimated race, against the active voters here
  const whoDemo = () => {
    const SF = W.so_far; if (!SF || !SF.age || !SF.sex || !W.age || !W.sex || !W.age_bands) return '';
    const z = v => v == null ? 0 : v, T = a => a.reduce((s, v) => s + z(v), 0) || 1;
    const p0 = (a, b) => b && a != null ? Math.round(a / b * 100) + '%' : '—';
    const r10 = v => v == null || v < 10 ? '<10' : (Math.round(v / 10) * 10).toLocaleString('en-US');
    const row = (l, v, g, vT, gT, est) => `<tr><td style="overflow-wrap:normal">${l}</td><td class="r num">${est ? r10(v) : v == null ? '<10' : fmtN(v)}</td><td class="r num">${p0(v, vT)}</td><td class="r num">${p0(g, gT)}</td><td class="r num">${g && v != null ? p0(v, g) : '—'}</td></tr>`;
    const grp = l => `<tr><th colspan="5" style="text-align:left;padding-top:12px">${l}</th></tr>`;
    let body = grp('Age on Election Day') + W.age_bands.map((b, i) => row(b, SF.age[i], W.age[i], T(SF.age), T(W.age))).join('')
      + grp('Sex, as recorded') + ['Women', 'Men', 'Not recorded'].map((l, i) => row(l, SF.sex[i], W.sex[i], T(SF.sex), T(W.sex))).join('');
    const rc = SF.race && W.race;
    if (rc) body += grp('Race and ethnicity, estimated') + ['Hispanic', 'White', 'Black', 'Asian or Pacific Islander', 'Other or multiracial'].map((l, i) => row(l, SF.race[i], W.race[i], T(SF.race), T(W.race), true)).join('');
    return `<h3 style="margin:20px 0 4px">Who voted, by age, sex${rc ? ' and race' : ''}</h3>
      <div style="overflow-x:auto"><table class="ntab race-tab" style="white-space:nowrap"><thead><tr><th>Group</th><th class="r">Voted</th><th class="r">Share of voters</th><th class="r">Share of active voters</th><th class="r">Turnout</th></tr></thead><tbody>${body}</tbody></table></div>
      <p class="note">A group whose share of voters is bigger than its share of active voters turned out ahead of the rest. Turnout is each group’s 2026 voters divided by its active registered voters.${rc ? ' Race and ethnicity are estimates, rounded to the nearest 10.' : ''} Counts under 10 are withheld.${W.partial ? ' Tarrant County voters only.' : ''}</p>`;
  };
  // estimated race and ethnicity of the active voters here (sums of BIFSG estimates; see race_bisg.py)
  const whoRace = () => {
    if (!W.race) return '';
    const RL = ['Hispanic', 'White', 'Black', 'Asian or Pacific Islander', 'Other or multiracial'];
    const n0 = v => v == null ? 0 : v, tot = W.race.reduce((a, v) => a + n0(v), 0) || 1, RT = W.race_turnout || {};
    const r100 = v => v == null || v < 100 ? '<100' : (Math.round(v / 100) * 100).toLocaleString('en-US');
    const pct = (a, b) => b ? Math.round(n0(a) / b * 100) + '%' : '—';
    const tp = (k, i) => RT[k] && RT[k][i] && RT[k][i][0] ? pct(RT[k][i][1], RT[k][i][0]) : '—';
    return `<h3 style="margin:20px 0 4px">Race and ethnicity, estimated</h3>
      <div style="overflow-x:auto"><table class="ntab race-tab" style="white-space:nowrap"><thead><tr><th>Group</th><th class="r">Active voters</th><th class="r">Share</th><th class="r">Voted Nov 2022</th><th class="r">Voted Nov 2024</th></tr></thead><tbody>
      ${RL.map((l, i) => `<tr><td style="overflow-wrap:normal">${l}</td><td class="r num">${r100(W.race[i])}</td><td class="r num">${pct(W.race[i], tot)}</td><td class="r num">${tp('g22', i)}</td><td class="r num">${tp('g24', i)}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="note">Estimates, not counts: figured from Census surname and first-name data and each voter’s Census block, adjusted so each tract matches its citizen voting-age makeup, then added up and rounded to the nearest 100. Turnout is the estimated share of each group’s eligible active voters who voted.${W.partial ? ' Tarrant County voters only.' : ''}</p>`;
  };
  const who = !W ? '' : `<section aria-labelledby="who-h"><h2 id="who-h">Who votes here</h2>
    <p class="sub">${W.slug === 'tarrant' ? 'Tarrant County' : esc(W.name)}${W.partial ? ', Tarrant County voters only' : ''}, from the county voter file of ${dlabel(W.file_date)}.</p>
    <div class="stats"><div><b class="num">${wn(W.reg)}</b><span>active registered voters</span></div><div><b class="num">${wp(W.g22[1], W.g22[0])}</b><span>voted in the 2022 midterm</span></div><div><b class="num">${wn(W.sat)}</b><span>sat out both 2022 and 2024</span></div></div>
    <p class="note">March 2026 primaries: <b class="num">${wn(W.p26[0])}</b> Democratic ballots, <b class="num">${wn(W.p26[1])}</b> Republican.${!W.partial && W.reg ? ` Cash on hand works out to ${perV(R.period.coh / W.reg)} per registered voter for ${esc(R.short)} and ${perV(Dm.period.coh / W.reg)} for ${esc(Dm.short)}.` : ''} ${W.r24 ? (() => { const t = W.r24.total || 1, r = W.r24.cands.find(x => x[1] === 'REP'), d = W.r24.cands.find(x => x[1] === 'DEM'); if (!r || !d) return ''; const ln = n => n.split(' ').pop(), w = r[2] >= d[2] ? r : d, l = w === r ? d : r; return ` In the 2024 presidential race, ${esc(ln(w[0]))} carried ${W.slug === 'tarrant' ? 'the county' : 'this district'} ${Math.round(w[2] / t * 100)}% to ${Math.round(l[2] / t * 100)}%.`; })() : ''} <a href="${W.href}">Full electorate profile ›</a></p>${whoBars()}${scenarioHtml(W.so_far && W.so_far.lean, { where: W.slug === 'tarrant' ? 'in the county' : 'in this district', through: W.so_far && W.so_far.through ? dlabel(W.so_far.through) : '', gx: W.xo && W.xo.gov != null && W.xo.cj != null ? W.xo.gov - W.xo.cj : null, actual: (() => { const tp = r => { if (!r) return null; const d = r.cands.find(x => x[1] === 'DEM'), q = r.cands.find(x => x[1] === 'REP'); return d && q ? [r.contest, d[2] / (d[2] + q[2])] : null; }; return tp((W.last || []).find(r => r.key === 'g26')); })() })}${dayLeanHtml(W.so_far, W.slug === 'tarrant' ? 'in the county' : 'in this district', [W.so_far && W.so_far.through >= '2026-11-03' && W.so_far.lean22all && W.so_far.lean22all.every(v => v != null) ? ['All 2022 voters', '2022', W.so_far.lean22all] : ['2022 early and mail voters', '2022', W.so_far && W.so_far.lean22 && W.so_far.lean22.every(v => v != null) ? W.so_far.lean22 : null]])}${demoDayHtml(W.so_far, W, W.age_bands, { title: `Who voted, by age, sex${W.so_far && W.so_far.race ? ' and race' : ''}`, note: W.partial ? ' Tarrant County voters only.' : '' })}${whoRace()}</section>`;

  $('#app').insertAdjacentHTML('beforeend', `
  <header>
    <div class="eyebrow"><span>${/^Texas /.test(D.office) ? '' : 'Texas · '}${esc(D.office)}</span><span>${esc(M.election)}</span></div>
    <h1>${esc(h1)}</h1>
    <p class="dek">${dek}</p>
    <div class="asof">Election cycle · ${dlabel(CYC_FROM)} through ${dlabel(M.period_end)} · ${LOCAL ? 'Tarrant County filings' : 'Texas Ethics Commission'}</div>
  </header>
  ${swHtml}
  <section aria-label="Head to head">
    <div class="tape">
      <div class="tape-head">
        <div class="cand r"><span class="party"><i class="dot r"></i>Republican</span><span class="name">${esc(R.name)}</span>${flag(R)}</div>
        <div class="vs">vs</div>
        <div class="cand d"><span class="party">Democrat<i class="dot d"></i></span><span class="name">${esc(Dm.name)}</span>${flag(Dm)}</div>
      </div>
      ${tape}
      <div class="tape-foot">A dot marks who leads. Raised, spent, donors and median gift cover the whole election cycle, ${dlabel(CYC_FROM)} through ${dlabel(M.period_end)}${LOCAL ? ' (every report on file with Tarrant County)' : ''}. Cash on hand and loans are the balances at the close of that period.${MARK}</div>
    </div>
  </section>
  ${notes ? `<section class="notes" aria-label="Notes on this race">${notes}</section>` : ''}
  ${who}
  <section aria-labelledby="pie-h"><h2 id="pie-h"></h2>
    <p class="sub">Each campaign\u2019s itemized contributions ${SINCE}. The ten biggest donors each get a slice; everyone else is grouped into All others. Hover or tap a slice for details.</p>
    <div class="pies"><div class="pie-panel" id="pie-r"></div><div class="pie-panel" id="pie-d"></div></div></section>
  <section id="coh-sec"><h2 id="coh-h"></h2><p class="sub" id="coh-sub"></p>
    <div class="legend"><span><i class="dot r"></i>${esc(R.short)}</span><span><i class="dot d"></i>${esc(Dm.short)}</span></div>
    <div class="chart" id="coh"></div></section>
  <section><h2 id="mo-h"></h2><p class="sub" id="mo-sub"></p>
    <div class="seg" role="group" aria-label="Measure"><button type="button" id="mo-donors" aria-pressed="true">Donors per month</button><button type="button" id="mo-dollars" aria-pressed="false">Dollars per month</button></div>
    <div class="legend"><span><i class="dot r"></i>${esc(R.short)}</span><span><i class="dot d"></i>${esc(Dm.short)}</span></div>
    <div class="chart" id="monthly"></div>
    <p class="note">The last month runs through ${dlabel(M.period_end)}, the end of the latest reporting period.</p></section>
  <section><h2>Big checks vs. small contributions</h2><p class="sub" id="size-sub"></p>
    <div class="seg" role="group" aria-label="Measure"><button type="button" id="sz-dollars" aria-pressed="true">Share of dollars</button><button type="button" id="sz-count" aria-pressed="false">Share of contributions</button></div>
    <div class="sizebar" id="sizebar"></div></section>

  <section><h2>Where the money comes from</h2><p class="sub">Top ${LOCAL ? '' : 'Texas '}cities by itemized dollars ${CYC}, with the number of contributions behind each.</p>
    <div class="two"><div class="panel"><h3><i class="dot r"></i>${esc(R.short)}</h3><ul class="kv" id="geo-r"></ul></div>
    <div class="panel"><h3><i class="dot d"></i>${esc(Dm.short)}</h3><ul class="kv" id="geo-d"></ul></div></div></section>
  <section><h2>Where the money goes</h2><p class="sub">Spending by category ${SINCE}.</p>
    <div class="two"><div class="panel"><h3><i class="dot r"></i>${esc(R.short)}</h3><ul class="kv" id="sp-r"></ul></div>
    <div class="panel"><h3><i class="dot d"></i>${esc(Dm.short)}</h3><ul class="kv" id="sp-d"></ul></div></div></section>
  <footer><b>How these numbers work</b><ul>
    <li>${LOCAL ? esc(D.source_note || 'Source: Tarrant County campaign finance filings.') : `Source: <a href="https://www.ethics.state.tx.us/search/cf/" target="_blank" rel="noopener">Texas Ethics Commission</a> bulk campaign finance data, downloaded ${esc(M.data_downloaded)}.`}</li>
    ${LOCAL ? '' : '<li>Records replaced by an amended report are left out.</li>'}
    <li>${LOCAL ? `"Donors" are unique contributors, matched on name. The scorecard, donors, pie charts, cities and spending all use every report each campaign filed with Tarrant County since ${dlabel(D.since || M.period_end)}; cash on hand and loans are the balances at the close of the latest report.` : `"Donors" are unique contributors, matched on name and ZIP code. "This cycle" means ${dlabel(M.cycle_start)} through ${dlabel(M.period_end)}.`}</li>
    <li>Contribution sizes, donors, cities and monthly figures use itemized monetary contributions. In-kind contributions are not included.</li>
  </ul><a href="https://seeitnameitfightit.com" target="_blank" rel="noopener">${esc(M.org)}</a> · <a href="../../index.html">All races</a></footer>`);

  // ---- cash on hand chart
  const cohSeries = { r: R.coh.map(([d, v]) => ({ d, t: T(d), v })), d: Dm.coh.map(([d, v]) => ({ d, t: T(d), v })) };
  (function cohText() {
    const r0 = cohSeries.r[0], d0 = cohSeries.d[0];
    if (r0 && d0) {
      const g0 = Math.abs(r0.v - d0.v), g1 = Math.abs(R.period.coh - Dm.period.coh);
      $('#coh-h').textContent = g1 < g0 ? `The cash gap shrank from ${fmtK(g0)} to ${fmtK(g1)}` : `The cash gap grew from ${fmtK(g0)} to ${fmtK(g1)}`;
    } else $('#coh-h').textContent = 'Cash on hand over the cycle';
    $('#coh-sub').textContent = `Cash on hand at the end of each reporting period since ${dlabel(M.cycle_start)}. Hover or tap for exact figures.`;
  })();
  function valAt(s, t) { let v = null; for (const p of s) { if (p.t <= t) v = p; } return v; }
  function drawCOH() {
    const box = $('#coh'), W = box.clientWidth, H = Math.max(240, Math.min(320, W * 0.55)), m = { l: 52, r: 74, t: 14, b: 30 };
    const all = [...cohSeries.r, ...cohSeries.d]; if (!all.length) { box.innerHTML = '<p class="note">No cash-on-hand reports this cycle.</p>'; return; }
    const t0 = Math.min(...all.map(p => p.t)), t1 = T(M.period_end);
    const max = niceMax(Math.max(...all.map(p => p.v)));
    const x = t => m.l + (t - t0) / ((t1 - t0) || 1) * (W - m.l - m.r), y = v => m.t + (1 - v / max) * (H - m.t - m.b);
    const ticks = [0, .25, .5, .75, 1].map(k => k * max);
    const prim = T('2026-03-03');
    const path = s => s.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
    const ends = ['r', 'd'].map(k => { const s = cohSeries[k]; return s.length ? { k, p: s.at(-1), yy: y(s.at(-1).v) } : null; }).filter(Boolean);
    if (ends.length === 2 && Math.abs(ends[0].yy - ends[1].yy) < 28) { const mid = (ends[0].yy + ends[1].yy) / 2, up = ends[0].yy <= ends[1].yy ? 0 : 1; ends[up].yy = mid - 14; ends[1 - up].yy = mid + 14; }
    const xt = []; for (let yr = new Date(t0).getFullYear(); yr <= 2026; yr++) for (const mo of [1, 7]) { const t = T(`${yr}-${String(mo).padStart(2, '0')}-01`); if (t >= t0 && t <= t1) xt.push([t, `${MONTHS[mo - 1]} ${yr}`]); }
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cash on hand over time for ${esc(R.short)} and ${esc(Dm.short)}">
      ${ticks.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--ink-3)" class="num">${fmtK(v)}</text>`).join('')}
      ${xt.map(([t, l]) => `<text x="${x(t)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="var(--ink-3)">${l}</text>`).join('')}
      ${prim > t0 && prim < t1 ? `<line x1="${x(prim)}" x2="${x(prim)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink-3)" stroke-dasharray="3 3"/><text x="${x(prim) + 5}" y="${m.t + 10}" font-size="11" fill="var(--ink-2)">Primary</text>` : ''}
      ${['r', 'd'].map(k => `<path d="${path(cohSeries[k])}" fill="none" stroke="var(--${k === 'r' ? 'rep' : 'dem'})" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`).join('')}
      ${['r', 'd'].map(k => cohSeries[k].map(p => `<circle cx="${x(p.t)}" cy="${y(p.v)}" r="4" fill="var(--${k === 'r' ? 'rep' : 'dem'})" stroke="var(--surface)" stroke-width="2"/>`).join('')).join('')}
      ${ends.map(e => `<text x="${x(e.p.t) + 8}" y="${e.yy + 4}" font-size="12" font-weight="600" fill="var(--ink)" class="num">${fmtK(e.p.v)}</text>`).join('')}
      <line id="coh-x" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink-2)" opacity="0"/>
      <rect x="${m.l}" y="0" width="${W - m.l - m.r}" height="${H}" fill="transparent" id="coh-hit"/></svg><div class="tip" id="coh-tip"></div>`;
    const hit = $('#coh-hit', box), tip = $('#coh-tip', box), cx = $('#coh-x', box);
    const dates = [...new Set(all.map(p => p.t))].sort((p, q) => p - q);
    const move = ev => {
      const rect = box.getBoundingClientRect(), s = W / rect.width;
      const px = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - rect.left) * s;
      let best = dates[0]; for (const t of dates) if (Math.abs(x(t) - px) < Math.abs(x(best) - px)) best = t;
      const rv = valAt(cohSeries.r, best), dv = valAt(cohSeries.d, best);
      cx.setAttribute('x1', x(best)); cx.setAttribute('x2', x(best)); cx.setAttribute('opacity', .35);
      const ds = new Date(best); const lab = `${MONTHS[ds.getMonth()]} ${ds.getDate()}, ${ds.getFullYear()}`;
      tip.innerHTML = `<b>${lab}</b><div class="t-row"><span><i class="dot r"></i> ${esc(R.short)}</span><span>${rv ? fmt$(rv.v) : '—'}</span></div><div class="t-row"><span><i class="dot d"></i> ${esc(Dm.short)}</span><span>${dv ? fmt$(dv.v) : '—'}</span></div>`;
      tip.style.opacity = 1; tipPos(tip, box, x(best) / s, 20);
    };
    const leave = () => { tip.style.opacity = 0; cx.setAttribute('opacity', 0); };
    hit.addEventListener('mousemove', move); hit.addEventListener('touchstart', move, { passive: true }); hit.addEventListener('touchmove', move, { passive: true });
    hit.addEventListener('mouseleave', leave); hit.addEventListener('touchend', () => setTimeout(leave, 1800));
  }

  // ---- monthly
  const months = []; { let [y, mo] = M.cycle_start.split('-').map(Number); const [ey, em] = M.period_end.split('-').map(Number);
    while (y < ey || (y === ey && mo <= em)) { months.push(`${y}-${String(mo).padStart(2, '0')}`); mo++; if (mo > 12) { mo = 1; y++; } } }
  // trim leading months where neither campaign had contributions
  while (months.length > 1 && !R.monthly[months[0]] && !Dm.monthly[months[0]]) months.shift();
  const MO = months.map(m => ({ m, rn: (R.monthly[m] || [0, 0])[0], r$: (R.monthly[m] || [0, 0])[1], dn: (Dm.monthly[m] || [0, 0])[0], d$: (Dm.monthly[m] || [0, 0])[1] }));
  (function moText() {
    const cands = [['r', 'rn'], ['d', 'dn']].map(([k, f]) => { const best = MO.reduce((a, b) => b[f] > a[f] ? b : a, MO[0]); return { k, best, n: best[f] }; });
    const big = cands[0].n >= cands[1].n ? cands[0] : cands[1], other = big === cands[0] ? cands[1] : cands[0];
    const [yy, mm] = big.best.m.split('-');
    if (big.n > C[other.k].cycle.donors && C[other.k].cycle.donors > 0)
      $('#mo-h').textContent = `${C[big.k].short} had more donors in ${FULLM[+mm - 1]} ${yy} than ${C[other.k].short} ${LOCAL ? 'had in all county reports on file' : V(C[other.k], 'has', 'have') + ' had all cycle'}`;
    else $('#mo-h').textContent = `${C[big.k].short} ${V(C[big.k], 'has', 'have')} had ${fmtN(C[big.k].cycle.donors)} donors ${CYC}; ${C[other.k].short} ${V(C[other.k], 'has', 'have')} had ${fmtN(C[other.k].cycle.donors)}`;
    $('#mo-sub').textContent = `Unique donors each month, ${R.short} and ${Dm.short}. Switch to dollars to see how much those donors gave.`;
  })();
  let moMode = 'donors';
  function drawMonthly() {
    const box = $('#monthly'), W = box.clientWidth, H = Math.max(220, Math.min(300, W * 0.5)), m = { l: 50, r: 8, t: 10, b: 34 };
    const rk = moMode === 'donors' ? 'rn' : 'r$', dk = moMode === 'donors' ? 'dn' : 'd$';
    const max = niceMax(Math.max(1, ...MO.flatMap(r => [r[rk], r[dk]])));
    const band = (W - m.l - m.r) / MO.length, bw = Math.max(1.5, Math.min(14, band / 2 - 2));
    const y = v => m.t + (1 - v / max) * (H - m.t - m.b), fv = moMode === 'donors' ? fmtN : fmtK;
    const bar = (xx, v, col) => { if (!v) return ''; const h = Math.max(1, H - m.b - y(v)), yy = H - m.b - h, rr = Math.min(3, bw / 2, h);
      return `<path d="M${xx},${H - m.b} V${yy + rr} Q${xx},${yy} ${xx + rr},${yy} H${xx + bw - rr} Q${xx + bw},${yy} ${xx + bw},${yy + rr} V${H - m.b} Z" fill="${col}"/>`; };
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${moMode === 'donors' ? 'Donors' : 'Dollars'} per month for ${esc(R.short)} and ${esc(Dm.short)}">
      ${[0, max / 2, max].map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--ink-3)" class="num">${fv(v)}</text>`).join('')}
      ${MO.map((r, i) => { const x0 = m.l + i * band + (band - (bw * 2 + 2)) / 2; return bar(x0, r[rk], 'var(--rep)') + bar(x0 + bw + 2, r[dk], 'var(--dem)'); }).join('')}
      ${MO.map((r, i) => { const [yy, mm] = r.m.split('-'); return (mm === '01' || mm === '07') ? `<text x="${m.l + i * band + band / 2}" y="${H - 14}" text-anchor="middle" font-size="11" fill="var(--ink-3)">${MONTHS[+mm - 1]}</text><text x="${m.l + i * band + band / 2}" y="${H - 2}" text-anchor="middle" font-size="10" fill="var(--ink-3)">${yy}</text>` : ''; }).join('')}
      ${MO.map((r, i) => `<rect x="${m.l + i * band}" y="0" width="${band}" height="${H - m.b}" fill="transparent" data-i="${i}" class="mo-hit"/>`).join('')}
    </svg><div class="tip" id="mo-tip"></div>`;
    const tip = $('#mo-tip', box);
    box.querySelectorAll('.mo-hit').forEach(h => {
      const show = () => { const r = MO[+h.dataset.i], [yy, mm] = r.m.split('-'), s = box.getBoundingClientRect().width / W;
        tip.innerHTML = `<b>${MONTHS[+mm - 1]} ${yy}</b><div class="t-row"><span><i class="dot r"></i> ${esc(R.short)}</span><span>${fmtN(r.rn)} donors · ${fmt$(r.r$)}</span></div><div class="t-row"><span><i class="dot d"></i> ${esc(Dm.short)}</span><span>${fmtN(r.dn)} donors · ${fmt$(r.d$)}</span></div>`;
        tip.style.opacity = 1; tipPos(tip, box, (m.l + (+h.dataset.i + .5) * band) * s, 20); h.setAttribute('fill', 'var(--grid)'); h.setAttribute('fill-opacity', '.5'); };
      const hide = () => { tip.style.opacity = 0; h.setAttribute('fill', 'transparent'); };
      h.addEventListener('mouseenter', show); h.addEventListener('mouseleave', hide);
      h.addEventListener('touchstart', () => { box.querySelectorAll('.mo-hit').forEach(o => o.setAttribute('fill', 'transparent')); show(); setTimeout(hide, 2200); }, { passive: true });
    });
  }
  const setMo = mode => { moMode = mode; $('#mo-donors').setAttribute('aria-pressed', mode === 'donors'); $('#mo-dollars').setAttribute('aria-pressed', mode === 'dollars'); drawMonthly(); };
  $('#mo-donors').onclick = () => setMo('donors'); $('#mo-dollars').onclick = () => setMo('dollars');

  // ---- sizes
  const BANDS = ['$100 or less', '$101–$999', '$1,000–$9,999', '$10,000–$99,999', '$100,000+'], COLS = ['--seq-1', '--seq-2', '--seq-3', '--seq-4', '--seq-5'];
  let szMode = 'dollars';
  function drawSizes() {
    const share = (c, i, mode) => { const v = c.sizes[mode], t = v.reduce((p, q) => p + q, 0); return t ? v.slice(i).reduce((p, q) => p + q, 0) / t : 0; };
    const small = (c, mode) => { const v = c.sizes[mode], t = v.reduce((p, q) => p + q, 0); return t ? v[0] / t : 0; };
    $('#size-sub').textContent = szMode === 'dollars'
      ? `${LOCAL ? 'In county reports on file' : 'This cycle'}, ${pct(share(R, 3, 'dollars'), 1)}% of ${poss(R.short)} itemized dollars came in checks of $10,000 or more, and ${pct(small(R, 'dollars'), 1)}% in contributions of $100 or less. For ${Dm.short}: ${pct(share(Dm, 3, 'dollars'), 1)}% and ${pct(small(Dm, 'dollars'), 1)}%.`
      : `By count, ${pct(small(R, 'count'), 1)}% of ${poss(R.short)} ${fmtN(R.cycle.contributions)} contributions were $100 or less. For ${Dm.short}, it was ${pct(small(Dm, 'count'), 1)}% of ${fmtN(Dm.cycle.contributions)}.`;
    const row = k => { const c = C[k], vals = c.sizes[szMode], tot = vals.reduce((p, q) => p + q, 0);
      return `<div class="sb-row"><div class="sb-label"><b><i class="dot ${k}"></i> ${esc(c.name)}</b><span class="num">${szMode === 'dollars' ? fmt$(tot) + ' itemized' : fmtN(tot) + ' contributions'}</span></div>
        <div class="sb-track">${tot ? vals.map((v, i) => { if (!v) return ''; const p = v / tot; return `<div class="sb-seg" style="flex:${p} 1 0;background:var(${COLS[i]});color:${i >= 3 ? 'var(--bg)' : 'var(--ink)'}" title="${BANDS[i]}: ${szMode === 'dollars' ? fmt$(v) : fmtN(v) + ' contributions'} (${(p * 100).toFixed(1)}%)">${p >= .08 ? Math.round(p * 100) + '%' : ''}</div>`; }).join('') : ''}</div></div>`; };
    $('#sizebar').innerHTML = row('r') + row('d') + `<div class="sb-key">${BANDS.map((b, i) => `<span><i class="sw" style="background:var(${COLS[i]})"></i>${b}</span>`).join('')}</div>`;
  }
  const setSz = mode => { szMode = mode; $('#sz-dollars').setAttribute('aria-pressed', mode === 'dollars'); $('#sz-count').setAttribute('aria-pressed', mode === 'count'); drawSizes(); };
  $('#sz-dollars').onclick = () => setSz('dollars'); $('#sz-count').onclick = () => setSz('count');

  // ---- donor pies (top 10 donors + All others)
  function pieData(c) {
    const top = c.donors.slice(0, 10), topSum = top.reduce((p, r) => p + r[2], 0);
    const rest = Math.max(0, c.cycle.itemized - topSum);
    return { top, topSum, rest, total: c.cycle.itemized };
  }
  (function pieHead() {
    const pr = pieData(R), pd = pieData(Dm), sr = pct(pr.topSum, pr.total), sd = pct(pd.topSum, pd.total);
    $('#pie-h').textContent = `Ten donors supplied ${sr}% of ${poss(R.short)} money and ${sd}% of ${poss(Dm.short)}`;
  })();
  function drawPie(k) {
    const c = C[k], P = pieData(c), el = $('#pie-' + k), hue = k === 'r' ? '--rep' : '--dem';
    const shade = i => `color-mix(in oklab, var(${hue}) ${Math.round(100 - i * 6)}%, var(--surface))`;
    const slices = P.top.map((r, i) => ({ name: r[0], meta: r[1], amt: r[2], n: r[3], href: r[4] ? `../../${r[4]}/index.html` : null, col: shade(i), rank: i + 1, dark: i < 5 }));
    if (P.rest > 0) slices.push({ name: 'All others', meta: `${fmtN(Math.max(0, c.cycle.donors - P.top.length))} other donors`, amt: P.rest, n: null, col: 'color-mix(in oklab, var(--ink-3) 30%, var(--surface))', rank: '', dark: false, other: true });
    const tot = slices.reduce((p, s) => p + s.amt, 0) || 1, R0 = 100, cx = 110, cy = 110;
    let a0 = -Math.PI / 2;
    const paths = slices.map((s, i) => {
      const frac = s.amt / tot, a1 = a0 + frac * 2 * Math.PI, large = frac > .5 ? 1 : 0;
      const p0 = [cx + R0 * Math.cos(a0), cy + R0 * Math.sin(a0)], p1 = [cx + R0 * Math.cos(a1), cy + R0 * Math.sin(a1)];
      const d = frac >= .9999 ? `M${cx},${cy - R0} A${R0},${R0} 0 1 1 ${cx - .01},${cy - R0} Z` : `M${cx},${cy} L${p0[0].toFixed(2)},${p0[1].toFixed(2)} A${R0},${R0} 0 ${large} 1 ${p1[0].toFixed(2)},${p1[1].toFixed(2)} Z`;
      const am = (a0 + a1) / 2, lr = frac > .25 ? R0 * .55 : R0 * .68;
      const lbl = frac >= .06 ? `<text x="${(cx + lr * Math.cos(am)).toFixed(1)}" y="${(cy + lr * Math.sin(am) + 4).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="${s.dark ? 'var(--bg)' : 'var(--ink)'}" pointer-events="none">${Math.round(frac * 100)}%</text>` : '';
      a0 = a1;
      return `<path d="${d}" fill="${s.col}" stroke="var(--surface)" stroke-width="1.5" data-i="${i}" class="slice"><title>${esc(s.name)}: ${fmt$(s.amt)} (${(frac * 100).toFixed(1)}%)</title></path>${lbl}`;
    }).join('');
    el.innerHTML = `<div class="pie-head"><b><i class="dot ${k}"></i> ${esc(c.name)}</b><span class="num">${fmt$(P.total)} itemized</span></div>
      <div class="pie-wrap"><svg viewBox="0 0 220 220" role="img" aria-label="${esc(c.name)}: top 10 donors gave ${pct(P.topSum, P.total)}% of itemized contributions">${paths}</svg>
      <div class="pie-big"><span class="num">${pct(P.topSum, P.total)}%</span>from the top ${P.top.length} donor${P.top.length === 1 ? '' : 's'}</div></div>
      <ol class="pie-list">${slices.map((s, i) => `<li data-i="${i}"><i class="sw" style="background:${s.col}"></i><span class="pl-name"><b>${s.rank ? s.rank + '. ' : ''}${s.href ? `<a href="${s.href}" title="See this donor in the Money Web">${esc(s.name)}</a><span class="webtag">Money Web</span>` : esc(s.name)}</b><small>${esc(s.meta || '')}${s.n ? (s.meta ? ' · ' : '') + fmtN(s.n) + ' contribution' + (s.n > 1 ? 's' : '') : ''}</small></span><span class="pl-amt num">${fmt$(s.amt)}<small>${(s.amt / tot * 100).toFixed(1)}%</small></span></li>`).join('')}</ol>${MARK}`;
    const hl = i => { el.querySelectorAll('.slice').forEach(p => p.style.opacity = (i === null || +p.dataset.i === i) ? 1 : .35); el.querySelectorAll('.pie-list li').forEach(li => li.classList.toggle('on', +li.dataset.i === i)); };
    el.querySelectorAll('.slice, .pie-list li').forEach(n => {
      n.addEventListener('mouseenter', () => hl(+n.dataset.i)); n.addEventListener('mouseleave', () => hl(null));
      n.addEventListener('click', () => hl(+n.dataset.i));
    });
  }

  // ---- geography & spending
  for (const k of ['r', 'd']) {
    const c = C[k];
    $('#geo-' + k).innerHTML = c.geo.map(([city, v, n]) => `<li><span>${esc(city)} <small>${fmtN(n)}</small></span><span>${fmt$(v)}</span></li>`).join('') +
      (c.oos ? `<li><span>Out of state <small>${fmtN(c.oos[1])} donors</small></span><span>${fmt$(c.oos[0])} <small>(${pct(c.oos[0], c.cycle.itemized)}%)</small></span></li>` : '');
    $('#sp-' + k).innerHTML = c.spend.map(([cat, v]) => `<li><span>${esc(cat)}</span><span>${fmt$(v)}</span></li>`).join('') || '<li><span>No expenditures reported</span><span></span></li>';
  }

  // ---- boot
  const hasHist = cohSeries.r.length > 1 || cohSeries.d.length > 1;
  if (!hasHist) $('#coh-sec').hidden = true;
  const drawAll = () => { if (hasHist) drawCOH(); drawMonthly(); };
  drawAll(); drawSizes(); drawPie('r'); drawPie('d');
  let rt; if (window.ResizeObserver) new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(drawAll, 80); }).observe($('#app'));
})();
