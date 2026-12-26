// Plays every mode in a real browser: node build/test.js [screenshot folder]
const { chromium } = require('playwright'); const path = require('path'); const assert = require('assert');
(async () => {
  const b = await chromium.launch(), shots = process.argv[2], errs = [];
  const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.route('https://fonts.*/**', r => r.abort());
  await p.goto('file://' + path.resolve(__dirname, '../index.html'));
  const shot = async n => { if (shots) await p.screenshot({ path: `${shots}/${n}.png` }); };
  const type = async t => { await p.fill('#guess', t); await p.press('#guess', 'Enter'); return p.textContent('#msg'); };
  const TAB = { blitz: 'name-all', sheet: 'sheet', twist: 'twist', learn: 'learn' }, open = async m => { await p.click(`.tabs a[href='#${TAB[m]}']`); await p.waitForSelector(`form[data-mode=${m}]:visible`); };
  const opt = async (m, k, v) => { await open(m); await p.click(`#modes form[data-mode=${m}] label:has(input[name=${k}][value="${v}"])`); };
  const go = async m => { await open(m); assert.equal(await p.locator('#home form:visible').count(), 1); assert(!(await p.isVisible('#tabDaily'))); await p.click(`#modes form[data-mode=${m}] .go`); };
  await shot('home');
  assert.match(await p.textContent('#fresh'), /Stocks updated \w+ \d+/);
  // daily: same prompts for a seed, answers by name and ticker, reload, results, sharing
  console.log('daily set:', await p.evaluate(() => { const a = TT.prompts(1), b = TT.prompts(1); if (a.some((r, i) => r !== b[i]) || new Set(a).size !== 7) throw Error('prompts differ'); for (let d = 1; d < 400; d++) if (TT.prompts(d).some(r => !r)) throw Error('hole on day ' + d); return a.map(r => r.text); }));
  await p.click('#playDaily');
  const best7 = by => p.evaluate(by => { const r = TT.G.rule, a = TT.fits(r).filter(c => !TT.G.used.has(c.t.replace(/[^A-Z]/g, ''))).sort((x, y) => TT.worth(r, y) - TT.worth(r, x)); const c = a[by === 'n' ? 0 : a.length - 1]; return by === 'n' ? c.n : c.t; }, by);
  await p.fill('#guess', 'zzqqy'); await p.press('#guess', 'Enter'); assert.match(await p.textContent('#msg'), /Can't find/); await shot('daily');
  await p.fill('#guess', await best7('n')); await p.press('#guess', 'Enter'); await shot('daily-reveal'); assert(+(await p.textContent('#score')).slice(1) >= 50);
  await p.click('#onward'); await p.reload(); assert.equal(await p.textContent('#playDaily'), "Finish today's game"); await p.click('#playDaily'); assert.match(await p.textContent('#twistInfo'), /3 of 7/);
  await p.evaluate(() => { TT.G.ruleEnd = Date.now(); }); await p.waitForSelector('#onward'); assert.match(await p.textContent('#reveal'), /No answer/); await p.click('#onward');
  for (let i = 4; i <= 7; i++) { await p.fill('#guess', await best7(i % 2 ? 'n' : 't')); await p.press('#guess', 'Enter'); await p.click('#onward'); }
  console.log(await p.inputValue('#shareBox')); await shot('daily-res'); await p.click('#back'); await shot('home-done');
  assert.equal(await p.textContent('#playDaily'), "See today's result"); await p.click('#playDaily'); assert.match(await p.textContent('#resSub'), /1-day streak/); await p.click('#back');
  await p.goto('about:blank'); await p.goto('file://' + path.resolve(__dirname, '../index.html') + '#c-12345-321'); assert.match(await p.textContent('#dare'), /321/); await p.click('#practice'); await p.click('#quit'); assert.match(await p.textContent('#resSub'), /still ahead/); await p.click('#back');
  // name matching
  const bad = await p.evaluate(() => {
    const f = (g, t) => TT.nameFits(g, TT.BY.get(t)), out = [];
    for (const [g, t] of [['nvidia','NVDA'],['Nvida','NVDA'],['google','GOOGL'],['jp morgan','JPM'],['mcdonalds','MCD'],['berkshire hathaway','BRKB'],['Stryker','SYK'],['proctor and gamble','PG'],['lulu lemon','LULU'],['at&t','T'],['ATT','T'],['Coca Cola','KO'],['estee lauder','EL'],['Ford','F'],['Micosoft','MSFT'],['lockheed','LMT'],['3m','MMM'],['Eli Lilly','LLY'],['johnson and johnson','JNJ'],['O\'Reilly','ORLY'],['deere','DE'],['john deere','DE'],['southern','SO']]) if (!f(g, t)) out.push('should fit: ' + g);
    for (const [g, t] of [['general','GE'],['american','AXP'],['amazon','AAPL'],['intuit','ISRG'],['hp','HPE'],['general dynamics','GD2'],['duke','D'],['a','AAPL'],['lam','LRCX2']]) if (TT.BY.get(t) && f(g, t)) out.push('should not fit: ' + g + ' ' + t);
    for (const c of TT.CO) if (!TT.nameFits(c.n, c)) out.push('own name fails ' + c.t);
    if (TT.CO.length < 6000) out.push('too few stocks');
    for (const r of TT.RULES) { const n = TT.CO.filter(c => r.ok(c) === true).length; if (n < 6) out.push('thin rule ' + r.text + ' ' + n); }
    return out;
  });
  console.log('matching problems:', bad.slice(0, 40));
  // free text in every typing mode
  await go('blitz');
  const res = await p.evaluate(() => { const out = [], t0 = performance.now(); let n = 0;
    for (const [q, want] of [['apple','AAPL'],['Ford','F'],['general electric','GE'],['Coca-Cola','KO'],['cavs','?'],['cava','CAVA'],['nintendo','NTDO'],['Nestle','NSRG'],['starbuks','SBUX'],['gap','GAP'],['visa','V'],['TARGET','TGT'],['taiwan semiconductor','TSM'],['Toyota','TM'],['american','many'],['first','many'],['acm research','ACMR'],['Lululemon','LULU'],['exxon','XOM'],['Chevron','CVX'],['Delta','DAL'],['F','F'],['brk.a','BRK.A'],['berkshire','BRK.B'],['google','GOOG'],['exxon','XOM'],['micro','many'],['alphabet','GOOG'],['commonwealth bank','CMWA'],['nvidea','NVDA'],['general motors','GM'],['bank of america','BAC'],['harley davidson','HOG'],['alcoa','AA'],['xqzzv','none'],['spotify','SPOT'],['Marriott','MAR'],['wells fargo','WFC'],['snapchat','SNAP'],['macys','M'],['dominos','DPZ'],['duolingo','DUOL'],['facebook','META'],['chase','JPM']]) {
      const r = TT.resolve(q, () => true), got = r.many ? 'many' : r.c ? r.c.t : 'none'; n++; if (!got.startsWith(want) && want !== '?') out.push(q + ' -> ' + got + ', wanted ' + want); }
    return { out, ms: Math.round((performance.now() - t0) / n) }; });
  console.log('free text:', res); await p.click('#quit'); await p.click('#back');
  // every quiz company gets four distinct choices and a usable clue
  console.log('quiz:', await p.evaluate(() => { TT.start('learn', { size: 10, level: 'all', dir: 'name', sector: '' }); let n = 0; for (const c of TT.QUIZ) { if (c.d.length < 12) throw Error('short clue ' + c.t); } for (const c of TT.QUIZ.filter((_, i) => i % 9 === 0)) { const w = TT.wrongPicks(c); if (new Set([c, ...w]).size !== 4) throw Error('choices ' + c.t); n++; } return TT.QUIZ.length + ' companies, ' + n + ' sampled'; })); await shot('learn-all'); await p.click('#quit'); await p.click('#back');
  console.log('rule sizes:', await p.evaluate(() => TT.RULES.map(r => r.text.slice(0, 34) + ' ' + TT.fits(r).length).join('; ')));
  // blitz
  await open('blitz'); await shot('tab-blitz'); await open('learn'); await shot('tab-learn'); await go('blitz');
  console.log(await type('aapl'), '|', await type('AAPL'), '|', await type('brk.b'), '|', await type('zzzzqx'), '|', await type('msft, nvda jpm cat'), '|', await type('Goldman Sachs'), '|', await type('american'));
  assert.equal(await p.textContent('#score'), '7'); await shot('blitz');
  await p.click('#quit'); await shot('blitz-res'); assert(await p.isVisible('#res')); await p.click('#back');
  // timer expiry
  await p.evaluate(() => { document.querySelector('#blitz-min-1').click(); }); await go('blitz'); await p.evaluate(() => { TT.G.end = Date.now() + 500; }); await p.waitForSelector('#res:visible'); await p.click('#back');
  // sheet
  await go('sheet');
  await p.fill('#cell-0', await p.evaluate(() => TT.G.rows[0].n)); await p.press('#cell-0', 'Enter');
  await p.keyboard.type('qqqqq'); await p.keyboard.press('Enter');
  await p.click('.row[data-i="2"] button'); await shot('sheet');
  assert.equal(await p.textContent('#score'), '1/20');
  for (let i = 1; i < 20; i++) if (i !== 2) { await p.fill('#cell-' + i, await p.evaluate(i => TT.G.rows[i].n, i)); await p.press('#cell-' + i, 'Enter'); }
  await p.waitForSelector('#res:visible'); console.log('sheet:', await p.textContent('#resHead')); await shot('sheet-res'); await p.click('#back');
  await opt('sheet', 'dir', 'tick'); await opt('sheet', 'min', 2); await go('sheet'); await p.fill('#cell-0', await p.evaluate(() => TT.G.rows[0].t)); await p.press('#cell-0', 'Enter'); assert.equal(await p.textContent('#score'), '1/20'); await p.click('#finish'); await p.click('#back');
  // twist
  for (const h of ['easy', 'mix', 'hard']) {
    await opt('twist', 'hard', h); await go('twist');
    for (let i = 0; i < 45; i++) { const t = await p.evaluate(() => TT.CO.find(c => TT.G.rule.ok(c) === true && !c.t.includes('.') && !TT.G.used.has(c.t)).t); await type(t); }
    const wrong = await p.evaluate(() => TT.CO.find(c => TT.G.rule.ok(c) === false && !TT.G.used.has(c.t)).t);
    console.log(h, await p.textContent('#score'), '|', await p.textContent('#rule'), '|', await type(wrong));
    assert.equal(await p.textContent('#score'), String(45 * 10 + 15 * 20));
    if (h === 'mix') await shot('twist');
    await p.click('#skip'); await p.click('#quit'); if (h === 'mix') await shot('twist-res'); await p.click('#back');
  }
  // learn
  await go('learn'); await shot('learn');
  for (let i = 0; i < 10; i++) {
    const ix = await p.evaluate(() => TT.G.opts.indexOf(TT.G.cur)); assert(await p.evaluate(() => new Set(TT.G.opts).size === 4));
    await p.keyboard.press(String((i < 2 ? (ix + 1) % 4 : ix) + 1)); if (!i) await shot('learn-answer'); await p.click('#next');
  }
  assert.equal(await p.textContent('#resHead'), '8 of 10 correct'); await p.click('#drill'); assert.match(await p.textContent('#title'), /1 of 2/); await p.click('#quit'); await p.click('#back');
  await opt('learn', 'dir', 'desc'); await opt('learn', 'level', 'study'); await go('learn'); await p.click('#choices button'); await shot('learn-desc'); await p.click('#quit'); await p.click('#back');
  // switching tabs mid-round leaves the round and keeps the address
  await go('blitz'); await type('AAPL'); await open('sheet'); assert(await p.isVisible('form[data-mode=sheet]')); assert.match(p.url(), /#sheet$/); await p.goBack(); await p.waitForSelector('form[data-mode=blitz]:visible'); await p.click(".tabs a[href='#daily']"); await p.waitForSelector('#tabDaily:visible');
  // phone + dark
  await p.setViewportSize({ width: 360, height: 740 }); await p.emulateMedia({ colorScheme: 'dark' });
  const wide = async n => { const w = await p.evaluate(() => document.documentElement.scrollWidth); if (w > 360) console.log('TOO WIDE', n, w); await shot('m-' + n); };
  await wide('home'); await p.click('#practice'); await wide('daily'); await p.click('#skip'); await wide('daily-reveal'); await p.click('#quit'); await wide('daily-res'); await p.click('#back'); for (const m of ['blitz', 'sheet', 'twist', 'learn']) { await open(m); await wide('tab-' + m); await go(m); await wide(m); if (m === 'learn') { await p.click('#choices button'); await wide('learn2'); } await p.click('#quit'); await wide(m + '-res'); await p.click('#back'); }
  console.log('page errors:', errs); assert.equal(errs.length, 0); assert.equal(bad.length, 0);
  console.log('all passed'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
