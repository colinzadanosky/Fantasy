{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const mmss = s => (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0');

/* ---------- data ---------- */
const symKey = s => s.toUpperCase().replace(/[^A-Z]/g, '');
const BY = new Map(CO.map(c => [symKey(c.t), c]));
for (const l of REST.split('\n')) { const [t, n] = l.split('|'); if (!BY.has(t)) BY.set(t, { t, n, x: 'Nasdaq', sp: 0, rest: true }); }
const base = c => c.n.replace(/ \(Class .\)/, '');
const QUIZ = CO.filter(c => !['GOOG', 'FOX', 'NWS'].includes(c.t)); // one entry per company
const has = (c, f) => c.f.includes(f);
const SECTORS = [...new Set(CO.map(c => c.s))].sort();

/* ---------- saved in this browser ---------- */
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('tt-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tt-' + k, JSON.stringify(v)); } catch {} } };
const best = store.get('best', {}), study = new Set(store.get('study', []).filter(t => BY.has(symKey(t))));
const saveStudy = () => store.set('study', [...study]);

/* ---------- options ---------- */
const LEVEL = ['level', 'Companies', [['easy', 'Household names'], ['sp', 'S&P 500'], ['all', 'Everything']], 'easy'];
const OPTS = {
  blitz: [['min', 'Minutes', [1, 2, 3, 5, 10, 15].map(n => [n, n]), 3], ['pool', 'Which stocks count', [['all', 'S&P 500 + Nasdaq'], ['sp', 'S&P 500 only'], ['nq', 'Nasdaq only']], 'all']],
  sheet: [['size', 'Rows', [10, 20, 30, 50].map(n => [n, n]), 20], LEVEL, ['dir', 'You write', [['name', 'Company names'], ['tick', 'Tickers']], 'name'], ['min', 'Time limit', [[0, 'None'], [2, '2 min'], [5, '5 min'], [10, '10 min']], 0], ['sector', 'Sector', 'sectors', '']],
  twist: [['min', 'Minutes', [2, 3, 5, 10].map(n => [n, n]), 3], ['hard', 'Twists', [['easy', 'Warm-up'], ['mix', 'Mixed'], ['hard', 'Double rules']], 'mix']],
  learn: [['size', 'Questions', [10, 20, 40].map(n => [n, n]), 10], ['level', 'Companies', [...LEVEL[2], ['study', 'Ones I missed']], 'easy'], ['dir', 'You pick', [['name', 'The company'], ['desc', 'What it does']], 'name'], ['sector', 'Sector', 'sectors', '']],
};
const saved = store.get('opts', {});
for (const form of document.querySelectorAll('#modes form')) {
  const m = form.dataset.mode;
  form.querySelector('.opts').innerHTML = OPTS[m].map(([k, lab, vals, def]) => {
    const cur = String(saved[m]?.[k] ?? def), id = m + '-' + k;
    if (vals === 'sectors') return `<div><label class="lab" for="${id}">${lab}</label><select id="${id}" name="${k}"><option value="">All sectors</option>${SECTORS.map(s => `<option${s === cur ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>`;
    return `<fieldset><legend>${lab}</legend><div class="seg">${vals.map(([v, t]) => `<label><input type="radio" id="${id}-${v}" name="${k}" value="${v}"${String(v) === cur ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></fieldset>`;
  }).join('');
  const read = () => Object.fromEntries(new FormData(form));
  form.addEventListener('change', () => { saved[m] = read(); store.set('opts', saved); showBest(); });
  form.addEventListener('submit', e => { e.preventDefault(); start(m, read()); });
}
const bestKey = (m, o) => m + ':' + Object.values(o).join(',');
function showBest() {
  for (const form of document.querySelectorAll('#modes form')) {
    const b = best[bestKey(form.dataset.mode, Object.fromEntries(new FormData(form)))];
    form.querySelector('small').textContent = b === undefined ? '' : 'Your best with these settings: ' + b;
  }
}
function pool(o) {
  if (o.level === 'study' && study.size) { const l = QUIZ.filter(c => study.has(c.t) && (!o.sector || c.s === o.sector)); if (l.length) return l; }
  let p = QUIZ.filter(c => o.level === 'easy' ? has(c, '1') : o.level === 'sp' ? c.sp : true);
  if (o.sector) p = p.filter(c => c.s === o.sector);
  // A narrow sector may have few household names: top up with the rest of that sector.
  const want = +o.size || 10;
  if (p.length < want) p = p.concat(shuffle(QUIZ.filter(c => (!o.sector || c.s === o.sector) && !p.includes(c))).slice(0, want - p.length));
  return p;
}

/* ---------- home board ---------- */
function deal() {
  const row = shuffle(QUIZ.filter(c => has(c, '1') && c.t.length <= 4)).slice(0, 5);
  $('board').innerHTML = row.map(c => `<button type="button" data-t="${esc(c.t)}" aria-label="${esc(c.t)}, show company"><span class="flaps">${c.t.padEnd(4).split('').map(l => `<span class="flap">${esc(l)}</span>`).join('')}</span><span class="name">Who is it?</span></button>`).join('');
}
$('board').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const c = BY.get(symKey(b.dataset.t)); b.classList.add('shown'); b.querySelector('.name').textContent = c.n; b.setAttribute('aria-label', c.t + ', ' + c.n);
});
$('deal').addEventListener('click', deal);
$('about').textContent = `${CO.filter(c => c.sp).length} S&P 500 stocks and ${[...BY.values()].filter(c => c.x === 'Nasdaq').length.toLocaleString('en-US')} Nasdaq listings, as of ${new Date(AS_OF + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Sectors follow the S&P 500 list on Wikipedia; Nasdaq listings come from the exchange's symbol directory. "Software", "AI-related" and "Household names" are this game's own lists. Scores stay in this browser. For learning, not investment advice.`;

/* ---------- round plumbing ---------- */
let G = null, tick = 0;
function view(id) { for (const v of ['home', 'play', 'res']) $(v).hidden = v !== id; scrollTo(0, 0); }
const TITLES = { blitz: 'Name them all', sheet: 'Fill the sheet', twist: 'Name them with a twist', learn: 'Who does this?' };
function start(mode, o, list) {
  clearInterval(tick);
  G = { mode, o, list, score: 0, got: [], used: new Set(), over: false, end: +o.min ? Date.now() + o.min * 60000 : 0 };
  view('play');
  $('title').textContent = TITLES[mode];
  $('scoreLab').textContent = { blitz: 'Named', sheet: 'Correct', twist: 'Points', learn: 'Correct' }[mode];
  $('clockBox').hidden = !G.end;
  $('typing').hidden = mode === 'sheet' || mode === 'learn';
  $('twistBox').hidden = $('skip').hidden = mode !== 'twist';
  $('q').hidden = $('learnBox').hidden = mode !== 'learn';
  $('sheetBox').hidden = mode !== 'sheet';
  $('got').hidden = $('typing').hidden; $('got').innerHTML = '<li class="empty">Your answers will land here.</li>';
  $('guess').value = ''; say('');
  ({ blitz() {}, sheet: startSheet, twist: startTwist, learn: startLearn })[mode]();
  setScore(); beat(); tick = setInterval(beat, 200);
  if (!$('typing').hidden) $('guess').focus();
}
function setScore() { $('score').textContent = G.mode === 'sheet' ? `${G.score}/${G.rows.length}` : G.mode === 'learn' ? `${G.score}/${G.done}` : G.score; }
function beat() {
  if (!G || G.over) return;
  if (G.end) {
    const left = Math.max(0, Math.ceil((G.end - Date.now()) / 1000));
    $('clock').textContent = mmss(left); $('clock').classList.toggle('low', left <= 10);
    if (!left) return finish();
  }
  if (G.mode === 'twist') {
    const left = G.ruleEnd - Date.now();
    $('ruleBar').style.width = Math.max(0, left / 300) + '%';
    if (left <= 0) { nextRule(); say('Time ran out on that one. New twist.', 'bad'); }
  }
}
function say(t, k = '') { $('msg').textContent = t; $('msg').className = 'msg ' + k; }
$('quit').addEventListener('click', () => finish());
$('finish').addEventListener('click', () => finish());
$('back').addEventListener('click', () => { G = null; view('home'); showBest(); });
$('again').addEventListener('click', () => start(G.mode, G.o));
$('drill').addEventListener('click', () => { const l = G.missed; start('learn', { ...(saved.learn || {}), size: l.length, dir: G.o.dir === 'desc' ? 'desc' : 'name', level: 'all', sector: '' }, l); });

/* ---------- typing modes ---------- */
$('enter').addEventListener('submit', e => { e.preventDefault(); for (const w of $('guess').value.split(/[\s,;]+/)) if (w && G && !G.over) tryTicker(w); $('guess').value = ''; $('guess').focus(); });
function tryTicker(raw) {
  const k = symKey(raw), c = BY.get(k);
  if (!c) return miss(`${raw.toUpperCase()} isn't an S&P 500 or Nasdaq ticker.`);
  if (G.used.has(k)) return say(`You already used ${c.t}.`, 'bad');
  if (G.mode === 'blitz') {
    if (G.o.pool === 'sp' && !c.sp) return miss(`${c.t} is ${c.n}, which isn't in the S&P 500.`);
    if (G.o.pool === 'nq' && c.x !== 'Nasdaq') return miss(`${c.t} is ${c.n}, which is listed on ${c.x === 'Cboe' ? 'Cboe' : 'the NYSE'}.`);
    G.score++; land(k, c); say(`${c.t} is ${c.n}.`, 'ok');
  } else {
    const r = G.rule.ok(c);
    if (r === undefined) return say(`${c.t} (${c.n}) is real, but this game has no such details for it. No penalty.`);
    if (!r) return miss(`${c.t} is ${c.n}: ${G.rule.why(c)}. Doesn't fit.`);
    G.score += 10; G.hits++; G.log.at(-1).n++; land(k, c);
    if (G.hits === 3) { G.score += 20; G.log.at(-1).clear = true; nextRule(); say(`${c.t} clears it. 20 bonus points!`, 'ok'); }
    else { say(`${c.t} is ${c.n}. ${3 - G.hits} more to clear.`, 'ok'); info(); }
  }
  setScore();
}
function miss(t) { G.wrong = (G.wrong || 0) + 1; say(t, 'bad'); }
function land(k, c) {
  G.used.add(k); G.got.push(c);
  if (G.got.length === 1) $('got').innerHTML = '';
  $('got').insertAdjacentHTML('afterbegin', item(c));
}
const item = c => `<li><b>${esc(c.t)}</b><span>${esc(c.n)}</span></li>`;

/* ---------- twists ---------- */
// ok(c): true / false / undefined when the game has no data for that company.
const known = f => c => c.rest ? undefined : f(c);
const exch = c => c.x === 'Nasdaq' ? 'Nasdaq-listed' : c.x === 'Cboe' ? 'listed on Cboe' : 'NYSE-listed';
const about = c => c.rest ? exch(c) : `${c.i}, ${exch(c)}`;
const R = (lv, text, ok, why = about) => ({ lv, text, ok, why });
const ind = (...n) => c => n.includes(c.i);
const sect = s => c => c.s === s;
const nasdaq = c => c.x === 'Nasdaq', nyse = c => c.x === 'NYSE';
const soft = c => has(c, 'S'), ai = c => has(c, 'A');
const chips = ind('Semiconductors', 'Semiconductor Materials & Equipment');
const banks = ind('Diversified Banks', 'Regional Banks'), drugs = ind('Biotechnology', 'Pharmaceuticals');
const food = ind('Packaged Foods & Meats', 'Soft Drinks & Non-alcoholic Beverages', 'Distillers & Vintners');
const stores = c => /Retail/.test(c.i), tech = sect('Information Technology');
const hqIn = f => c => c.hq ? f(c.hq) : undefined, state = s => hqIn(h => h.endsWith(', ' + s) || h === s);
const whereIs = c => c.hq ? 'based in ' + c.hq : about(c), born = c => c.y ? 'founded in ' + c.y : about(c);
const both = (a, b) => c => { const x = a(c), y = b(c); return x === false || y === false ? false : x && y; };
const len = c => symKey(c.t).length;
const RULES = [
  R(1, 'Listed on the Nasdaq', nasdaq, exch), R(1, 'Listed on the NYSE', nyse, exch),
  R(1, 'An industrial company', known(sect('Industrials')), c => c.s), R(1, 'A tech company', known(tech), c => c.s), R(1, 'A health care company', known(sect('Health Care')), c => c.s),
  R(1, 'A financial company', known(sect('Financials')), c => c.s), R(1, 'An energy company', known(sect('Energy')), c => c.s),
  R(1, 'A consumer discretionary company: cars, travel, shopping, restaurants', known(sect('Consumer Discretionary')), c => c.s), R(1, 'A consumer staples company: groceries, drinks, household goods', known(sect('Consumer Staples')), c => c.s),
  R(1, 'Must be software', known(soft)), R(1, 'AI-related: chips, cloud, software or data center gear', known(ai)), R(1, 'A chip company', known(chips)),
  R(1, 'A retailer', known(stores)), R(1, 'A bank', known(banks)), R(1, 'Makes medicines', known(drugs)),
  R(1, 'Ticker has one or two letters', c => len(c) <= 2, c => plural(len(c), 'letter')),
  R(2, 'A communication services company', known(sect('Communication Services')), c => c.s), R(2, 'A materials company: metals, chemicals, packaging', known(sect('Materials')), c => c.s), R(2, 'A utility', known(sect('Utilities')), c => c.s), R(2, 'A real estate company', known(sect('Real Estate')), c => c.s),
  R(2, 'Cybersecurity', known(c => has(c, 'Y'))), R(2, 'Defense or aerospace', known(c => has(c, 'D') || c.i === 'Aerospace & Defense')), R(2, 'An insurer or insurance broker', known(c => /insurance/i.test(c.i + c.d) && c.s === 'Financials')),
  R(2, 'Payments or credit cards', known(c => ind('Transaction & Payment Processing Services')(c) || ['AXP', 'COF', 'SYF'].includes(c.t))), R(2, 'Food or drinks you buy at the store', known(food)), R(2, 'A restaurant chain', known(ind('Restaurants'))),
  R(2, 'Airlines, hotels, cruises or travel booking', known(ind('Passenger Airlines', 'Hotels, Resorts & Cruise Lines', 'Hotel & Resort REITs'))), R(2, 'Makes medical devices or supplies', known(ind('Health Care Equipment', 'Health Care Supplies'))),
  R(2, 'Headquartered in California', state('California'), whereIs), R(2, 'Headquartered in Texas', state('Texas'), whereIs), R(2, 'Headquartered in New York State', hqIn(h => /New York$/.test(h)), whereIs), R(2, 'Headquartered in Illinois', state('Illinois'), whereIs), R(2, 'Headquartered in Massachusetts', state('Massachusetts'), whereIs),
  R(2, 'Founded before 1900', c => c.y ? c.y < 1900 : undefined, born), R(2, 'Founded in 2000 or later', c => c.y ? c.y >= 2000 : undefined, born),
  R(2, 'Ticker has a double letter, like AAPL', c => /(.)\1/.test(symKey(c.t)), () => 'no double letter'),
  ...'ACMST'.split('').map(l => R(2, `Ticker starts with ${l}`, c => c.t[0] === l, c => 'starts with ' + c.t[0])),
  R(3, 'Software and on the Nasdaq', known(both(soft, nasdaq))), R(3, 'Software but on the NYSE', known(both(soft, nyse))), R(3, 'AI-related but not a chip company', known(c => ai(c) && !chips(c))), R(3, 'AI-related and on the NYSE', known(both(ai, nyse))),
  R(3, 'An industrial company on the Nasdaq', known(both(sect('Industrials'), nasdaq))), R(3, 'A financial company on the Nasdaq', known(both(sect('Financials'), nasdaq))), R(3, 'Consumer staples on the Nasdaq', known(both(sect('Consumer Staples'), nasdaq))),
  R(3, 'Health care on the NYSE', known(both(sect('Health Care'), nyse))), R(3, 'A tech company on the NYSE', known(both(tech, nyse))), R(3, 'A utility on the Nasdaq', known(both(sect('Utilities'), nasdaq))),
  R(3, 'A Texas energy company', known(c => c.s === 'Energy' && state('Texas')(c)), whereIsToo), R(3, 'A California tech company', known(both(tech, state('California'))), whereIsToo),
  R(3, 'A retailer on the NYSE', known(both(stores, nyse))), R(3, 'A tech company with a three-letter ticker', known(c => tech(c) && len(c) === 3)), R(3, 'In the S&P 500 with a one-letter ticker', c => !!c.sp && len(c) === 1, c => c.sp ? plural(len(c), 'letter') : 'not in the S&P 500'),
];
function whereIsToo(c) { return `${c.s}${c.hq ? ', based in ' + c.hq : ''}`; }
const answers = r => CO.filter(c => r.ok(c) === true && !G.used.has(symKey(c.t)));
function startTwist() { G.log = []; G.seen = []; nextRule(); }
function nextRule() {
  const n = G.log.length, h = G.o.hard;
  const lv = h === 'easy' ? [1] : h === 'hard' ? [3] : n < 2 ? [1] : n < 5 ? [1, 2] : [1, 2, 3];
  const can = q => RULES.filter(r => lv.includes(r.lv) && !q.includes(r) && answers(r).length >= 5);
  let c = can(G.seen); if (!c.length) { G.seen = [G.rule]; c = can(G.seen); }
  if (!c.length) c = RULES.filter(r => r !== G.rule && answers(r).length >= 5);
  G.rule = c[Math.random() * c.length | 0]; G.seen.push(G.rule); G.hits = 0; G.ruleEnd = Date.now() + 30000;
  G.log.push({ r: G.rule, n: 0 });
  $('rule').textContent = G.rule.text; info();
}
function info() { $('twistInfo').textContent = `Twist ${G.log.length}: ${G.hits} of 3`; }
$('skip').addEventListener('click', () => { nextRule(); say('Skipped.'); $('guess').focus(); });

/* ---------- company name matching ---------- */
const DROP = /\b(inc|incorporated|corp|corporation|company|co|plc|ltd|limited|the|holdings|holding|group|class [abc])\b/g;
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(DROP, ' ').replace(/\s+/g, ' ').trim();
const forms = c => [c.n, c.n.replace(/\(.*?\)/g, ''), ...c.a].map(norm).filter(Boolean);
const FORMS = new Map(CO.map(c => [c, forms(c)]));
function dist(a, b) { // edit distance, counting a swapped pair as one slip
  const d = [...Array(a.length + 1)].map((_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
function nameFits(guess, c) {
  const g = norm(guess); if (!g) return false;
  if (FORMS.get(c).includes(g)) return true;
  const other = [...FORMS].filter(([o]) => base(o) !== base(c));
  if (other.some(([, f]) => f.includes(g))) return false;
  const leads = f => f.startsWith(g + ' ');
  if (g.length >= 4 && FORMS.get(c).some(leads) && !other.some(([, f]) => f.some(leads))) return true;
  const slack = s => s.length >= 9 ? 2 : s.length >= 5 ? 1 : 0;
  // Compare against the full name and its leading words, so "Lulu lemon" and "Strykr" both work.
  const near = f => Math.min(...f.flatMap(s => [s, s.split(' ')[0]].filter(x => x.length >= 5).map(x => { const d = Math.min(dist(g, x), dist(g.replace(/ /g, ''), x.replace(/ /g, ''))); return d <= slack(x) ? d : 9; })), 9);
  const mine = near(FORMS.get(c));
  return mine < 9 && !other.some(([, f]) => near(f) <= mine);
}

/* ---------- sheet ---------- */
function startSheet() {
  G.rows = shuffle(pool(G.o)).slice(0, +G.o.size); G.state = G.rows.map(() => '');
  const rev = G.o.dir === 'tick';
  $('sheet').innerHTML = G.rows.map((c, i) => `<div class="row${rev ? ' rev' : ''}" data-i="${i}"><label for="cell-${i}">${esc(rev ? base(c) : c.t)}</label><input type="text" id="cell-${i}" autocomplete="off" autocorrect="off" spellcheck="false"${rev ? ' autocapitalize="characters"' : ''}><button type="button" aria-label="Show the answer for row ${i + 1}">Show</button></div>`).join('');
  $('cell-0').focus({ preventScroll: true });
}
const answer = c => G.o.dir === 'tick' ? c.t : c.n;
function check(i) {
  const c = G.rows[i], el = $('cell-' + i), v = el.value.trim(), row = el.parentElement;
  if (G.state[i] === 'right' || G.state[i] === 'gave') return;
  if (!v) { G.state[i] = ''; row.className = row.className.replace(/ wrong/, ''); el.removeAttribute('aria-invalid'); return; }
  const other = BY.get(symKey(v));
  const ok = G.o.dir === 'tick' ? !!other && !other.rest && base(other) === base(c) : nameFits(v, c);
  G.state[i] = ok ? 'right' : 'wrong'; row.classList.remove('wrong'); row.classList.add(G.state[i]);
  el.setAttribute('aria-invalid', !ok);
  if (ok) { el.value = answer(c); el.readOnly = true; row.querySelector('button').hidden = true; G.score++; setScore(); }
  else G.everWrong = (G.everWrong || new Set()).add(i);
  settled();
}
function settled() { if (G.state.every(s => s === 'right' || s === 'gave')) finish(); }
$('sheet').addEventListener('focusout', e => { if (G && !G.over && e.target.matches('input')) check(+e.target.parentElement.dataset.i); });
$('sheet').addEventListener('input', e => { const r = e.target.parentElement; r.classList.remove('wrong'); });
$('sheet').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('input') || G.over) return;
  e.preventDefault(); const i = +e.target.parentElement.dataset.i; check(i); if (G.over) return;
  const n = G.rows.length; for (let k = 1; k < n; k++) { const j = (i + k) % n; if (!G.state[j]) return $('cell-' + j).focus(); }
});
$('sheet').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || G.over) return;
  const row = b.parentElement, i = +row.dataset.i, el = $('cell-' + i); if (G.state[i] === 'right') return;
  G.state[i] = 'gave'; row.classList.remove('wrong'); row.classList.add('gave'); el.value = answer(G.rows[i]); el.readOnly = true; b.hidden = true; settled();
});

/* ---------- learn ---------- */
function startLearn() { G.qs = shuffle(G.list || pool(G.o)).slice(0, +G.o.size); G.done = 0; G.missed = []; ask(); }
function wrongPicks(c) {
  const mentions = o => c.d.toLowerCase().includes(o.n.toLowerCase().split(' ')[0]) || o.d.toLowerCase().includes(c.n.toLowerCase());
  const ok = QUIZ.filter(o => o !== c && !mentions(o)), lv = G.o.level === 'easy' ? o => has(o, '1') : () => true;
  const tiers = [ok.filter(o => o.i === c.i && lv(o)), ok.filter(o => o.s === c.s && lv(o)), ok.filter(o => o.s === c.s), ok];
  const out = []; for (const t of tiers) for (const o of shuffle(t)) if (out.length < 3 && !out.includes(o)) out.push(o);
  return out;
}
function ask() {
  const c = G.cur = G.qs[G.done], d = G.o.dir === 'desc';
  G.opts = shuffle([c, ...wrongPicks(c)]); G.locked = false;
  $('title').textContent = `Question ${G.done + 1} of ${G.qs.length}`;
  $('q').textContent = d ? `What does ${c.n} (${c.t}) do?` : c.d + '.';
  $('choices').className = d ? 'long' : '';
  $('choices').innerHTML = G.opts.map((o, i) => `<button type="button" data-i="${i}"><kbd>${i + 1}</kbd><span>${esc(d ? o.d : o.n)}</span></button>`).join('');
  $('fact').hidden = true; setScore();
}
function pick(i) {
  if (G.locked) return; G.locked = true; G.done++;
  const c = G.cur, right = G.opts[i] === c;
  if (right) { G.score++; study.delete(c.t); } else { G.missed.push(c); study.add(c.t); }
  saveStudy();
  [...$('choices').children].forEach((b, j) => { b.disabled = true; if (G.opts[j] === c) b.classList.add('yes'); else if (j === i) b.classList.add('no'); });
  const f = [['Ticker', c.t], ['Trades on', c.x === 'Nasdaq' ? 'Nasdaq' : c.x === 'Cboe' ? 'Cboe' : 'NYSE'], ['Sector', c.s], ['Industry', c.i], ['Headquarters', c.hq], ['Roots go back to', c.y]].filter(x => x[1]);
  $('fact').innerHTML = `<div class="tools" style="margin:0;align-items:center"><h2>${right ? 'Right, it’s ' : 'Not quite. It’s '}${esc(c.n)}</h2><button type="button" class="go" id="next">${G.done < G.qs.length ? 'Next question' : 'See results'}</button></div>
    <dl>${f.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
    <div><h3>The other choices</h3><ul class="others" style="margin-top:10px">${G.opts.filter(o => o !== c).map(o => `<li><b>${esc(o.n)} (${esc(o.t)})</b> ${esc(o.d)}.</li>`).join('')}</ul></div>`;
  $('fact').hidden = false; setScore();
  $('next').addEventListener('click', next); $('next').focus({ preventScroll: true });
}
function next() { if (G.done < G.qs.length) { ask(); scrollTo(0, 0); } else finish(); }
$('choices').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.i); });
addEventListener('keydown', e => { if (G?.mode === 'learn' && !G.over && !G.locked && !e.ctrlKey && !e.metaKey && !e.altKey && /^[1-4]$/.test(e.key)) pick(e.key - 1); });

/* ---------- results ---------- */
const listing = (h, cs) => cs.length ? `<div><h2>${h}</h2><ul class="got">${cs.map(item).join('')}</ul></div>` : '';
const details = (h, cs) => cs.length ? `<div><h2>${h}</h2><ul class="others">${cs.map(c => `<li><b>${esc(c.t)}, ${esc(c.n)}</b> ${esc(c.d)}.</li>`).join('')}</ul></div>` : '';
function bars(cs) {
  const n = {}; for (const c of cs) n[c.s || 'Other Nasdaq'] = (n[c.s || 'Other Nasdaq'] || 0) + 1;
  const e = Object.entries(n).sort((a, b) => b[1] - a[1]); if (!e.length) return '';
  return `<div><h2>Your sectors</h2>${e.map(([s, k]) => `<div class="sec"><span>${esc(s)}</span><i style="width:${k / e[0][1] * 100}%"></i><b>${k}</b></div>`).join('')}</div>`;
}
function finish() {
  if (!G || G.over) return;
  if (G.mode === 'sheet') G.rows.forEach((_, i) => { if (!G.state[i]) check(i); });
  if (G.over) return; // the last check can complete the sheet by itself
  G.over = true; clearInterval(tick);
  const s = G.score, m = G.mode, key = bestKey(m, G.o), old = best[key];
  let head, sub = '', html = '', full = true; G.missed ||= [];
  if (m === 'blitz') {
    head = `You named ${plural(s, 'ticker')}`;
    const inPool = c => G.o.pool === 'sp' ? c.sp : G.o.pool === 'nq' ? c.x === 'Nasdaq' : true;
    const left = shuffle(QUIZ.filter(c => has(c, '1') && inPool(c) && !G.used.has(symKey(c.t)) && !(c.t === 'GOOGL' && G.used.has('GOOG'))));
    G.missed = left.slice(0, 24);
    html = bars(G.got) + listing('Big names you left on the table', G.missed) + listing('Everything you named', G.got);
  } else if (m === 'twist') {
    const done = G.log.filter(l => l.clear).length;
    head = `${plural(s, 'point')}, ${plural(done, 'twist')} cleared`;
    html = `<div><h2>Answers that would have worked</h2><ul class="others">${G.log.map(l => { const a = answers(l.r), fame = shuffle(a.filter(c => has(c, '1'))), ex = [...fame, ...shuffle(a.filter(c => !has(c, '1')))].slice(0, 5); return `<li><b>${esc(l.r.text)}</b> (you got ${l.n}): ${ex.map(c => `${esc(c.n)} (${esc(c.t)})`).join(', ')}</li>`; }).join('')}</ul></div>` + listing('Everything you named', G.got);
  } else if (m === 'sheet') {
    head = `${s} of ${G.rows.length} correct`; G.missed = G.rows.filter((_, i) => G.state[i] !== 'right');
    html = details('The ones to learn', G.missed) + listing('The ones you knew', G.rows.filter((_, i) => G.state[i] === 'right'));
  } else {
    full = G.done === G.qs.length; head = `${s} of ${G.done} correct`;
    html = details('Worth another look', G.missed) + listing('The ones you knew', G.qs.slice(0, G.done).filter(c => !G.missed.includes(c)));
    if (study.size) sub = `${plural(study.size, 'company').replace('companys', 'companies')} on your study list.`;
  }
  if (full && !G.list && s > 0) {
    if (old === undefined || s > old) { best[key] = s; store.set('best', best); sub = (old === undefined ? 'First score with these settings. ' : `New best, up from ${old}. `) + sub; }
    else sub = `Your best with these settings is ${old}. ` + sub;
  }
  if (m !== 'learn') for (const c of m === 'sheet' ? G.missed : []) study.add(c.t);
  saveStudy();
  $('resHead').textContent = head; $('resSub').textContent = sub; $('drill').hidden = !G.missed.length;
  $('body').innerHTML = html || '<p>No answers this time. Give it another go.</p>';
  view('res'); $('again').focus({ preventScroll: true });
}

deal(); showBest();
self.TT = { nameFits, BY, RULES, CO, get G() { return G; } }; // used by build/test.js
}
