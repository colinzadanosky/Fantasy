{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const mmss = s => (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0');

/* ---------- data ---------- */
const symKey = s => s.toUpperCase().replace(/[^A-Z]/g, '');
const BY = new Map(); // BF.A and BFA share letters, so a plain ticker wins over a share class
for (const c of CO) { const k = symKey(c.t), o = BY.get(k); if (!o || o.t.includes('.')) BY.set(k, c); }
const base = c => c.n.replace(/ \(Class .\)/, '');
const QUIZ = CO.filter(c => !c.dup && !c.k && c.x !== 'OTC' && c.d); // one entry per real company on a US exchange
const has = (c, f) => c.f.includes(f);
const SECTORS = SECS.filter(Boolean);
const where = c => c.x === 'Nasdaq' ? 'on the Nasdaq' : c.x === 'OTC' ? 'over the counter' : 'on the ' + c.x;

/* ---------- saved in this browser ---------- */
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('tt-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tt-' + k, JSON.stringify(v)); } catch {} } };
const best = store.get('best', {}), study = new Set(store.get('study', []).filter(t => BY.has(symKey(t))));
const saveStudy = () => store.set('study', [...study]);

/* ---------- options ---------- */
const LEVEL = ['level', 'Companies', [['easy', 'Household names'], ['sp', 'S&P 500'], ['big', 'Over $2 billion'], ['all', 'Every company']], 'easy'];
const OPTS = {
  blitz: [['min', 'Minutes', [1, 2, 3, 5, 10, 15].map(n => [n, n]), 3], ['pool', 'Which stocks count', [['all', 'Every stock'], ['sp', 'S&P 500 only'], ['nq', 'Nasdaq only']], 'all']],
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
  let p = QUIZ.filter(c => o.level === 'easy' ? has(c, '1') : o.level === 'sp' ? c.sp : o.level === 'big' ? c.cap >= 2000 : true);
  if (o.sector) p = p.filter(c => c.s === o.sector);
  // A narrow sector may have few household names: top up with the rest of that sector.
  const want = +o.size || 10;
  if (p.length < want) p = p.concat(shuffle(QUIZ.filter(c => (!o.sector || c.s === o.sector) && !p.includes(c))).slice(0, want - p.length));
  return p;
}

/* ---------- home ---------- */
$('about').textContent = `${QUIZ.length.toLocaleString('en-US')} companies on the NYSE, Nasdaq and other US exchanges, as of ${new Date(AS_OF + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Typed answers also count for other share classes, funds, blank-check companies and large foreign stocks traded over the counter. Listings come from the exchanges' symbol directory; S&P 500 membership and page views from Wikipedia; other company details from FinanceDatabase and US-Stock-Symbols, so clues for smaller companies are automatic and may be out of date. "AI-related" and "Household names" are this game's own lists. In the daily game, rarity comes from Wikipedia page views or company size, not from what other players typed. Scores stay in this browser. Not investment advice.`;

/* ---------- round plumbing ---------- */
let G = null, tick = 0;
function view(id) { for (const v of ['home', 'play', 'res']) $(v).hidden = v !== id; scrollTo(0, 0); }
const TITLES = { blitz: 'Name them all', sheet: 'Fill the sheet', twist: 'Name them with a twist', learn: 'Who does this?', daily: 'Daily' };
function start(mode, o, list) {
  clearInterval(tick);
  G = { mode, o, list, score: 0, got: [], used: new Set(), over: false, end: +o.min ? Date.now() + o.min * 60000 : 0 };
  view('play');
  $('title').textContent = TITLES[mode];
  $('scoreLab').textContent = { blitz: 'Named', sheet: 'Correct', twist: 'Points', learn: 'Correct', daily: 'Share price' }[mode];
  $('clockBox').hidden = !G.end;
  $('typing').hidden = mode === 'sheet' || mode === 'learn';
  $('twistBox').hidden = $('skip').hidden = mode !== 'twist' && mode !== 'daily';
  $('price').toggleAttribute('hidden', mode !== 'daily'); $('reveal').hidden = true;
  $('guess').placeholder = 'Company or ticker';
  $('q').hidden = $('learnBox').hidden = mode !== 'learn';
  $('sheetBox').hidden = mode !== 'sheet';
  $('got').hidden = $('typing').hidden || mode === 'daily'; $('got').innerHTML = '<li class="empty">Your answers will land here.</li>';
  $('guess').value = ''; say('');
  ({ blitz() {}, sheet: startSheet, twist: startTwist, learn: startLearn, daily: startDaily })[mode]();
  setScore(); beat(); tick = setInterval(beat, 200);
  if (!$('typing').hidden) $('guess').focus();
}
function setScore() { $('score').textContent = G.mode === 'daily' ? '$' + G.score : G.mode === 'sheet' ? `${G.score}/${G.rows.length}` : G.mode === 'learn' ? `${G.score}/${G.done}` : G.score; }
function beat() {
  if (!G || G.over) return;
  if (G.end) {
    const left = Math.max(0, Math.ceil((G.end - Date.now()) / 1000));
    $('clock').textContent = mmss(left); $('clock').classList.toggle('low', left <= 10);
    if (!left) return finish();
  }
  if (G.mode === 'daily' && !G.shown) {
    const left = G.ruleEnd - Date.now();
    $('ruleBar').style.width = Math.max(0, left / 250) + '%';
    if (left <= 0) reveal(null);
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
$('back').addEventListener('click', () => openTab(tab));
$('again').addEventListener('click', () => G.mode === 'daily' ? practice() : start(G.mode, G.o));
$('drill').addEventListener('click', () => { const l = G.missed; start('learn', { ...(saved.learn || {}), size: l.length, dir: G.o.dir === 'desc' ? 'desc' : 'name', level: 'all', sector: '' }, l); });

/* ---------- typing modes ---------- */
$('enter').addEventListener('submit', e => {
  e.preventDefault(); const v = $('guess').value.trim(); $('guess').value = ''; $('guess').focus();
  if (!v || !G || G.over) return;
  if (G.mode === 'daily') return tryDaily(v);
  for (const part of v.split(/[,;]+/)) {
    const p = part.trim(), words = p.split(/\s+/); if (!p) continue;
    // "aapl msft nvda" is a list of tickers; "general electric" is one company
    if (words.length > 1 && !EXACT.has(norm(p)) && words.every(w => BY.has(symKey(w)))) words.forEach(tryStock); else tryStock(p);
  }
});
function tryStock(raw) {
  if (G.over) return;
  const ok = c => G.mode === 'twist' ? G.rule.ok(c) === true : G.o.pool === 'sp' ? !!c.sp : G.o.pool === 'nq' ? c.x === 'Nasdaq' : true;
  const { c, many } = resolve(raw, ok), k = c && symKey(c.t);
  if (many) return say(`Several companies fit "${raw}". Type a bit more of the name, or the ticker.`, 'bad');
  if (!c) return miss(`Can't find "${raw}" among US-traded stocks.`);
  if (G.used.has(k)) return say(`You already used ${c.n} (${c.t}).`, 'bad');
  if (G.mode === 'blitz') {
    if (!ok(c)) return miss(G.o.pool === 'sp' ? `${c.n} (${c.t}) isn't in the S&P 500.` : `${c.n} (${c.t}) trades ${where(c)}.`);
    G.score++; land(k, c); say(`${c.n} is ${c.t}.`, 'ok');
  } else {
    const r = G.rule.ok(c);
    if (r === undefined) return say(`${c.n} (${c.t}) is real, but this game has no such details for it. No penalty.`);
    if (!r) return miss(`${c.n} (${c.t}): ${G.rule.why(c)}. Doesn't fit.`);
    G.score += 10; G.hits++; G.log.at(-1).n++; land(k, c);
    if (G.hits === 3) { G.score += 20; G.log.at(-1).clear = true; nextRule(); say(`${c.n} (${c.t}) clears it. 20 bonus points!`, 'ok'); }
    else { say(`${c.n} (${c.t}) fits. ${3 - G.hits} more to clear.`, 'ok'); info(); }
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
const known = f => c => !c.s ? undefined : !!f(c);
const exch = c => 'trades ' + where(c);
const about = c => c.i ? `${c.i}, ${exch(c)}` : exch(c);
const R = (lv, text, ok, why = about) => ({ lv, text, ok, why });
// Curated companies use fine-grained S&P industries (n); the rest use broader ones (g).
const ind = (n, g = []) => c => c.sp || c.i !== c.g ? n.includes(c.i) : g.includes(c.g);
const sect = s => c => c.s === s;
const nasdaq = c => c.x === 'Nasdaq', nyse = c => c.x.startsWith('NYSE');
const soft = c => has(c, 'S'), ai = c => has(c, 'A');
const chips = ind(['Semiconductors', 'Semiconductor Materials & Equipment'], ['Semiconductors & Chip Equipment']);
const banks = ind(['Diversified Banks', 'Regional Banks'], ['Banks']), drugs = ind(['Biotechnology', 'Pharmaceuticals'], ['Biotechnology', 'Pharmaceuticals']);
const food = ind(['Packaged Foods & Meats', 'Soft Drinks & Non-alcoholic Beverages', 'Distillers & Vintners'], ['Food Products', 'Beverages']);
const stores = c => /Retail(?! REIT)/.test(c.i), tech = sect('Information Technology');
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
  R(2, 'Cybersecurity', known(c => has(c, 'Y'))), R(2, 'Defense or aerospace', known(c => has(c, 'D') || c.g === 'Aerospace & Defense' || c.i === 'Aerospace & Defense')), R(2, 'An insurer or insurance broker', known(c => /insurance/i.test(c.i) && c.s === 'Financials')),
  R(2, 'Payments or credit cards', known(c => ind(['Transaction & Payment Processing Services'], ['Payments & Specialty Finance'])(c) || ['AXP', 'COF', 'SYF'].includes(c.t))), R(2, 'Food or drinks you buy at the store', known(food)), R(2, 'A restaurant chain', known(c => c.i === 'Restaurants' || /restaurant|coffee chain|burger|pizza|salad chain/i.test(c.d) && /Hospitality/.test(c.g))),
  R(2, 'Airlines, hotels, cruises or travel booking', known(c => ind(['Passenger Airlines', 'Hotels, Resorts & Cruise Lines', 'Hotel & Resort REITs'], ['Airlines', 'Hotel REITs'])(c) || !c.sp && /Hospitality/.test(c.g) && /hotel|resort|cruise|travel|timeshare|vacation/i.test(c.d))), R(2, 'Makes medical devices or supplies', known(ind(['Health Care Equipment', 'Health Care Supplies'], ['Medical Devices & Supplies']))),
  R(2, 'Headquartered in California', state('California'), whereIs), R(2, 'Headquartered in Texas', state('Texas'), whereIs), R(2, 'Headquartered in New York State', hqIn(h => /New York$/.test(h)), whereIs), R(2, 'Headquartered in Illinois', state('Illinois'), whereIs), R(2, 'Headquartered in Massachusetts', state('Massachusetts'), whereIs),
  R(2, 'Founded before 1900', c => c.y ? c.y < 1900 : undefined, born), R(2, 'Founded in 2000 or later', c => c.y ? c.y >= 2000 : undefined, born),
  R(2, 'Ticker has a double letter, like AAPL', c => /(.)\1/.test(symKey(c.t)), () => 'no double letter'),
  ...'ACMST'.split('').map(l => R(2, `Ticker starts with ${l}`, c => c.t[0] === l, c => 'starts with ' + c.t[0])),
  R(2, 'Based outside the United States', c => c.co ? c.co !== 'United States' : undefined, c => c.hq ? 'based in ' + c.hq : 'a US company'),
  R(2, 'Went public in 2020 or later', c => c.ipo ? c.ipo >= 2020 : c.y && c.y < 1990 ? false : undefined, c => c.ipo ? 'public since ' + c.ipo : born(c)),
  R(3, `Went public in ${+AS_OF.slice(0, 4) - 1} or later`, c => c.ipo ? c.ipo >= +AS_OF.slice(0, 4) - 1 : c.y && c.y < 1990 ? false : undefined, c => c.ipo ? 'public since ' + c.ipo : born(c)),
  R(2, 'Worth more than $100 billion', worthy(c => c.cap >= 1e5), money), R(2, 'Worth less than $2 billion', worthy(c => c.cap < 2000), money),
  R(3, 'A bank worth less than $10 billion', worthy(c => c.cap < 1e4 && known(banks)(c)), c => banks(c) ? money(c) : about(c)), R(3, 'A biotech or drugmaker based outside the US', known(c => drugs(c) && c.co && c.co !== 'United States')),
  R(3, 'Software and on the Nasdaq', known(both(soft, nasdaq))), R(3, 'Software but on the NYSE', known(both(soft, nyse))), R(3, 'AI-related but not a chip company', known(c => ai(c) && !chips(c))), R(3, 'AI-related and on the NYSE', known(both(ai, nyse))),
  R(3, 'An industrial company on the Nasdaq', known(both(sect('Industrials'), nasdaq))), R(3, 'A financial company on the Nasdaq', known(both(sect('Financials'), nasdaq))), R(3, 'Consumer staples on the Nasdaq', known(both(sect('Consumer Staples'), nasdaq))),
  R(3, 'Health care on the NYSE', known(both(sect('Health Care'), nyse))), R(3, 'A tech company on the NYSE', known(both(tech, nyse))), R(3, 'A utility on the Nasdaq', known(both(sect('Utilities'), nasdaq))),
  R(3, 'A Texas energy company', known(c => c.s === 'Energy' && state('Texas')(c)), whereIsToo), R(3, 'A California tech company', known(both(tech, state('California'))), whereIsToo),
  R(3, 'A retailer on the NYSE', known(both(stores, nyse))), R(3, 'A tech company with a three-letter ticker', known(c => tech(c) && len(c) === 3)), R(3, 'In the S&P 500 with a one-letter ticker', c => !!c.sp && len(c) === 1, c => c.sp ? plural(len(c), 'letter') : 'not in the S&P 500'),
];
function worthy(f) { return c => c.cap ? !!f(c) : undefined; }
function money(c) { return 'worth about $' + (c.cap >= 1e6 ? (c.cap / 1e6).toFixed(1) + ' trillion' : c.cap >= 1000 ? Math.round(c.cap / 1000) + ' billion' : c.cap + ' million'); }
function whereIsToo(c) { return `${c.s}${c.hq ? ', based in ' + c.hq : ''}`; }
const FITS = new Map(); // rule -> companies that fit, worked out once
function fits(r) { if (!FITS.has(r)) FITS.set(r, CO.filter(c => r.ok(c) === true)); return FITS.get(r); }
const answers = r => fits(r).filter(c => !G.used.has(symKey(c.t)));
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
$('skip').addEventListener('click', () => { if (G.mode === 'daily') return reveal(null); nextRule(); say('Skipped.'); $('guess').focus(); });

/* ---------- company name matching ---------- */
const DROP = /\b(inc|incorporated|corp|corporation|company|co|plc|ltd|limited|the|holdings|holding|group|class [abc])\b/g;
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(DROP, ' ').replace(/\s+/g, ' ').trim();
const forms = c => [...new Set([c.n, c.n.replace(/\(.*?\)/g, ''), ...c.a].map(norm).filter(Boolean))];
const FORMS = new Map(CO.map(c => [c, forms(c)])), EXACT = new Map(), LEAD = new Map();
for (const [c, f] of FORMS) for (const s of f) {
  const add = (m, k) => { const l = m.get(k); if (!l) m.set(k, [c]); else if (!l.includes(c)) l.push(c); };
  add(EXACT, s); const w = s.split(' '); for (let i = 1; i < w.length; i++) add(LEAD, w.slice(0, i).join(' '));
}
function dist(a, b) { // edit distance, counting a swapped pair as one slip
  const d = [...Array(a.length + 1)].map((_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const slack = s => s.length >= 9 ? 2 : s.length >= 5 ? 1 : 0;
function near(g, c, most = 2) { // slips between a guess and the company's name or its first word; 9 when too far
  let best = 9; const j = g.replace(/ /g, '');
  for (const s of FORMS.get(c)) for (const x of [s, s.split(' ')[0]]) {
    const room = Math.min(slack(x), most, best - 1), y = x.replace(/ /g, ''); if (x.length < 5 || room < 0) continue;
    if (Math.abs(x.length - g.length) <= room) { const d = dist(g, x); if (d <= room) best = d; }
    if (Math.abs(y.length - j.length) <= room) { const d = dist(j, y); if (d <= room && d < best) best = d; }
  }
  return best;
}
const sameCo = (a, b) => a === b || base(a) === base(b);
// Is this guess an acceptable name for this company? (sheet mode, where the answer is known)
function nameFits(guess, c) {
  const g = norm(guess); if (!g) return false;
  if (FORMS.get(c).includes(g)) return true;
  if (EXACT.get(g)?.some(o => o.cur && !sameCo(o, c))) return false;
  const lead = LEAD.get(g);
  if (g.length >= 4 && lead?.includes(c) && !lead.some(o => (o.cur || !c.cur) && !sameCo(o, c))) return true;
  const mine = near(g, c); if (mine === 9) return false;
  return !CO.some(o => (o.cur || !c.cur) && !sameCo(o, c) && near(g, o, mine) <= mine);
}
// Turns free text into a company. ok(c) marks answers that would count, which breaks ties.
function resolve(raw, ok) {
  const t = BY.get(symKey(raw)), g = norm(raw), named = EXACT.get(g) || [];
  if (t && /^[a-z]{1,5}([.\- ][a-z])?$/i.test(raw.trim()) && (t.cur || !named.some(c => c.cur))) return { c: t };
  const choose = l => [...l].sort((a, b) => !!G.used.has(symKey(a.t)) - !!G.used.has(symKey(b.t)) || ok(b) - ok(a) || b.cur - a.cur || a.dup - b.dup || b.cap - a.cap)[0];
  if (named.length) return { c: choose(named) };
  if (g.length < 3) return {};
  const pick = l => { // one company, or one clear favourite among several
    const cos = [...new Set(l.map(base))]; if (cos.length === 1) return { c: choose(l) };
    const top = l.filter(c => c.cur), tops = new Set(top.map(base)); if (tops.size === 1 && cos.length <= 8) return { c: choose(top) };
    return { many: true };
  };
  if (LEAD.has(g)) return pick(LEAD.get(g));
  const starts = g.length >= 4 ? CO.filter(c => FORMS.get(c).some(f => f.startsWith(g))) : [];
  if (starts.length) return pick(starts);
  let best = 9, l = []; for (const c of CO) { const d = near(g, c, Math.min(best, 2)); if (d < best) { best = d; l = [c]; } else if (d === best && d < 9) l.push(c); }
  return l.length ? pick(l) : {};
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
  const ok = G.o.dir === 'tick' ? !!other && sameCo(other, c) : nameFits(v, c);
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
  // Automatic clues can be broad, so their wrong choices come from other industries; hand-written ones can be close rivals.
  const size = o => o.cap >= c.cap / 8 && o.cap <= c.cap * 8;
  const tiers = c.cur ? [ok.filter(o => o.cur && o.i === c.i && lv(o)), ok.filter(o => o.cur && o.s === c.s && lv(o)), ok.filter(o => o.cur && o.s === c.s)]
    : [ok.filter(o => o.s === c.s && o.g !== c.g && size(o)), ok.filter(o => o.s === c.s && o.g !== c.g), ok.filter(o => o.s !== c.s && size(o))];
  tiers.push(ok);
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
  const f = [['Ticker', c.t], ['Trades on', c.x], ['Sector', c.s], ['Industry', c.i], ['Headquarters', c.hq], ['Roots go back to', c.y], ['Public since', c.ipo], ['Size', c.cap ? money(c).replace('worth about', 'About') : '']].filter(x => x[1]);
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
  const n = {}; for (const c of cs) n[c.s || 'Other'] = (n[c.s || 'Other'] || 0) + 1;
  const e = Object.entries(n).sort((a, b) => b[1] - a[1]); if (!e.length) return '';
  return `<div><h2>Your sectors</h2>${e.map(([s, k]) => `<div class="sec"><span>${esc(s)}</span><i style="width:${k / e[0][1] * 100}%"></i><b>${k}</b></div>`).join('')}</div>`;
}
function finish() {
  if (!G || G.over) return;
  $('share').hidden = true; $('again').textContent = 'Play again'; $('again').className = 'go';
  if (G.mode === 'daily') return dailyResults();
  if (G.mode === 'sheet') G.rows.forEach((_, i) => { if (!G.state[i]) check(i); });
  if (G.over) return; // the last check can complete the sheet by itself
  G.over = true; clearInterval(tick);
  const s = G.score, m = G.mode, key = bestKey(m, G.o), old = best[key];
  let head, sub = '', html = '', full = true; G.missed ||= [];
  if (m === 'blitz') {
    head = `You named ${plural(s, 'stock')}`;
    const inPool = c => G.o.pool === 'sp' ? c.sp : G.o.pool === 'nq' ? c.x === 'Nasdaq' : true;
    const left = shuffle(QUIZ.filter(c => has(c, '1') && inPool(c) && !G.used.has(symKey(c.t)) && !(c.t === 'GOOGL' && G.used.has('GOOG'))));
    G.missed = left.slice(0, 24);
    html = bars(G.got) + listing('Big names you left on the table', G.missed) + listing('Everything you named', G.got);
  } else if (m === 'twist') {
    const done = G.log.filter(l => l.clear).length;
    head = `${plural(s, 'point')}, ${plural(done, 'twist')} cleared`;
    html = `<div><h2>Answers that would have worked</h2><ul class="others">${G.log.map(l => { const a = answers(l.r), fame = shuffle(a.filter(c => has(c, '1'))), ex = [...fame, ...shuffle(a.filter(c => !has(c, '1') && c.cur))].slice(0, 5); return `<li><b>${esc(l.r.text)}</b> (you got ${l.n}): ${ex.map(c => `${esc(c.n)} (${esc(c.t)})`).join(', ')}</li>`; }).join('')}</ul></div>` + listing('Everything you named', G.got);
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

/* ---------- daily: seven shared prompts, rare answers pay more ---------- */
const PUBLIC = 'https://colinzadanosky.github.io/Fantasy/stock-trivia/';
const SITE = location.protocol === 'https:' && !/claude/.test(location.hostname) ? location.origin + location.pathname : PUBLIC;
const DAY0 = Date.UTC(2026, 11, 25); // daily number 1
const today = () => { const d = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAY0) / 864e5) + 1; };
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function prompts(seed) {
  const rand = rng(seed * 7919), out = [];
  for (const lv of [1, 1, 1, 2, 2, 3, 3]) { const c = RULES.filter(r => r.lv === lv && !out.includes(r) && fits(r).length >= 10); out.push(c[rand() * c.length | 0]); }
  return out;
}
// $5 for the best-known company that fits, rising quickly at first, to $100 for the least known. Household names stop at $60.
const VIEWS = new Map();
function worth(r, c) {
  if (!VIEWS.has(r)) VIEWS.set(r, fits(r).map(o => o.v).sort((a, b) => b - a));
  const v = VIEWS.get(r), above = v.filter(x => x > c.v).length, p = Math.round(5 + 95 * Math.log(1 + above) / Math.log(v.length));
  return Math.min(p, has(c, '1') ? 60 : 100);
}
const tier = p => p >= 90 ? 'Hidden gem' : p >= 60 ? 'Deep cut' : p >= 30 ? 'Solid pick' : p ? 'Everyone says that one' : 'No answer';
const cell = p => p >= 75 ? '🟩' : p >= 40 ? '🟨' : p ? '🟥' : '⬛';
function chart(svg, res) {
  const W = svg.clientWidth, H = svg.clientHeight; if (!W) return;
  const sum = [0]; for (const x of res) sum.push(sum.at(-1) + x.p);
  const top = Math.max(300, Math.min(700, Math.ceil(sum.at(-1) / 100) * 100 + 100)), X = i => 14 + i * (W - 74) / 7, Y = v => H - 16 - v / top * (H - 44);
  const pts = sum.map((v, i) => X(i) + ',' + Y(v)), n = sum.length - 1;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = [...Array(8)].map((_, i) => `<line x1="${X(i)}" x2="${X(i)}" y1="14" y2="${H - 16}" stroke="#0f5f51"/>`).join('') +
    `<polygon points="${X(0)},${H - 16} ${pts.join(' ')} ${X(n)},${H - 16}" fill="#0f5f51"/><polyline points="${pts.join(' ')}" fill="none" stroke="#e6f5c8" stroke-width="4" stroke-linejoin="round"/><circle cx="${X(n)}" cy="${Y(sum[n])}" r="7" fill="#ff6f59"/><text class="end" x="${X(n) + 12}" y="${Y(sum[n]) - 8}">$${sum[n]}</text>`;
}
const total = res => res.reduce((a, x) => a + x.p, 0);
const record = d => { const r = store.get('day' + d, null); return Array.isArray(r) ? r : []; };
function practice(seed = 1e4 + (Math.random() * 9e5 | 0), beatIt) { start('daily', { seed, beatIt }); }
function startDaily() {
  G.day = G.o.day; G.set = prompts(G.day || G.o.seed);
  G.res = G.day ? record(G.day) : [];
  for (const x of G.res) if (x.t) G.used.add(symKey(x.t));
  $('title').textContent = G.day ? 'Daily number ' + G.day : 'Practice run';
  G.score = total(G.res); prompt7();
}
function prompt7() {
  const i = G.res.length; G.rule = G.set[i]; G.shown = false; G.ruleEnd = Date.now() + 25000;
  G.res.push({ t: '', p: 0 }); keep(); // counts as played from here, so a reload can't replay it
  $('typing').hidden = false; $('reveal').hidden = true; say(''); $('guess').value = '';
  $('rule').textContent = G.rule.text; $('twistInfo').textContent = `Prompt ${i + 1} of 7`;
  setScore(); chart($('price'), G.res.slice(0, -1)); $('guess').focus();
}
function keep() { if (G.day) store.set('day' + G.day, G.res); }
function tryDaily(raw) {
  if (G.shown) return;
  const { c, many } = resolve(raw, c => G.rule.ok(c) === true);
  if (many) return say(`Several companies fit "${raw}". Type a bit more of the name, or the ticker.`, 'bad');
  if (!c) return say(`Can't find "${raw}" among US-traded stocks. Try again.`, 'bad');
  if (G.used.has(symKey(c.t))) return say(`You already used ${c.n} in this game.`, 'bad');
  const r = G.rule.ok(c);
  if (r === undefined) return say(`${c.n} (${c.t}) is real, but this game has no such details for it. Try another.`, 'bad');
  if (!r) return say(`${c.n} (${c.t}): ${G.rule.why(c)}. Doesn't fit, try another.`, 'bad');
  reveal(c);
}
const linkTo = c => `${esc(c.n)} (${esc(c.t)})`;
const ENDS = new Map(); // a rare answer worth remembering (one with a hand-written note) and the most obvious one
function ends(r) {
  if (!ENDS.has(r)) { const a = fits(r).filter(c => c.cur && !c.dup).sort((x, y) => x.v - y.v); ENDS.set(r, [a[0], a.at(-1)]); }
  return ENDS.get(r);
}
function reveal(c) {
  G.shown = true; const p = c ? worth(G.rule, c) : 0;
  if (c) G.used.add(symKey(c.t));
  G.res[G.res.length - 1] = { t: c ? c.t : '', p }; keep(); G.score = total(G.res);
  $('typing').hidden = true; setScore(); chart($('price'), G.res);
  const [rare, plain] = ends(G.rule), last = G.res.length === 7;
  $('reveal').innerHTML = `<div class="gain${p ? '' : ' zero'}">+$${p}</div><h2>${c ? linkTo(c) + '. ' : ''}${tier(p)}.</h2>${c?.d ? `<p>${esc(c.d)}.</p>` : ''}
    ${c === rare ? '<p>That was our pick for a rare one, too.</p>' : `<p><b>A rare one to remember:</b> ${linkTo(rare)}. ${esc(rare.d)}.</p>`}<p><b>Most obvious:</b> ${linkTo(plain)}.</p><button type="button" class="go" id="onward">${last ? 'See your result' : 'Next prompt'}</button>`;
  $('reveal').hidden = false; $('onward').addEventListener('click', () => last ? finish() : prompt7()); $('onward').focus({ preventScroll: true });
}
function shareText() {
  const s = total(G.res), line = G.res.map(x => cell(x.p)).join('');
  return G.day ? `Ticker trivia ${G.day}: $${s} of $700\n${line}\n${SITE}` : `I hit $${s} of $700 on Ticker trivia. Beat me on the same seven prompts:\n${line}\n${SITE}#c-${G.o.seed}-${s}`;
}
function dailyResults() {
  while (G.res.length < 7) G.res.push({ t: '', p: 0 });
  keep(); G.over = true; clearInterval(tick);
  const s = G.score = total(G.res), st = store.get('streak', { last: 0, run: 0, best: 0, played: 0, high: 0 });
  if (G.day && st.last < G.day) { st.run = st.last === G.day - 1 ? st.run + 1 : 1; st.last = G.day; st.best = Math.max(st.best, st.run); st.played++; st.high = Math.max(st.high, s); store.set('streak', st); }
  $('resHead').textContent = `Your price closed at $${s}`;
  const b = G.o.beatIt;
  $('resSub').textContent = G.day ? `${G.res.map(x => cell(x.p)).join('')} ${st.run}-day streak. Highest close $${st.high}.` : b === undefined ? 'Send the link to give a friend these same seven prompts.' : s > b ? `You beat your friend's $${b}.` : s === b ? `A tie with your friend at $${b}.` : `Your friend is still ahead with $${b}.`;
  $('share').hidden = false; $('share').textContent = G.day ? 'Share result' : 'Challenge a friend'; $('again').textContent = 'Practice run'; $('again').className = ''; $('drill').hidden = true;
  $('body').innerHTML = `<div><label class="lab" for="shareBox">Your result to share</label><textarea id="shareBox" rows="6" readonly>${esc(shareText())}</textarea></div><div><h2>Your seven answers</h2><ul class="lines">${G.res.map((x, i) => {
    const r = G.set[i], c = x.t && BY.get(symKey(x.t)), [rare] = ends(r);
    return `<li><span class="num">$${x.p}</span><div><b>${esc(r.text)}</b><p>${c ? `You said ${linkTo(c)}. ` : 'No answer. '}${c === rare ? 'That was our rare pick, too.' : `A rare one: ${linkTo(rare)}. ${esc(rare.d)}.`}</p></div></li>`; }).join('')}</ul></div>`;
  view('res'); $('share').focus({ preventScroll: true });
}
$('share').addEventListener('click', async () => {
  const text = shareText(), b = $('share');
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { $('shareBox').select(); b.textContent = 'Press copy below'; }
});
let dare = null;
function showDaily() {
  const d = today(), r = record(d), done = r.length === 7 && store.get('streak', {}).last >= d;
  $('dayFlaps').innerHTML = ('DAY' + d).split('').map(l => `<span class="flap">${l}</span>`).join('');
  $('playDaily').textContent = done ? "See today's result" : r.length ? "Finish today's game" : "Play today's seven";
  chart($('homeChart'), r);
  const st = store.get('streak', { last: 0, run: 0 }), run = st.last >= d - 1 ? st.run : 0;
  const m = new Date(); const left = Math.ceil((new Date(m.getFullYear(), m.getMonth(), m.getDate() + 1) - m) / 6e4);
  $('streak').textContent = (run ? `${run}-day streak. ` : '') + (done ? `Next seven in ${left / 60 | 0}h ${left % 60}m.` : 'Free, no sign-up.');
  $('fresh').textContent = `Stocks updated ${new Date(AS_OF + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.` + (NEW.length ? ` New tickers: ${NEW.slice(0, 5).map(t => `${CO.find(c => c.t === t).n} (${t})`).join(', ')}.` : '');
}
$('playDaily').addEventListener('click', () => {
  const d = today(); if (record(d).length < 7) return start('daily', { day: d });
  G = { mode: 'daily', o: { day: d }, day: d, set: prompts(d), res: record(d), used: new Set() }; dailyResults();
});
$('practice').addEventListener('click', () => dare ? practice(dare[0], dare[1]) : practice());
function readDare() {
  const m = /^#c-(\d{1,7})-(\d{1,3})$/.exec(location.hash); dare = m && [+m[1], +m[2]];
  $('dare').hidden = !dare; $('practice').textContent = dare ? 'Take the challenge' : 'Practice run';
  if (dare) $('dare').textContent = `A friend closed at $${dare[1]}. Can you beat it on the same seven prompts?`;
}

/* ---------- tabs: each game has its own address ---------- */
const TABS = { daily: 'daily', 'name-all': 'blitz', sheet: 'sheet', twist: 'twist', learn: 'learn' };
let tab = 'daily';
function openTab(t) { // leaves any round in progress; the daily game picks up where it stopped
  clearInterval(tick); G = null; tab = t;
  $('tabDaily').hidden = t !== 'daily';
  for (const f of document.querySelectorAll('#modes form')) f.hidden = f.dataset.mode !== TABS[t];
  for (const a of document.querySelectorAll('.tabs a')) a.hash === '#' + t ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  view('home'); showBest(); showDaily();
}
const route = () => { readDare(); openTab(Object.hasOwn(TABS, location.hash.slice(1)) ? location.hash.slice(1) : 'daily'); };
document.querySelector('nav').addEventListener('click', e => { const a = e.target.closest('a'); if (a && a.hash === location.hash) { e.preventDefault(); route(); } });
addEventListener('hashchange', route);
const redraw = new ResizeObserver(() => { if (!$('home').hidden) showDaily(); else if (G?.mode === 'daily' && !G.over) chart($('price'), G.shown ? G.res : G.res.slice(0, -1)); });
redraw.observe(document.body);
route();
// A tab left open moves on to the next day's game, and picks up new stock data when you come back to it.
const opened = Date.now(); let shownDay = today();
function roll() {
  if ($('home').hidden || document.hidden) return;
  if (Date.now() - opened > 432e5 && location.protocol === 'https:') return location.reload();
  if (tab === 'daily') { if (shownDay !== today()) { shownDay = today(); showBest(); } showDaily(); }
}
setInterval(roll, 3e4); addEventListener('visibilitychange', roll);
self.TT = { start, nameFits, resolve, QUIZ, wrongPicks, prompts, worth, fits, BY, RULES, CO, get G() { return G; } }; // used by build/test.js
}
