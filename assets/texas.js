/* Texas branch renderer: home (map + finder) and county pages. Reads <script id="texas-data">. */
(function () {
  const D = JSON.parse(document.getElementById('texas-data').textContent);
  const app = document.getElementById('app');
  const me = [...document.scripts].find(x => /assets\/texas\.js/.test(x.src));
  const ROOT = me.src.replace(/assets\/texas\.js.*$/, '');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const N = x => x == null ? 'n/a' : Math.round(x).toLocaleString('en-US');
  const lb = v => v == null ? 'n/a' : (v >= 0 ? 'D+' : 'R+') + Math.abs(v).toFixed(1);
  const cls = v => v >= 0 ? 'tx-d' : 'tx-r';
  const mg = (d, r) => (d - r) / (d + r) * 100;
  const years = D.state.years;
  const key = s => s.toLowerCase().replace(/[^a-z]/g, '');
  const col = m => { const a = Math.min(Math.abs(m), 40) / 40, t = 0.18 + 0.82 * a; const c = m >= 0 ? [47, 95, 168] : [200, 70, 61]; const w = 245; return `rgb(${c.map(x => Math.round(w + (x - w) * t)).join(',')})`; };
  const list = a => a.length < 2 ? a.join('') : a.length === 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

  const RN = { 'GOVERNOR': 'Governor', 'U. S. SENATOR': 'U.S. Senate', 'LIEUTENANT GOVERNOR': 'Lieutenant Governor', 'ATTORNEY GENERAL': 'Attorney General', 'COMPTROLLER OF PUBLIC ACCOUNTS': 'Comptroller', 'COMMISSIONER OF THE GENERAL LAND OFFICE': 'Land Commissioner', 'COMMISSIONER OF AGRICULTURE': 'Agriculture Commissioner', 'RAILROAD COMMISSIONER': 'Railroad Commissioner' };
  const pc1 = x => (x * 100).toFixed(1) + '%';
  const last = n => n.split(' ').slice(-1)[0];
  const bar = (label, v) => { const rv = v[1], dv = v[3], t = v[4] || (rv + dv), o = Math.max(0, t - rv - dv), m = mg(dv, rv);
    const seg = (c, f, txt, ttl) => f > 0 ? `<div class="sb-seg" style="flex:${f} 1 0;background:${c};color:#fff" title="${esc(ttl)}">${txt}</div>` : '';
    return `<div class="sb-row"><div class="sb-label"><b>${esc(label)}</b><span class="num">${N(t)} votes · <span class="${cls(m)}">${lb(m)}</span></span></div><div class="sb-track" style="height:22px">${seg('var(--dem)', dv / t, dv / t >= .14 ? `${esc(last(v[2]))} ${pc1(dv / t)}` : '', `${v[2]}: ${N(dv)}`)}${o > 0 ? `<div class="sb-seg" style="flex:${o / t} 1 0;background:var(--grid)" title="Others: ${N(o)}"></div>` : ''}${seg('var(--rep)', rv / t, rv / t >= .14 ? `${esc(last(v[0]))} ${pc1(rv / t)}` : '', `${v[0]}: ${N(rv)}`)}</div></div>`; };
  function chart(series, opts) {
    const W = 680, H = 300, L = 44, R = 12, T = 14, B = 26;
    const all = series.flatMap(s => s.v).filter(x => x != null);
    const PC = !!opts.pct;      // a percent chart (turnout) rather than a margin chart
    let lo = PC ? Math.min(...all) : Math.min(0, ...all), hi = PC ? Math.max(...all) : Math.max(0, ...all);
    const pad = PC ? 3 : Math.max(5, (hi - lo) * .06); lo -= pad; hi += pad;
    const step = PC ? 10 : (hi - lo) > 60 ? 20 : 10; lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (PC) { lo = Math.max(0, lo); hi = Math.min(100, hi); }
    const x = i => L + (W - L - R) * i / (years.length - 1), y = v => T + (H - T - B) * (hi - v) / (hi - lo);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label)}">`;
    if (!PC) s += `<rect class="zd" x="${L}" y="${T}" width="${W - L - R}" height="${y(0) - T}"/><rect class="zr" x="${L}" y="${y(0)}" width="${W - L - R}" height="${H - B - y(0)}"/>`;
    for (let g = lo; g <= hi; g += step) { s += `<line class="${g === 0 ? 'zl' : 'gl'}" x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}"/><text class="ax" x="${L - 6}" y="${y(g) + 4}" text-anchor="end">${PC ? g + '%' : g === 0 ? 'Even' : (g > 0 ? 'D+' : 'R+') + Math.abs(g)}</text>`; }
    years.forEach((yr, i) => { if (i % 2 === 0 || years.length < 10) s += `<text class="ax" x="${x(i)}" y="${H - 8}" text-anchor="middle">${yr}</text>`; });
    if (!PC) s += `<text class="zt" x="${L + 6}" y="${T + 13}" fill="var(--dem)">MORE DEMOCRATIC</text><text class="zt" x="${L + 6}" y="${H - B - 6}" fill="var(--rep)">MORE REPUBLICAN</text>`;
    series.forEach(se => { const pts = se.v.map((v, i) => v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`).filter(Boolean); s += `<polyline class="${se.cls}" points="${pts.join(' ')}"/>`; });
    s += `<line class="cr" id="cx" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/></svg><div class="tx-tip" style="display:none"></div>`;
    const box = document.createElement('div'); box.className = 'tx-ch'; box.innerHTML = s;
    const svg = box.querySelector('svg'), tip = box.querySelector('.tx-tip'), cx = box.querySelector('#cx');
    const move = e => {
      const r = svg.getBoundingClientRect(), px = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) / r.width * W;
      let i = Math.round((px - L) / (W - L - R) * (years.length - 1)); i = Math.max(0, Math.min(years.length - 1, i));
      cx.style.display = ''; cx.setAttribute('x1', x(i)); cx.setAttribute('x2', x(i));
      tip.innerHTML = `<b>${years[i]}</b>` + series.map(se => PC ? `<br>${esc(se.name)}: <b>${se.v[i] == null ? 'no estimate' : se.v[i].toFixed(1) + '%'}</b>` : `<br>${esc(se.name)}: <span class="${cls(se.v[i])}">${lb(se.v[i])}</span>`).join('') + (opts.races ? `<br><small>${opts.races[i]}</small>` : '');
      tip.style.display = ''; const tx = x(i) / W * r.width; tip.style.left = Math.min(Math.max(tx - 50, 0), r.width - 150) + 'px'; tip.style.top = '8px';
    };
    const out = () => { tip.style.display = 'none'; cx.style.display = 'none'; };
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerleave', out); svg.addEventListener('touchmove', move, { passive: true }); svg.addEventListener('touchend', out);
    return box;
  }
  const RACE = i => { const y = years[i]; return y % 4 === 0 ? 'President' : (y === 2006 || y === 2018) ? 'U.S. Senate' : 'Governor'; };
  const RACES = years.map((y, i) => RACE(i));

  async function drawMap(host, mode, hereKey) {
    const M = await (await fetch(ROOT + 'assets/county_map.json?v=1')).json();
    const yi = M.years.length - 1, built = D.built || [];
    let h = `<svg viewBox="0 0 ${M.w} ${M.h}" role="img" aria-label="Map of Texas counties by 2026 governor margin">`;
    Object.keys(M.p).forEach(n => {
      const k = key(n), v = M.v[n] && M.v[n][yi], m = v ? v[0] : 0;
      const attrs = `d="${M.p[n]}" fill="${col(m)}" data-n="${esc(n)}" data-m="${m}"`;
      if (mode === 'home' && (built.includes(k) || k === 'tarrant')) h += `<a href="${ROOT}${k === 'tarrant' ? 'tarrant/index.html' : 'texas/county-' + k + '/'}"><path ${attrs}/></a>`;
      else if (mode === 'county') h += `<path ${attrs} class="${k === hereKey ? 'on' : 'dim'}"/>`;
      else h += `<path ${attrs}/>`;
    });
    h += '</svg><div class="tx-tip" style="display:none"></div>';
    host.innerHTML = h;
    if (mode === 'county') { const on = host.querySelector('path.on'); if (on) on.parentNode.appendChild(on); }
    const tip = host.querySelector('.tx-tip');
    host.addEventListener('pointermove', e => {
      const p = e.target.closest('path'); if (!p) { tip.style.display = 'none'; return; }
      const r = host.getBoundingClientRect(), m = +p.dataset.m;
      tip.innerHTML = `<b>${esc(p.dataset.n)}</b><br><span class="${cls(m)}">${lb(m)}</span> in 2026`;
      tip.style.display = ''; tip.style.left = Math.min(e.clientX - r.left + 12, r.width - 140) + 'px'; tip.style.top = (e.clientY - r.top + 12) + 'px';
    });
    host.addEventListener('pointerleave', () => tip.style.display = 'none');
  }
  const mapKey = () => `<div class="tx-ml"><span><i style="background:${col(30)}"></i>Democratic</span><span><i style="background:${col(5)}"></i>Close</span><span><i style="background:${col(-5)}"></i>Close</span><span><i style="background:${col(-30)}"></i>Republican</span><span>Darker means a bigger margin.</span></div>`;

  function overTime(P) {
    const $ = s => app.querySelector(s), fmtN = N, mgn = (d, r) => (d + r) ? (d - r) / (d + r) * 100 : null, Y = null;
    const names = Object.keys(P.p), NY = P.years.length; let yi = NY - 1, mode = 'm', timer = null, hot = null;
    const tv0 = P.v.Tarrant; if (tv0 && D.tarTurn) P.years.forEach((yr, k) => { if (tv0[k] && D.tarTurn[yr] != null) tv0[k][1] = D.tarTurn[yr]; });
    $('#cm').innerHTML = `<svg viewBox="0 0 ${P.w} ${P.h}" role="img" aria-label="Map of Texas counties"><defs><pattern id="cm-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45) scale(${(P.w / 700).toFixed(2)})"><rect width="8" height="8" fill="var(--grid)"/><line x1="0" y1="0" x2="0" y2="8" stroke="var(--ink-3)" stroke-width="1.6" opacity=".5"/></pattern></defs><g class="pm-fg">${names.map(n => `<path class="pm-p" data-p="${esc(n)}" d="${P.p[n]}"/>`).join('')}</g><path d="${P.p.Tarrant}" fill="none" stroke="var(--ink)" stroke-width="2.5" vector-effect="non-scaling-stroke" pointer-events="none"/></svg><div class="pm-tip" hidden></div>`;
    const svg = $('#cm svg'), tip = $('#cm .pm-tip');
    const MG = v => v == null ? 'no result' : `${v >= 0 ? 'D' : 'R'}+${Math.abs(v).toFixed(1)}`;
    const col = n => { const v = P.v[n] && P.v[n][yi]; if (!v) return 'url(#cm-hatch)';
      if (mode === 'm') { const m = v[0]; if (m == null) return 'url(#cm-hatch)'; const k = Math.round(10 + 90 * Math.min(1, Math.abs(m) / 50) ** .8); return `color-mix(in oklab, var(${m >= 0 ? '--dem' : '--rep'}) ${k}%, var(--surface))`; }
      const t = v[1]; if (t == null) return 'url(#cm-hatch)'; const k = Math.round(6 + 84 * Math.max(0, Math.min(1, (t - 20) / 60))); return `color-mix(in oklab, var(--ink-2) ${k}%, var(--surface))`; };
    const HATCH = 'repeating-linear-gradient(45deg, var(--grid) 0 3px, color-mix(in oklab, var(--ink-3) 50%, var(--grid)) 3px 4.5px)';
    const key = () => { const sw = c => `<i class="sw" style="background:${c}"></i>`;
      $('#cm-key').innerHTML = mode === 'm'
        ? [-50, -30, -10, 0, 10, 30, 50].map(m => `<span>${sw(m ? `color-mix(in oklab, var(${m > 0 ? '--dem' : '--rep'}) ${Math.round(10 + 90 * Math.min(1, Math.abs(m) / 50) ** .8)}%, var(--surface))` : 'color-mix(in oklab, var(--dem) 10%, var(--surface))')}${m ? (m > 0 ? 'D+' : 'R+') + Math.abs(m) + (Math.abs(m) === 50 ? ' or more' : '') : 'Even'}</span>`).join('')
        : [30, 45, 60, 75].map(t => `<span>${sw(`color-mix(in oklab, var(--ink-2) ${Math.round(6 + 84 * Math.max(0, Math.min(1, (t - 20) / 60)))}%, var(--surface))`)}${t}%</span>`).join(''); };
    const draw = () => {
      svg.querySelectorAll('.pm-p').forEach(e => { e.style.fill = col(e.dataset.p); });
      const y = P.years[yi], vals = names.map(n => P.v[n] && P.v[n][yi]).filter(Boolean);
      $('#cm-lab').textContent = `${y} · ${P.race[yi]}`;
      const D_ = vals.reduce((a, v) => a + (v[3] || 0), 0), R_ = vals.reduce((a, v) => a + (v[2] || 0), 0), tot = vals.reduce((a, v) => a + (v[5] || 0), 0), reg = vals.reduce((a, v) => a + (v[4] || 0), 0);
      if (mode === 'm') { const d = vals.filter(v => v[0] != null && v[0] > 0).length, r = vals.filter(v => v[0] != null && v[0] < 0).length;
        $('#cm-sum').textContent = `In ${y}, Democrats carried ${d} Texas ${d === 1 ? 'county' : 'counties'} and Republicans ${r}. Statewide the ${P.race[yi]} race was ${MG(mgn(D_, R_))}.`; }
      else $('#cm-sum').textContent = `In ${y}, ${pc1(tot / reg)} of the registered voters on the state’s count voted in the ${P.race[yi]} race (${fmtN(tot)} votes).`;
      if (hot) showTip(hot.p, hot.x, hot.y); };
    const spark = n => { const v = P.v[n] || [], W = 220, H = 56, ms = v.map(x => x && x[0]), top = Math.max(20, ...ms.filter(m => m != null).map(Math.abs)), X = i => 6 + i / (NY - 1) * (W - 12), Yy = m => 4 + (top - m) / (2 * top) * (H - 8);
      let d = '', pen = false; ms.forEach((m, i) => { if (m == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Yy(m).toFixed(1)}`; pen = true; });
      return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><line x1="0" x2="${W}" y1="${Yy(0)}" y2="${Yy(0)}" stroke="var(--ink-3)" stroke-dasharray="2 3"/><path d="${d}" fill="none" stroke="var(--ink-2)" stroke-width="1.5"/>${ms.map((m, i) => m == null ? '' : `<circle cx="${X(i)}" cy="${Yy(m)}" r="${i === yi ? 4 : 2}" fill="var(${m >= 0 ? '--dem' : '--rep'})"/>`).join('')}<text x="2" y="${H - 1}" font-size="9" fill="var(--ink-3)">${P.years[0]}</text><text x="${W - 2}" y="${H - 1}" font-size="9" fill="var(--ink-3)" text-anchor="end">${P.years[NY - 1]}</text></svg>`; };
    const showTip = (n, x, y) => { const v = (P.v[n] || [])[yi] || [null, null], cd = P.cand[yi];
      tip.innerHTML = `<b>${esc(n)} County</b><br>${P.years[yi]} ${esc(P.race[yi])}: <b>${MG(v[0])}</b>${v[3] != null ? `<br><small>${esc(cd[1])} ${fmtN(v[3])} · ${esc(cd[0])} ${fmtN(v[2])}</small>` : ''}${v[1] != null ? `<br>turnout ${v[1]}%` : ''}${spark(n)}<small>Margin in each November election since ${P.years[0]}</small>`;
      tip.hidden = false; const box = $('#cm').getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = Math.max(4, Math.min(box.width - tw - 4, x + 14)) + 'px'; tip.style.top = Math.max(4, y - th - 12 < 0 ? y + 16 : y - th - 12) + 'px'; };
    const go = n => { const k = (n || '').toLowerCase().replace(/[^a-z]/g, ''), el = $('#cm-go'); if (!el) return; if (!n) { el.innerHTML = ''; return; }
      const lk = k === 'tarrant' ? ROOT + 'tarrant/index.html' : (D.built.includes(k) ? ROOT + 'texas/county-' + k + '/' : null);
      el.innerHTML = lk ? `<a href="${lk}">Open the ${esc(n)} County page ›</a>` : ''; };
    const at = ev => { const b = $('#cm').getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; };
    const setHot = (e, ev) => { svg.querySelectorAll('.pm-hot').forEach(x => x.classList.remove('pm-hot'));
      if (!e) { hot = null; tip.hidden = true; go(null); return; } e.classList.add('pm-hot'); e.parentNode.appendChild(e); const [x, y] = at(ev); hot = { p: e.dataset.p, x, y }; showTip(hot.p, x, y); go(hot.p); };
    svg.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse') return; setHot(ev.target.closest('.pm-p'), ev); });
    svg.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') setHot(null); });
    svg.addEventListener('click', ev => { const e = ev.target.closest('.pm-p'); setHot(e && (!hot || hot.p !== e.dataset.p) ? e : null, ev); });
    const yr = $('#cm-yr'), play = $('#cm-play');
    const stop = () => { clearInterval(timer); timer = null; play.textContent = '▶'; play.setAttribute('aria-label', 'Play through the years'); };
    yr.addEventListener('input', () => { stop(); yi = +yr.value; draw(); });
    play.addEventListener('click', () => { if (timer) return stop(); if (yi >= NY - 1) { yi = 0; yr.value = 0; draw(); }
      play.textContent = '❚❚'; play.setAttribute('aria-label', 'Pause'); timer = setInterval(() => { if (yi >= NY - 1) return stop(); yi++; yr.value = yi; draw(); }, 1100); });
    document.querySelectorAll('#cm-mode button').forEach(b => b.addEventListener('click', () => { mode = b.dataset.m; document.querySelectorAll('#cm-mode button').forEach(x => x.setAttribute('aria-pressed', x === b)); key(); draw(); }));
    key(); draw();
    // ---- counties against Texas, as a line chart
    (() => {
      const add = $('#cl-add'), cl = $('#cl'), PAL = ['#4a7db5', '#c0682f', '#2a7b73', '#c9a227', '#6b8e23', '#7b5ea7', '#b0447a'], MAXC = 8;
      let chosen = [], cmode = 'm', hoverI = null, geo = null;
      const sorted = [...names].sort((a, b) => a.localeCompare(b));
      const TX = P.years.map((_, i) => { let r = 0, d = 0, rg = 0, tt = 0;
        names.forEach(n => { const v = P.v[n] && P.v[n][i]; if (!v) return; r += v[2] || 0; d += v[3] || 0; if (v[4]) { rg += v[4]; tt += v[5] || 0; } });
        return [mgn(d, r), rg ? Math.round(tt / rg * 1000) / 10 : null, r, d]; });
      const W = 860, H = 430, L = 54, R = 150, T = 16, B = 32, X = i => L + i / (NY - 1) * (W - L - R);
      const pres = P.race.map(r => r === 'President');
      const pick = (arr, i) => { const v = arr && arr[i]; return v ? (cmode === 'm' ? v[0] : v[1]) : null; };
      const lab = v => cmode === 'm' ? MG(v) : (v == null ? 'no data' : v.toFixed(1) + '%');
      const tick = v => cmode === 'm' ? (v === 0 ? 'Even' : (v > 0 ? 'D+' : 'R+') + Math.abs(v)) : v + '%';
      const colorOf = n => PAL[chosen.indexOf(n) % PAL.length];
      const lastIdx = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return i; return -1; };
      const chips = () => { $('#cl-chips').innerHTML = chosen.map(n => `<span style="display:inline-flex;align-items:center;gap:6px;border:1px solid var(--rule);border-radius:999px;padding:2px 4px 2px 10px;font-size:13px;background:var(--surface)"><i style="width:14px;height:4px;border-radius:2px;background:${colorOf(n)};display:inline-block"></i>${esc(n)}<button type="button" data-n="${esc(n)}" aria-label="Remove ${esc(n)}" style="border:0;background:none;color:var(--ink-3);cursor:pointer;font-size:15px;line-height:1;padding:0 6px">×</button></span>`).join('');
        add.innerHTML = `<option value="">${chosen.length >= MAXC ? 'Remove one to add another' : 'Choose a county…'}</option>` + sorted.filter(n => !chosen.includes(n)).map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join(''); add.disabled = chosen.length >= MAXC; };
      const render = () => {
        chips();
        const S = chosen.map(n => ({ n, a: P.years.map((_, i) => pick(P.v[n], i)), c: colorOf(n), w: 2.4 }));
        const tv = P.years.map((_, i) => cmode === 'm' ? TX[i][0] : TX[i][1]), all = [...S.flatMap(s => s.a), ...tv].filter(x => x != null); let lo, hi; const ticks = [];
        if (cmode === 'm') { const m = Math.max(20, ...all.map(Math.abs)), st = m > 60 ? 50 : m > 30 ? 20 : 10, top = Math.ceil(m / st) * st; lo = -top; hi = top; for (let t = lo; t <= hi; t += st) ticks.push(t); }
        else { lo = Math.max(0, Math.floor((Math.min(...all, 100) - 5) / 10) * 10); hi = Math.min(100, Math.ceil((Math.max(...all, 0) + 5) / 10) * 10); const st = hi - lo > 50 ? 20 : 10; for (let t = lo; t <= hi; t += st) ticks.push(t); }
        const Y = v => T + (hi - v) / (hi - lo) * (H - T - B); geo = { S, tv };
        const path = a => { let d = '', pen = false; a.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`; pen = true; }); return d; };
        const dots = (a, c, r) => a.map((v, i) => v == null ? '' : `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${r}" fill="${pres[i] ? c : 'var(--surface)'}" stroke="${c}" stroke-width="${pres[i] ? 1 : 2}"/>`).join('');
        const series = [...S.map(s => ({ name: s.n, a: s.a, c: s.c, w: s.w, dash: '' })), { name: 'Texas', a: tv, c: '#888', w: 2.8, dash: '7 5' }];
        // end labels, nudged apart so they do not overlap
        const ends = series.map(s => { const li = lastIdx(s.a); return li < 0 ? null : { s, li, y: Y(s.a[li]) }; }).filter(Boolean).sort((p, q) => p.y - q.y);
        ends.forEach((e, k) => { e.ly = k ? Math.max(e.y, ends[k - 1].ly + 15) : e.y; }); for (let k = ends.length - 1; k >= 0; k--) { const mx = H - B - 2 - (ends.length - 1 - k) * 15; if (ends[k].ly > mx) ends[k].ly = mx; }
        const sum = `In ${P.years[NY - 1]}: ` + series.map(s => `${s.name} ${lab(s.a[NY - 1])}`).join(', ') + '.';
        $('#cl-sum').textContent = sum;
        cl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc('Line chart. ' + sum)}" style="width:100%;height:auto;max-height:520px">
          ${cmode === 'm' ? `<rect x="${L}" y="${T}" width="${W - L - R + 24}" height="${Y(0) - T}" fill="color-mix(in oklab, var(--dem) 9%, var(--surface))"/><text x="${L + 8}" y="${T + 16}" font-size="13" font-weight="700" fill="var(--ink)">More Democratic ↑</text><text x="${(L + W - R) / 2}" y="${H - B - 8}" font-size="13" font-weight="700" fill="var(--ink)" text-anchor="middle">More Republican ↓</text>` : ''}
          ${ticks.map(t => `<line x1="${L}" x2="${W - R + 24}" y1="${Y(t)}" y2="${Y(t)}" stroke="${cmode === 'm' && t === 0 ? 'var(--ink-2)' : 'var(--grid)'}" stroke-width="${cmode === 'm' && t === 0 ? 1.6 : 1}"/><text x="${L - 8}" y="${Y(t) + 4}" font-size="12" fill="var(--ink-2)" text-anchor="end">${tick(t)}</text>`).join('')}
          ${P.years.map((y, i) => `<text x="${X(i)}" y="${H - 10}" font-size="12" fill="var(--ink-2)" text-anchor="middle">${y}</text>`).join('')}
          ${[...series].reverse().map(s => `<path d="${path(s.a)}" fill="none" stroke="${s.c}" stroke-width="${s.w}" stroke-linejoin="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>${dots(s.a, s.c, s.w > 4 ? 5 : 3.5)}`).join('')}
          ${ends.map(e => `<text x="${X(e.li) + 12}" y="${e.ly + 4}" font-size="13"${e.s.name === 'Tarrant' ? ' font-weight="700"' : ''} fill="${e.s.c}">${esc(e.s.name)}  ${lab(e.s.a[e.li])}</text>`).join('')}
          <line id="cl-g" y1="${T}" y2="${H - B}" stroke="var(--ink-3)" stroke-width="1" stroke-dasharray="3 3" hidden/>
          <rect x="${L}" y="${T}" width="${W - L - R + 24}" height="${H - T - B}" fill="transparent" style="cursor:crosshair"/></svg><div class="pm-tip" hidden style="max-width:280px"></div>`;
        $('#cl-key').innerHTML = `<span><svg width="12" height="12"><circle cx="6" cy="6" r="4.5" fill="var(--ink-2)"/></svg>Presidential year</span><span><svg width="12" height="12"><circle cx="6" cy="6" r="4" fill="var(--surface)" stroke="var(--ink-2)" stroke-width="2"/></svg>Other year</span><span><i class="sw" style="background:repeating-linear-gradient(90deg,#888 0 6px,transparent 6px 10px);height:3px;border:0"></i>Texas</span>`;
        if (hoverI != null) show(hoverI);
      };
      const show = i => { const g = $('#cl-g'), tip = $('#cl .pm-tip'); if (!g || !geo) return; hoverI = i; const cd = P.cand[i];
        g.setAttribute('x1', X(i)); g.setAttribute('x2', X(i)); g.removeAttribute('hidden');
        const rows = [...geo.S.map(s => ({ n: s.n, v: s.a[i], c: s.c })), { n: 'Texas', v: geo.tv[i], c: '#888' }].sort((p, q) => (q.v ?? -1e9) - (p.v ?? -1e9));
        tip.innerHTML = `<b>${P.years[i]} ${esc(P.race[i])}</b><br><small>${esc(cd[1])} (D) vs ${esc(cd[0])} (R)</small>` + rows.map(r => `<div style="display:flex;justify-content:space-between;gap:14px"><span><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${r.c};margin-right:5px"></i>${esc(r.n)}</span><b>${lab(r.v)}</b></div>`).join('');
        tip.hidden = false; const box = cl.getBoundingClientRect(), px = X(i) / W * box.width, tw = tip.offsetWidth;
        tip.style.left = Math.max(4, px + 14 + tw > box.width - 4 ? px - tw - 14 : px + 14) + 'px'; tip.style.top = '8px'; };
      const move = ev => { const svg = $('#cl svg'); if (!svg) return; const b = svg.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * W; show(Math.max(0, Math.min(NY - 1, Math.round((x - L) / (W - L - R) * (NY - 1))))); };
      cl.addEventListener('pointermove', move); cl.addEventListener('pointerdown', move);
      cl.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') { hoverI = null; const g = $('#cl-g'), tip = $('#cl .pm-tip'); if (g) g.setAttribute('hidden', ''); if (tip) tip.hidden = true; } });
      add.addEventListener('change', () => { if (add.value && chosen.length < MAXC && !chosen.includes(add.value)) chosen.push(add.value); render(); });
      $('#cl-chips').addEventListener('click', ev => { const b = ev.target.closest('button[data-n]'); if (b) { chosen = chosen.filter(n => n !== b.dataset.n); render(); } });
      document.querySelectorAll('#cl-mode button').forEach(b => b.addEventListener('click', () => { cmode = b.dataset.m; document.querySelectorAll('#cl-mode button').forEach(x => x.setAttribute('aria-pressed', x === b)); render(); }));
      render();
    })();
  }

  function home() {
    const S = D.state, m26 = mg(S.d26, S.r26), to = S.cast / S.reg * 100;
    document.title = 'Texas: every county, 1992 to 2026 · See It. Name It. Fight It.';
    app.innerHTML = `<header><div class="eyebrow"><span>Texas</span><span>254 counties</span><span>1992 to 2026</span></div>
      <h1>Texas, county by county</h1>
      <p class="dek">Texas went ${lb(m26)} for governor in 2026, with ${S.blue} Democratic counties. This is where each county's story lives: how it voted every election since 1992, who lives there, and how it stacks up against the state.</p>
      <p class="asof">Each county page starts from the series <b>Texas didn't swing. It climbed.</b> Every county has its own page.</p></header>
    <section class="tx-sec"><a class="panel" href="../turnout/index.html" style="display:block;text-decoration:none;color:inherit"><b>2026 Across Texas ›</b><br><span>Turnout and the vote in every county, the early vote day by day, the seven statewide races, and who voted, with Tarrant against the rest of the state.</span></a></section>
    <section class="tx-sec"><div class="stats"><div><b class="${cls(m26)}">${lb(m26)}</b><span>Texas margin, governor 2026</span></div><div><b>${S.blue}</b><span>Democratic counties, 2026</span></div><div><b>${to.toFixed(1)}%</b><span>of registered voters cast a ballot</span></div></div></section>
    <section class="tx-sec" id="cm-sec"><h2>County by county, 2000 to 2026</h2>
      <p class="sub">All 254 Texas counties, colored by the top-of-ticket result in each November election, or by turnout. Drag the slider or press play to watch the state change, and tap a county for its history. Tarrant is outlined.</p>
      <div class="pm-ctl"><div class="seg" role="group" aria-label="Color by" id="cm-mode"><button type="button" aria-pressed="true" data-m="m">Margin</button><button type="button" aria-pressed="false" data-m="t">Turnout</button></div>
        <button type="button" id="cm-play" class="pm-play" aria-label="Play through the years">▶</button><input type="range" id="cm-yr" min="0" max="13" step="1" value="13" aria-label="Election"><b id="cm-lab" class="pm-lab"></b></div>
      <p id="cm-sum" class="pm-sum"></p>
      <div class="pm" id="cm"><p class="note">Loading the map…</p></div><div id="cm-key" class="pm-key"></div><p id="cm-go" class="note"></p>
      <p class="note">The race shown is President in presidential years and governor in midterms, except 2006 and 2018, which use the U.S. Senate race (a four-way governor’s race in 2006, a weak Democratic nominee for governor in 2018). The margin is the Democrat minus the Republican as a share of the two. Turnout is the votes in that race as a share of the state’s registered voters; Tarrant’s own turnout uses the county’s registered-voter count. Sources: Texas Secretary of State county-by-county results, 2000 to 2026. For the 2026 map and every 2026 race, see <a href="${ROOT}turnout/index.html">2026 Across Texas</a>.</p></section>
    <section class="tx-sec"><h2>Texas since 1992</h2><p class="sub">Statewide margin in the top-of-ticket race each election. Up is more Democratic.</p><div id="sl"></div><p class="note">President in presidential years, governor in the other midterms, U.S. Senate in 2006 and 2018. Hover or touch a year to see it.</p></section>
    <section class="tx-sec" id="cl-sec"><h2>Any county against Texas, 2000 to 2026</h2>
      <p class="sub">Pick any of the 254 counties to see its top-of-ticket result in every November election since 2000, with the whole state as the dashed line. Add more counties to compare them. Hover or tap the chart for the numbers in each year. It starts with Texas alone.</p>
      <div class="pm-ctl"><label for="cl-add" style="font-size:13px;color:var(--ink-2)">Add a county</label>
        <select id="cl-add" style="font:inherit;font-size:14px;padding:5px 8px;border:1px solid var(--rule);border-radius:6px;background:var(--surface);color:var(--ink);min-width:12em"></select>
        <div class="seg" role="group" aria-label="Show" id="cl-mode"><button type="button" aria-pressed="true" data-m="m">Margin</button><button type="button" aria-pressed="false" data-m="t">Turnout</button></div></div>
      <div id="cl-chips" style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0"></div>
      <p id="cl-sum" class="pm-sum"></p>
      <div class="pm" id="cl"><p class="note">Loading the chart…</p></div><div id="cl-key" class="pm-key"></div>
      <p class="note">Same races and same numbers as the map above: President in presidential years (filled dots) and governor in midterms (hollow dots), except 2006 and 2018, which use the U.S. Senate race. Margin is the Democrat minus the Republican as a share of the two, so up is more Democratic. The dashed Texas line adds up all 254 counties. Turnout is the votes in that race as a share of registered voters on the state’s count (Tarrant uses the county’s own count); the state’s registered-voter counts are not available for 2020 to 2024, so those years are blank. The race changes with the year, so compare like years. Source: Texas Secretary of State county-by-county results.</p></section>
        <section class="tx-sec" id="districts"><h2>Every district race, 2026</h2>
      <p class="sub">The Texas House, Texas Senate and U.S. House races, with each district’s winner and margin. Open a group for the list, or search by district number or candidate. Each district has its own page with every election since 2000.</p>
      <div class="tx-find"><input id="dq" type="search" placeholder="Search districts or candidates" aria-label="Search districts or candidates"></div>
      ${['house','senate','cong'].map(ch => dgroup(ch)).join('')}
      <p class="note">Margin is the Democrat minus the Republican as a share of the two. Seats with no Democrat or no Republican on the ballot show no margin. District lines change with redistricting, so a district number is not always the same set of voters from one decade to the next. Races: Texas Secretary of State county results, added up by district.</p></section>
    <section class="tx-sec"><h2>Find a county</h2><div class="tx-find"><input id="q" type="search" placeholder="Search 254 counties" aria-label="Search counties"></div>
      <table class="tx-tab" id="ct"><thead><tr><th><button data-s="name">County</button></th><th class="n"><button data-s="m">2026 margin</button></th><th class="n hm"><button data-s="g">Growth, 2000–24</button></th><th class="hm">Group</th></tr></thead><tbody></tbody></table>
      <p class="note">Growth is population change from the 2000 Census to the 2024 estimate. The group is the county's growth group from the series: Shrinking, 0–25%, 25–75% or 75%+. Tarrant County has its own full section: <a href="${ROOT}tarrant/index.html">Tarrant County</a>. For the 2026 turnout and vote by county, see <a href="${ROOT}turnout/index.html">2026 Across Texas</a>.</p></section>`;
    app.querySelector('#sl').appendChild(chart([{ name: 'Texas', v: S.m, cls: 'ln' }], { label: 'Texas statewide margin, 1992 to 2026', races: RACES }));
    (async () => { let P; try { P = await (await fetch(ROOT + 'assets/county_map.json?v=1')).json(); } catch (e) { app.querySelector('#cm').innerHTML = '<p class="note">The map could not load.</p>'; return; } overTime(P); })();
    const tb = app.querySelector('#ct tbody'); let rows = D.counties.slice(), sk = 'name', dir = 1;
    const draw = () => {
      const q = app.querySelector('#q').value.trim().toLowerCase();
      rows.sort((a, b) => sk === 'name' ? dir * a.name.localeCompare(b.name) : dir * ((b[sk] ?? -999) - (a[sk] ?? -999)));
      tb.innerHTML = rows.map(c => { const lk = c.k === 'tarrant' ? ROOT + 'tarrant/index.html' : (D.built.includes(c.k) ? ROOT + 'texas/county-' + c.k + '/' : null);
        return `<tr data-t="${esc(c.name.toLowerCase())}"${q && !c.name.toLowerCase().includes(q) ? ' hidden' : ''}><td>${lk ? `<a href="${lk}">${esc(c.name)}</a>` : `<span class="soon">${esc(c.name)}</span>`}</td><td class="n"><span class="${cls(c.m)}">${lb(c.m)}</span></td><td class="n hm">${c.g == null ? 'n/a' : Math.round(c.g) + '%'}</td><td class="hm">${esc(c.cls)}</td></tr>`; }).join('');
    };
    app.querySelector('#dq').addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); app.querySelectorAll('.dgrp').forEach(g => { let any = false; g.querySelectorAll('tbody tr').forEach(r => { const h = !!q && !r.dataset.t.includes(q); r.hidden = h; if (!h) any = true; }); if (q) g.open = any; g.hidden = !!q && !any; }); });
    app.querySelector('#q').addEventListener('input', draw);
    app.querySelectorAll('#ct th button').forEach(b => b.addEventListener('click', () => { const s = b.dataset.s; if (s === sk) dir = -dir; else { sk = s; dir = s === 'name' ? 1 : 1; } draw(); }));
    draw();
  }

  const PM = {
    dallas: { name: 'Dallas', file: 'dallas_precincts.json', v: 5, yrs: '2002 to 2026', note: 'The race shown is President in presidential years and governor in midterms, except 2006 and 2018, which use the U.S. Senate race (a four-way governor’s race in 2006, a weak Democratic nominee for governor in 2018). Results come from the county’s canvass by precinct; Dallas reports sub-precincts (1004-01, 1004-02), which are added together under the first four characters of the precinct number. Each election is drawn on that year’s own precinct lines, so the map changes shape when the county redrew its precincts, and a precinct can’t be followed from one year to the next. Precincts with fewer than 30 votes are left blank. Dallas renumbered many precincts, most of all after 2010. The 2002, 2004 and 2008 maps are the county’s own; there is no 2006 map, so 2006 uses the 2004 one. The map starts in 2002; Dallas used a different precinct numbering in 2000, and moving those results onto the 2002 precincts left too many holes to be useful. The county didn’t report registered voters by precinct in 2006, so there is no turnout map for that year. Sources: Dallas County Elections Department results files and Texas Legislative Council precinct maps.' },
    denton: { name: 'Denton', file: 'denton_precincts.json', v: 2, yrs: '2018 to 2026', note: 'The race shown is the U.S. Senate race in 2018, President in 2020 and 2024, and governor in 2022 and 2026. Results come from the county’s canvass by precinct, with absentee, early and Election Day votes added together. Each election is drawn on that year’s own precinct lines, so the map changes shape when the county redrew its precincts, and a precinct can’t be followed from one year to the next. Precincts with fewer than 30 votes are left blank. Denton County renumbered nearly all of its precincts between 2020 and 2022 and has split others as it has grown. Precincts with no registered voters are left blank. Sources: Denton County Elections Administration results files and Texas Legislative Council precinct maps.' },
    collin: { name: 'Collin', file: 'collin_precincts.json', v: 2, yrs: '2020 to 2026', note: 'The race shown is President in 2020 and 2024 and governor in 2022 and 2026. Results come from the county’s canvass by precinct, with mail, early and Election Day votes added together. Each election is drawn on that year’s own precinct lines, so the map changes shape when the county redrew its precincts, and a precinct can’t be followed from one year to the next. Precincts with fewer than 30 votes are left blank. Collin County has split precincts and drawn new ones as it has grown. Limited-ballot precincts, which have no registered voters or outline, are not on the map. Sources: Collin County Elections Department results files and Texas Legislative Council precinct maps.' }
  };
  async function precinctMap(cfg) {
    const host = app.querySelector('#pr'); let P;
    try { P = await (await fetch(ROOT + 'assets/' + cfg.file + '?v=' + cfg.v)).json(); } catch (e) { host.innerHTML = '<p class="note">The precinct map could not load.</p>'; return; }
    if (!P.ids) return;
    const $ = s => app.querySelector(s), NY = P.years.length, NP = P.ids.length; { const s0 = $('#pr-yr'); s0.max = NY - 1; s0.value = NY - 1; }
    let yi = NY - 1, mode = 'm', lines = 'own', hot = null, timer = null, curSet = null;
    const yr = () => P.years[yi], MG = m => m == null ? 'too few votes' : `${m >= 0 ? 'D' : 'R'}+${Math.abs(m).toFixed(1)}`;
    const mgOf = r => r && r[2] + r[3] >= 30 ? (r[3] - r[2]) / (r[2] + r[3]) * 100 : null, toOf = r => r && r[0] >= 30 ? r[1] / r[0] * 100 : null;
    const SC = 60, tint = m => `color-mix(in oklab, var(${m >= 0 ? '--dem' : '--rep'}) ${Math.round(10 + 90 * Math.min(1, Math.abs(m) / SC) ** .8)}%, var(--surface))`;
    const ttint = t => `color-mix(in oklab, var(--ink-2) ${Math.round(6 + 84 * Math.max(0, Math.min(1, (t - 15) / 70)))}%, var(--surface))`;
    const HATCH = 'repeating-linear-gradient(45deg, var(--grid) 0 3px, color-mix(in oklab, var(--ink-3) 50%, var(--grid)) 3px 4.5px)';
    const cur = () => lines === 'now' ? { ids: P.ids, p: P.p, d: P.d[yr()], key: 'now' } : (() => { const k = P.ys[yr()], s = P.sets[k]; return { ids: s.ids, p: s.p, d: P.od[yr()], key: k }; })();
    const paint = () => { const C = cur(); if (curSet !== C.key) {
        host.innerHTML = `<svg viewBox="0 0 ${P.w} ${P.h}" role="img" aria-label="Map of ${cfg.name} County by precinct"><defs><pattern id="pr-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45) scale(1.4)"><rect width="8" height="8" fill="var(--grid)"/><line x1="0" y1="0" x2="0" y2="8" stroke="var(--ink-3)" stroke-width="1.6" opacity=".5"/></pattern></defs><g>${C.p.map((d, i) => `<path class="pm-p" data-i="${i}" d="${d}"/>`).join('')}</g><path class="pm-county" d="${P.o}"/></svg><div class="pm-tip" hidden></div>`;
        curSet = C.key; hot = null; } };
    const fillOf = (C, i) => { const r = C.d[i]; if (!r) return 'url(#pr-hatch)'; if (mode === 'm') { const m = mgOf(r); return m == null ? 'url(#pr-hatch)' : tint(m); } const t = toOf(r); return t == null ? 'url(#pr-hatch)' : ttint(t); };
    const spark = i => { const ms = P.years.map(y => mgOf(P.d[y][i])), W = 220, H = 56, top = Math.max(20, ...ms.filter(m => m != null).map(Math.abs)), X = k => 6 + k / (NY - 1) * (W - 12), Y = m => 4 + (top - m) / (2 * top) * (H - 8);
      let d = '', pen = false; ms.forEach((m, k) => { if (m == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(k).toFixed(1)},${Y(m).toFixed(1)}`; pen = true; });
      return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink-3)" stroke-dasharray="2 3"/><path d="${d}" fill="none" stroke="var(--ink-2)" stroke-width="1.5"/>${ms.map((m, k) => m == null ? '' : `<circle cx="${X(k)}" cy="${Y(m)}" r="${k === yi ? 4 : 2}" fill="var(${m >= 0 ? '--dem' : '--rep'})"/>`).join('')}<text x="2" y="${H - 1}" font-size="9" fill="var(--ink-3)">${P.years[0]}</text><text x="${W - 2}" y="${H - 1}" font-size="9" fill="var(--ink-3)" text-anchor="end">${P.years[NY - 1]}</text></svg>`; };
    const showTip = (i, x, y) => { const C = cur(), r = C.d[i], id = C.ids[i], tip = host.querySelector('.pm-tip'); let h = `<b>Precinct ${esc(id)}</b>${lines === 'own' ? ` · ${yr()} lines` : ''}<br>`;
      if (!r) { const st = lines === 'now' ? P.st[yr()][i] : ((P.conv || []).includes(yr()) ? 1 : 4); h += `<small>${st === 2 ? `This precinct did not exist in ${yr()}.` : st === 4 ? `No votes were reported here in ${yr()}.` : `Its lines changed after ${yr()}, so ${yr()} can’t be shown here.`}</small>`; }
      else if (!r[0] && !r[2] && !r[3]) h += `<small>No registered voters or votes here in ${yr()}.</small>`;
      else if (!r[0]) h += `${yr()} ${esc(P.race[yi])}: <b>${MG(mgOf(r))}</b><br><small>Democrat ${N(r[3])} · Republican ${N(r[2])} · registered voters weren’t reported by precinct this year</small>`;
      else { const m = mgOf(r), t = toOf(r); h += `${yr()} ${esc(P.race[yi])}: <b>${MG(m)}</b>${t != null ? ` · turnout ${t.toFixed(0)}%` : ''}<br><small>Democrat ${N(r[3])} · Republican ${N(r[2])} · ${N(r[1])} of ${N(r[0])} registered voted</small>`; if (lines === 'now' && P.st[yr()][i] === 3) h += `<br><small>Added up from older precincts that make up this one.</small>`; if (lines === 'now' && P.st[yr()][i] === 5) h += `<br><small>Same boundaries as a precinct numbered differently in ${yr()}.</small>`; }
      if (lines === 'now') h += spark(i) + `<small>Margin in each November election since ${P.years[0]}; gaps are years its lines don’t match</small>`;
      tip.innerHTML = h; tip.hidden = false; const box = host.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = Math.max(4, Math.min(box.width - tw - 4, x + 14)) + 'px'; tip.style.top = Math.max(4, y - th - 12 < 0 ? y + 16 : y - th - 12) + 'px'; };
    const key = () => { const sw = c => `<i class="sw" style="background:${c}"></i>`;
      $('#pr-key').innerHTML = mode === 'm' ? [-60, -30, -10, 0, 10, 30, 60].map(m => `<span>${sw(m ? tint(m) : 'color-mix(in oklab, var(--dem) 10%, var(--surface))')}${m ? (m > 0 ? 'D+' : 'R+') + Math.abs(m) + (Math.abs(m) === 60 ? ' or more' : '') : 'Even'}</span>`).join('') + `<span>${sw(HATCH)}${lines === 'now' ? 'Lines changed, or too few votes' : 'Too few votes'}</span>`
        : [20, 35, 50, 65, 80].map(t => `<span>${sw(ttint(t))}${t}%</span>`).join('') + `<span>${sw(HATCH)}${lines === 'now' ? 'Lines changed, or too few voters' : 'Too few voters'}</span>`; };
    const draw = () => { paint(); const C = cur(), svg = host.querySelector('svg'); svg.querySelectorAll('.pm-p').forEach(e => { e.style.fill = fillOf(C, +e.dataset.i); });
      const y = yr(); $('#pr-lab').textContent = `${y} · ${P.race[yi]}`;
      const vals = C.d.filter(Boolean), shaded = vals.length, sc = (P.conv || []).includes(y) ? `the ${N(shaded)} precincts on the 2002 map that can be traced back to ${y}` : (shaded < C.ids.length ? `the ${N(shaded)} precincts that reported votes` : `the county’s ${N(shaded)} precincts`);
      if (mode === 'm') { const ms = vals.map(mgOf).filter(m => m != null), d = ms.filter(m => m > 0).length, r = ms.filter(m => m < 0).length; $('#pr-sum').textContent = `In ${y}, Democrats carried ${N(d)} of ${sc} and Republicans ${N(r)}.`; }
      else { const ts = vals.map(toOf).filter(t => t != null).sort((a, b) => a - b), med = ts.length ? Math.round(ts[Math.floor(ts.length / 2)]) : null; $('#pr-sum').textContent = med == null ? `The county didn’t report registered voters by precinct in ${y}, so turnout can’t be shown.` : `In ${y}, turnout in the typical one of ${sc.replace(/^the (\d)/, 'the $1')} was ${med}% of registered voters; a quarter were below ${Math.round(ts[Math.floor(ts.length / 4)])}% and a quarter above ${Math.round(ts[Math.floor(ts.length * 3 / 4)])}%.`; }
      const w = $('#pr-warn'); if (lines === 'now' && shaded < NP * .5) { w.hidden = false; w.innerHTML = `${cfg.name} County has redrawn its precincts since ${y}, so only ${N(shaded)} of today’s ${N(NP)} can be matched to that election. <button type="button" id="pr-own" class="linkbtn" style="font:inherit;color:var(--link,inherit);text-decoration:underline;background:none;border:0;padding:0;cursor:pointer">Show ${y}’s own precincts</button> to see the whole county.`; $('#pr-own').addEventListener('click', () => setLines('own')); } else w.hidden = true;
      key(); if (hot != null) showTip(hot.i, hot.x, hot.y); };
    const setLines = l => { lines = l;  curSet = null; draw(); };
    const at = ev => { const b = host.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; };
    const setHot = (e, ev) => { host.querySelectorAll('.pm-hot').forEach(x => x.classList.remove('pm-hot')); const tip = host.querySelector('.pm-tip'); if (!e) { hot = null; if (tip) tip.hidden = true; return; } e.classList.add('pm-hot'); e.parentNode.appendChild(e); const [x, y] = at(ev); hot = { i: +e.dataset.i, x, y }; showTip(hot.i, x, y); };
    host.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') setHot(ev.target.closest('.pm-p'), ev); });
    host.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') setHot(null); });
    host.addEventListener('click', ev => { const e = ev.target.closest('.pm-p'); setHot(e && (!hot || hot.i !== +e.dataset.i) ? e : null, ev); });
    const sl = $('#pr-yr'), play = $('#pr-play');
    const stop = () => { clearInterval(timer); timer = null; play.textContent = '▶'; play.setAttribute('aria-label', 'Play through the years'); };
    sl.addEventListener('input', () => { stop(); yi = +sl.value; draw(); });
    play.addEventListener('click', () => { if (timer) return stop(); if (yi >= NY - 1) { yi = 0; sl.value = 0; draw(); } play.textContent = '❚❚'; play.setAttribute('aria-label', 'Pause');
      timer = setInterval(() => { if (yi >= NY - 1) return stop(); yi++; sl.value = yi; draw(); }, 1100); });
    $('#pr-mode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.m; $('#pr-mode').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
    
    draw();
  }

  function county() {
    const c = D.county, S = D.state, i26 = years.length - 1;
    const m26 = c.m[i26], t26 = S.m[i26], diff = m26 - t26;
    const cmp = Math.abs(diff) < 0.05 ? 'right at the state margin' : `${Math.abs(diff).toFixed(1)} points ${diff > 0 ? 'more Democratic' : 'more Republican'} than Texas`;
    let hist = '';
    if (c.cross) {
      const x = c.cross;
      if (x.year === 2026) hist = `It had not voted Democratic in any of the 17 races before 2026.`;
      else hist = `It first voted Democratic in ${x.year}, at ${lb(x.margin)}.` + (x.back.length ? ` It went back to Republican in ${list(x.back.map(String))}.` : ' It has stayed Democratic since.');
    } else if (c.blue90) hist = m26 > 0 ? `It voted Democratic in ${c.nD} of the 18 races since 1992.` : `It last voted Democratic in ${c.lastD}.`;
    else hist = 'It has not voted Democratic in any of the 18 races since 1992.';
    const turn = c.reg ? c.cast / c.reg * 100 : null;
    document.title = `${c.name} County · Texas · See It. Name It. Fight It.`;
    const hh = c.hist || {}, ys = Object.keys(hh).map(Number).sort((a, b) => b - a);
    const rr = Object.keys(RN).filter(k => c.races[k]).map(k => [k, c.races[k]]);
    const gov = c.races['GOVERNOR'], sen = c.races['U. S. SENATOR'];
    let xo = '';
    if (gov && sen) { const dR = sen[1] - gov[1], dD = sen[3] - gov[3]; xo = `<p class="note">The 2026 numbers on this site use the governor's race. The Senate race had more crossover in it: ${esc(sen[0])} got ${N(Math.abs(dR))} ${dR < 0 ? 'fewer' : 'more'} votes than ${esc(gov[0])} here, and ${esc(sen[2])} got ${N(Math.abs(dD))} ${dD > 0 ? 'more' : 'fewer'} than ${esc(gov[2])}.</p>`; }
    app.innerHTML = `<p class="crumb"><a href="${ROOT}texas/index.html">Texas</a> › Counties › ${esc(c.name)}</p>
    <header><div class="eyebrow"><span>County</span><span>${esc(c.cls)} growth group</span></div>
      <h1>${esc(c.name)} County</h1>
      <p class="dek">${esc(c.name)} County voted <b class="${cls(m26)}">${lb(m26)}</b> for governor in 2026, ${cmp}. ${hist}</p></header>
    <section class="tx-sec"><div class="stats"><div><b class="${cls(m26)}">${lb(m26)}</b><span>Governor, 2026</span></div><div><b>${turn == null ? 'n/a' : turn.toFixed(1) + '%'}</b><span>of registered voters cast a ballot (Texas ${(S.cast / S.reg * 100).toFixed(1)}%)</span></div><div><b>${c.growth > 0 ? '+' : ''}${Math.round(c.growth)}%</b><span>population, 2000 to 2024</span></div></div></section>
    <section class="tx-sec"><h2>Where ${esc(c.name)} sits</h2><div class="tx-map" id="loc"></div></section>
    <section class="tx-sec"><h2>${esc(c.name)} and Texas, 1992 to 2026</h2><p class="sub">Margin in the top-of-ticket race each election. Up is more Democratic.</p><div id="lc"></div><div class="tx-key"><span><i></i>${esc(c.name)}</span><span><i class="t"></i>Texas</span></div><p class="note">President in presidential years, governor in the other midterms, U.S. Senate in 2006 and 2018. Hover or touch a year to see it.</p></section>
    ${PM[c.k] ? `<section class="tx-sec" id="pr-sec"><h2>${PM[c.k].name} County, precinct by precinct, ${PM[c.k].yrs}</h2>
      <p class="sub">${PM[c.k].name} County’s precincts, colored by the top-of-ticket result in each November election, or by turnout. Drag the slider or press play, and tap a precinct for its history.</p>
      <div class="pm-ctl"><div class="seg" role="group" aria-label="Color by" id="pr-mode"><button type="button" aria-pressed="true" data-m="m">Margin</button><button type="button" aria-pressed="false" data-m="t">Turnout</button></div>
        <button type="button" id="pr-play" class="pm-play" aria-label="Play through the years">▶</button><input type="range" id="pr-yr" min="0" max="9" step="1" value="9" aria-label="Election"><b id="pr-lab" class="pm-lab"></b></div>
      
      <p id="pr-sum" class="pm-sum"></p><p id="pr-warn" class="note" hidden></p>
      <div class="pm" id="pr"><p class="note">Loading the map…</p></div><div id="pr-key" class="pm-key"></div>
      <p class="note">${PM[c.k].note}</p></section>` : ''}
    ${c.cross ? `<section class="tx-sec"><h2>The crossing</h2><ul class="kv"><li><span>First Democratic result</span><span>${c.cross.year}, ${lb(c.cross.margin)}</span></li>${c.cross.worst != null ? `<li><span>Worst margin since</span><span class="${cls(c.cross.worst)}">${lb(c.cross.worst)}</span></li>` : ''}<li><span>Back to Republican</span><span>${c.cross.back.length ? c.cross.back.join(', ') : 'Never'}</span></li></ul><p class="note">A county's first Democratic result is its margin the first time it voted Democratic in this record. Counties that were already Democratic in the 1990s don't get this box.</p></section>` : ''}
    <section class="tx-sec"><h2>Election by election</h2><p class="sub">The top races in every November election on record for ${esc(c.name)} County, starting with 2026. Tap a year to open or close it. Blue is the Democrat, red is the Republican, gray is everyone else.</p>
      <details class="tx-yr" open><summary><b>2026</b><span>${rr.length ? esc(RN[rr[0][0]]) + ' ' + lb(mg(rr[0][1][3], rr[0][1][1])) : ''}</span></summary><div class="sizebar">${rr.map(([r, v]) => bar(RN[r] || r, v)).join('')}</div>${xo}</details>
      ${ys.map(y => { const L = hh[y], t = L[0]; return `<details class="tx-yr"><summary><b>${y}</b><span>${esc(t[0])} ${lb(mg(t[4], t[2]))}</span></summary><div class="sizebar">${L.map(r => bar(r[0], r.slice(1))).join('')}</div></details>`; }).join('')}</section>
    <section class="tx-sec"><h2>About the county</h2><ul class="kv"><li><span>Rank, 2026 margin</span><span>${c.rank} of 254 (1 = most Democratic)</span></li><li><span>Races won by Democrats since 1992</span><span>${c.nD} of 18</span></li><li><span>Non-white share</span><span>${c.nonwhite.toFixed(0)}% in 2000, ${c.nonwhite26.toFixed(0)}% in 2026 <small>(est.)</small></span></li><li><span>Diversity group (2000 share)</span><span>${esc(c.div)}</span></li><li><span>Growth group</span><span>${esc(c.cls)}</span></li><li><span>Population</span><span>${N(c.pop00)} in 2000, ${N(c.pop24)} in 2024</span></li><li><span>Registered voters, 2026</span><span>${N(c.reg)}</span></li><li><span>Ballots cast, 2026</span><span>${N(c.cast)}</span></li><li><span>Registered, did not vote</span><span>${N(c.reg - c.cast)}</span></li></ul></section>
    <section class="tx-sec"><p class="sub"><a href="${ROOT}turnout/index.html"><b>2026 Across Texas ›</b></a> turnout and the vote in every county, with Tarrant against the rest of the state. <a href="${ROOT}texas/index.html">All Texas counties ›</a></p></section>
    ${D.series ? `<section class="tx-sec"><h2>In the series</h2><p class="sub">${esc(D.series)}</p></section>` : ''}
    <section class="notes"><p><b>How to read this.</b> Margin is Democratic minus Republican, as a share of the two-party vote. Turnout is ballots cast divided by registered voters, from the Texas Secretary of State. Population is the 2000 Census and the 2024 estimate. The 2026 non-white share is an estimate. Races: Texas Secretary of State county results.</p></section>`;
    app.querySelector('#lc').appendChild(chart([{ name: 'Texas', v: S.m, cls: 'lt' }, { name: c.name, v: c.m, cls: 'ln' }], { label: `${c.name} County and Texas margin, 1992 to 2026`, races: RACES }));
    drawMap(app.querySelector('#loc'), 'county', c.k);
    if (PM[c.k]) precinctMap(PM[c.k]);
  }

  const DN = { house: ['Texas House', 'house'], senate: ['Texas Senate', 'senate'], cong: ['U.S. House', 'us-house'] };
  const pcol = p => p === 'D' ? 'var(--dem)' : p === 'R' ? 'var(--rep)' : p === 'L' ? '#b8860b' : p === 'G' ? '#4a8f4a' : 'var(--ink-3)';
  const ptag = p => p === 'D' || p === 'R' ? p : p === 'L' ? 'Lib.' : p === 'G' ? 'Green' : 'Other';
  const dlink = (ch, n) => `${ROOT}texas/${DN[ch][1]}-${n}/`;
  function dgroup(ch) {
    const L = (D.dist || {})[ch] || [], nm = DN[ch][0], n26 = L.filter(q => q[1] === 2026), dw = n26.filter(q => q[3] === 'D').length;
    const rows = L.map(q => { const [n, y, w, p, m, dv, rv, dn, rn, x] = q, win = c => c === w ? ' class="win"' : '';
      const cell = (name, v, c) => name ? `<span${win(name)}>${esc(name)}</span>${x ? '' : ''} <small>${N(v)}</small>` : '<span class="soon">none</span>';
      const mm = m == null ? `<small>${q[9] === 2 ? '' : ''}${dn && !rn ? 'No Republican' : rn && !dn ? (dv === 0 && rv === 0 ? '' : 'No Democrat') : 'n/a'}</small>` : `<span class="${cls(m)}">${lb(m)}</span>`;
      return `<tr data-t="${esc((nm + ' district ' + n + ' ' + (dn || '') + ' ' + (rn || '')).toLowerCase())}"><td><a href="${dlink(ch, n)}">${n}</a>${y !== 2026 ? ` <small>(${y})</small>` : ''}</td><td>${cell(dn, dv)}</td><td>${cell(rn, rv)}</td><td class="n">${mm}</td></tr>`; }).join('');
    return `<details class="tx-yr dgrp" data-ch="${ch}"><summary><b>${nm}</b><span>${L.length} districts · Democrats won ${dw} of ${n26.length} races in 2026</span></summary>
      <table class="tx-tab"><thead><tr><th>District</th><th>Democrat</th><th>Republican</th><th class="n">Margin</th></tr></thead><tbody>${rows}</tbody></table>
      ${ch === 'senate' ? '<p class="note">Texas senators serve staggered four-year terms, so only about half the seats are up in a given year. Districts not up in 2026 show their most recent race, with the year.</p>' : ''}</details>`;
  }
  function district() {
    const ch = D.ch, n = D.n, S = D.state, nm = DN[ch][0], ys = Object.keys(D.ys).map(Number).sort((a, b) => b - a);
    const last0 = D.ys[ys[0]], W = last0.c[0], m0 = last0.m, yL = ys[0];
    document.title = `${nm} District ${n} · Texas · See It. Name It. Fight It.`;
    const winP = y => { const r = D.ys[y], t = r.c[0]; return (t[1] === 'D' || t[1] === 'R') ? t[1] : null; };
    const dWins = ys.filter(y => winP(y) === 'D').length, known = ys.filter(y => winP(y)).length;
    const chg = []; const asc = ys.slice().reverse(); for (let i = 1; i < asc.length; i++) { const a = winP(asc[i - 1]), b = winP(asc[i]); if (a && b && a !== b) chg.push(`${asc[i]} (to ${b === 'D' ? 'Democrats' : 'Republicans'})`); }
    const own = last0.c.length === 1 ? `${esc(W[0])} (${W[1]}) was unopposed in ${yL}.` : m0 == null ? `${esc(W[0])} (${ptag(W[1])}) won in ${yL}, with no major-party opponent.` : `${esc(W[0])} (${W[1]}) won in ${yL}, <b class="${cls(m0)}">${lb(m0)}</b>.`;
    const flips = chg.length ? `By district number, the seat changed parties in ${list(chg)}.` : known ? `${dWins === 0 ? 'Republicans' : dWins === known ? 'Democrats' : 'Both parties'} won ${dWins === 0 || dWins === known ? `every race on record since ${ys[ys.length - 1]}` : 'at least one race'}.` : '';
    const cn = D.cn ? `${DN[ch][0]} District ${n} covers all or part of ${list(D.cn[1])} ${D.cn[0] === 2026 ? 'under the 2026 lines' : `(per the ${D.cn[0]} lines)`}.` : '';
    const bar = r => { const t = r.t || 1; return `<div class="sb-row"><div class="sb-track" style="height:22px">${r.c.map(c => `<div class="sb-seg" style="flex:${c[2]} 1 0;background:${pcol(c[1])};color:#fff" title="${esc(c[0])} (${c[1]}): ${N(c[2])}">${c[2] / t >= .16 ? esc(last(c[0])) + ' ' + pc1(c[2] / t) : ''}</div>`).join('')}</div></div>`; };
    const lines = r => `<ul class="kv">${r.c.map((c, i) => `<li><span>${i === 0 ? '<b>' + esc(c[0]) + '</b>' : esc(c[0])} <small>${ptag(c[1])}${c[3] ? ' †' : ''}</small></span><span>${N(c[2])} · ${pc1(c[2] / (r.t || 1))}</span></li>`).join('')}</ul>`;
    const anyInf = ys.some(y => D.ys[y].x);
    const sm = y => { const r = D.ys[y], w = r.c[0]; return `${esc(w[0])} (${w[1]}) ${r.c.length === 1 ? 'unopposed' : r.m == null ? 'no major-party opponent' : lb(r.m)}`; };
    const prev = n > 1 ? `<a href="${dlink(ch, n - 1)}">‹ District ${n - 1}</a>` : '', nxt = n < D.max ? `<a href="${dlink(ch, n + 1)}">District ${n + 1} ›</a>` : '';
    const NOTE = ch === 'cong' ? 'Texas redrew its U.S. House map in 2025, first used in 2026, and earlier in 2003, 2011 and 2021. A district number is a label, not a fixed set of voters, so margins across those years are not a like-for-like trend.' : 'Texas redraws its legislative maps after each census, in 2001, 2011 and 2021. A district number is a label, not a fixed set of voters, so margins across those years are not a like-for-like trend.';
    const dist = years.map(y => D.ys[y] ? D.ys[y].m : null), tu = years.map(y => D.ys[y] && D.ys[y].tu != null ? D.ys[y].tu : null), hasTu = tu.some(v => v != null), tuL = ys.find(y => D.ys[y].tu != null);
    app.innerHTML = `<p class="crumb"><a href="${ROOT}texas/index.html">Texas</a> › <a href="${ROOT}texas/index.html#districts">Districts</a> › ${nm} District ${n}</p>
    <header><div class="eyebrow"><span>${nm}</span><span>District ${n}</span></div>
      <h1>${nm} District ${n}</h1>
      <p class="dek">${own} ${flips} ${cn}</p></header>
    <section class="tx-sec"><div class="stats"><div><b class="${m0 == null ? '' : cls(m0)}">${m0 == null ? 'n/a' : lb(m0)}</b><span>Margin, ${yL}</span></div><div><b>${esc(last(W[0]))}</b><span>${W[1] === 'D' ? 'Democrat' : W[1] === 'R' ? 'Republican' : 'Winner'}, ${yL}</span></div><div><b>${N(last0.t)}</b><span>votes in the race, ${yL}</span></div>${tuL ? `<div><b>${D.ys[tuL].tu.toFixed(1)}%</b><span>est. turnout, ${tuL}</span></div>` : ''}</div></section>
    <section class="tx-sec"><h2>Where it is</h2><p class="sub">${nm} District ${n} as drawn for 2026, shown among the other ${nm} districts. The small map shows where it sits in Texas.</p><div class="dmap" id="dm"><p class="note">Loading the map…</p></div></section>
    <section class="tx-sec"><h2>This district and Texas</h2><p class="sub">Margin in this district’s race each election, against the top-of-ticket margin for Texas. Up is more Democratic. Gaps are years with no Democrat or no Republican on the ballot, or no result on record.</p><div id="lc"></div><div class="tx-key"><span><i></i>${nm} District ${n}</span><span><i class="t"></i>Texas</span></div></section>
    ${hasTu ? `<section class="tx-sec"><h2>Turnout</h2><p class="sub">Estimated share of registered voters who cast a ballot in each November election, in this district and across Texas. Texas does not publish registration by legislative district, so this is built from the counties the district covers (see the note below).</p><div id="tc"></div><div class="tx-key"><span><i></i>${nm} District ${n}</span><span><i class="t"></i>Texas</span></div></section>` : ''}
    <section class="tx-sec"><h2>Election by election</h2><p class="sub">Every November race on record for this district, starting with ${yL}. Tap a year to open or close it. Blue is the Democrat, red is the Republican, other colors are third parties.</p>
      ${ys.map((y, i) => `<details class="tx-yr"${i === 0 ? ' open' : ''}><summary><b>${y}</b><span>${sm(y)}</span></summary>${D.ys[y].tu != null ? `<p class="note" style="margin:0 0 .4rem">Estimated turnout: <b>${D.ys[y].tu.toFixed(1)}%</b> of registered voters</p>` : ''}${bar(D.ys[y])}${lines(D.ys[y])}${D.ys[y].s ? '<p class="note">Special election for an unexpired term.</p>' : ''}</details>`).join('')}
      ${anyInf ? '<p class="note">† The state’s 2020, 2022 and 2024 canvass files do not list party. Party for those candidates comes from their other races and the filer lists, and a few seats where it could not be confirmed are shown in gray.</p>' : ''}</section>
    <section class="tx-sec"><p class="sub">${prev}${prev && nxt ? ' · ' : ''}${nxt}${(prev || nxt) ? ' · ' : ''}<a href="${ROOT}texas/index.html#districts">All ${nm} districts ›</a>${D.money ? ` · <a href="${ROOT}${D.money}"><b>Campaign money in this district ›</b></a>` : ''}</p></section>
    <section class="notes"><p><b>How to read this.</b> Margin is Democratic minus Republican, as a share of the two-party vote. ${NOTE} Races: Texas Secretary of State county results, added up by district. ${hasTu ? 'Turnout is an estimate: for each county in the district, its turnout (ballots cast over registered voters, from the Secretary of State’s county figures), weighted by how much of the county’s vote falls in the district. It is close for districts built from whole counties and rougher where a big county is split among many districts; 2020, 2022 and 2024 registration is estimated from the statewide totals.' : ''} Counties shown are those with votes in the district’s most recent race.</p></section>`;
    (async () => {      // district shape, from the 2026 precincts dissolved by district (build_tx_districts.py)
      const box = app.querySelector('#dm'); if (!box) return;
      let B, Dd; try { [B, Dd] = await Promise.all([fetch(ROOT + 'assets/tx_dist_base.json').then(r => r.json()), fetch(ROOT + `assets/tx_dist_${ch}.json`).then(r => r.json())]); } catch (e) { box.closest('section').hidden = true; return; }
      const me = Dd.d[n]; if (!me) { box.closest('section').hidden = true; return; }
      const b = Dd.b[n], bw = b[2] - b[0], bh = b[3] - b[1], pad = Math.max(bw, bh) * .14 + 30;
      let vw = Math.max(bw + 2 * pad, (bh + 2 * pad) * 1.5), vh = vw / 1.5; vw = Math.min(vw, Dd.w); vh = Math.min(vh, Dd.h);
      const vx = Math.max(0, Math.min(Dd.w - vw, (b[0] + b[2]) / 2 - vw / 2)), vy = Math.max(0, Math.min(Dd.h - vh, (b[1] + b[3]) / 2 - vh / 2));
      const fill = m0 == null ? 'var(--ink-3)' : col(m0);
      const others = Object.keys(Dd.d).filter(k => +k !== n && (() => { const q = Dd.b[k]; return q[2] >= vx && q[0] <= vx + vw && q[3] >= vy && q[1] <= vy + vh; })());
      // put the Texas locator in the corner of the map that the district (and its neighbors' bulk) covers least; if every corner is covered, set it below the map
      const fw = .27, fh = Math.min(.5, fw * (B.h / B.w) * 1.5), cr = { 'right:8px;bottom:8px': [1 - fw, 1 - fh, 1, 1], 'left:8px;bottom:8px': [0, 1 - fh, fw, 1], 'right:8px;top:8px': [1 - fw, 0, 1, fh], 'left:8px;top:8px': [0, 0, fw, fh] };
      const mb = [(b[0] - vx) / vw, (b[1] - vy) / vh, (b[2] - vx) / vw, (b[3] - vy) / vh], ov = r => Math.max(0, Math.min(r[2], mb[2]) - Math.max(r[0], mb[0])) * Math.max(0, Math.min(r[3], mb[3]) - Math.max(r[1], mb[1]));
      const best = Object.entries(cr).map(([k, r]) => [k, ov(r)]).sort((p, q) => p[1] - q[1])[0], below = best[1] > 0;
      const inPos = below ? 'position:static;display:block;margin:8px auto 8px;width:150px' : best[0];
      box.innerHTML = `<svg viewBox="${vx.toFixed(0)} ${vy.toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}" role="img" aria-label="Map of ${nm} District ${n}"><g class="dm-o">${others.map(k => `<path d="${Dd.d[k]}"><title>District ${k}</title></path>`).join('')}</g><g class="dm-c">${Object.values(B.k).map(p => `<path d="${p}"/>`).join('')}</g><path class="dm-me" d="${me}" style="fill:${fill}"/></svg>
        <svg class="dm-in" style="${inPos}" viewBox="0 0 ${B.w} ${B.h}" aria-hidden="true"><path class="dm-s" d="${B.s}"/><path class="dm-me" d="${me}" style="fill:${fill}"/><rect class="dm-r" x="${vx.toFixed(0)}" y="${vy.toFixed(0)}" width="${vw.toFixed(0)}" height="${vh.toFixed(0)}"/></svg>`;
    })();
    if (hasTu) app.querySelector('#tc').appendChild(chart([{ name: 'Texas', v: D.tt, cls: 'lt' }, { name: `District ${n}`, v: tu, cls: 'ln' }], { pct: 1, label: `${nm} District ${n} estimated turnout, 2000 to 2026`, races: years.map(() => 'Estimated turnout') }));
    app.querySelector('#lc').appendChild(chart([{ name: 'Texas', v: S.m, cls: 'lt' }, { name: `District ${n}`, v: dist, cls: 'ln' }], { label: `${nm} District ${n} margin, 2000 to 2026`, races: years.map((y, i) => D.ys[y] ? `${nm} race` : 'No race on record') }));
  }
  D.page === 'home' ? home() : D.page === 'district' ? district() : county();
})();
