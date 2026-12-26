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
  const opt = (m, k, v) => p.click(`#modes form[data-mode=${m}] label:has(input[name=${k}][value="${v}"])`);
  const go = m => p.click(`#modes form[data-mode=${m}] .go`);
  await p.click('#board button'); await shot('home');
  // name matching
  const bad = await p.evaluate(() => {
    const f = (g, t) => TT.nameFits(g, TT.BY.get(t)), out = [];
    for (const [g, t] of [['nvidia','NVDA'],['Nvida','NVDA'],['google','GOOGL'],['jp morgan','JPM'],['mcdonalds','MCD'],['berkshire hathaway','BRKB'],['Stryker','SYK'],['proctor and gamble','PG'],['lulu lemon','LULU'],['at&t','T'],['ATT','T'],['Coca Cola','KO'],['estee lauder','EL'],['Ford','F'],['Micosoft','MSFT'],['lockheed','LMT'],['3m','MMM'],['Eli Lilly','LLY'],['johnson and johnson','JNJ'],['O\'Reilly','ORLY'],['deere','DE'],['john deere','DE'],['southern','SO']]) if (!f(g, t)) out.push('should fit: ' + g);
    for (const [g, t] of [['general','GE'],['american','AXP'],['amazon','AAPL'],['intuit','ISRG'],['hp','HPE'],['general dynamics','GD2'],['duke','D'],['a','AAPL'],['lam','LRCX2']]) if (TT.BY.get(t) && f(g, t)) out.push('should not fit: ' + g + ' ' + t);
    for (const c of TT.CO) if (!TT.nameFits(c.n, c)) out.push('own name fails ' + c.t);
    for (const r of TT.RULES) { const n = TT.CO.filter(c => r.ok(c) === true).length; if (n < 6) out.push('thin rule ' + r.text + ' ' + n); }
    return out;
  });
  console.log('matching problems:', bad);
  // blitz
  await go('blitz');
  console.log(await type('aapl'), '|', await type('AAPL'), '|', await type('brk.b'), '|', await type('zzzzq'), '|', await type('msft, nvda jpm cat'));
  assert.equal(await p.textContent('#score'), '6'); await shot('blitz');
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
    for (let i = 0; i < 45; i++) { const t = await p.evaluate(() => TT.CO.find(c => TT.G.rule.ok(c) === true && !TT.G.used.has(c.t.replace(/[^A-Z]/g, ''))).t); await type(t); }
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
  // phone + dark
  await p.setViewportSize({ width: 360, height: 740 }); await p.emulateMedia({ colorScheme: 'dark' });
  const wide = async n => { const w = await p.evaluate(() => document.documentElement.scrollWidth); if (w > 360) console.log('TOO WIDE', n, w); await shot('m-' + n); };
  await wide('home'); for (const m of ['blitz', 'sheet', 'twist', 'learn']) { await go(m); await wide(m); if (m === 'learn') { await p.click('#choices button'); await wide('learn2'); } await p.click('#quit'); await wide(m + '-res'); await p.click('#back'); }
  console.log('page errors:', errs); assert.equal(errs.length, 0); assert.equal(bad.length, 0);
  console.log('all passed'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
