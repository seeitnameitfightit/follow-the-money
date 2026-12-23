/* Site-wide header: the five branches (Tarrant County, Texas, Legislature, Elections, TX Campaign Finance). Added to every page by build_offices.py. */
(function () {
  if (document.querySelector('.site-nav')) return;
  const me = document.currentScript || [...document.scripts].find(x => /assets\/nav\.js/.test(x.src));
  if (!me) return;
  const root = me.src.replace(/assets\/nav\.js.*$/, '');
  const rel = location.href.startsWith(root) ? location.href.slice(root.length) : '';
  const top = rel.split(/[/?#]/)[0];
  const SEC = { tarrant: 't', electorate: 't', numbers: 't', texas: 'x', legislature: 'l', elections: 'e', turnout: 'x', money: 'm', explorer: 'm', club: 'm', web: 'm', races: 'm', statewide: 'm', senate: 'm', house: 'm', sboe: 'm', courts: 'm', local: 'm', parties: 'm' };
  const sub = rel.split(/[?#]/)[0].split('/')[1] || '';
  const on = top === 'electorate' && (sub === '' || sub === 'index.html') ? 'e' : (SEC[top] || '');      // electorate/ itself is How Tarrant voted (Elections); its district and precinct pages sit under Tarrant County
  const link = (k, href, label) => `<a href="${root}${href}"${on === k ? ' aria-current="page"' : ''}>${label}</a>`;
  document.body.insertAdjacentHTML('afterbegin', `<header class="site-nav"><div class="sn-in">
    <a class="sn-brand" href="${root}index.html"><b>See It. Name It. Fight It.</b><span>Data</span></a>
    <nav aria-label="Main">${link('t', 'tarrant/index.html', 'Tarrant County')}${link('x', 'texas/index.html', 'Texas')}${link('l', 'legislature/index.html', 'Legislature')}${link('e', 'elections/index.html', 'Elections')}${link('m', 'money/index.html', 'TX Campaign Finance')}</nav></div></header>`);
})();
