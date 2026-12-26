"""Builds ../data.js from the S&P 500 table, the Nasdaq symbol directory and the hand-written descriptions, and listed.csv for every other company."""
import csv, datetime, json, math, re
from pathlib import Path
H = Path(__file__).parent
wiki = list(csv.DictReader(open(H/'sp500_wikipedia.csv')))
listed = {r['ticker']: r for r in csv.DictReader(open(H/'listed.csv'))}
nq, stamp = {}, ''
for l in open(H/'nasdaqlisted.txt'):
    p = l.strip().split('|')
    if l.startswith('File Creation'): stamp = l
    if len(p) == 8 and p[0] != 'Symbol' and p[3] == 'N' and p[6] == 'N': nq[p[0]] = p[1]

# Tidier display names than the source table gives.
NAMES = dict(LLY='Eli Lilly', RTX='RTX', IBM='IBM', PH='Parker-Hannifin', SLB='SLB', BAC='Bank of America', XYZ='Block', T='AT&T',
  JNJ='Johnson & Johnson', KKR='KKR', TPL='Texas Pacific Land', VST='Vistra', CAT='Caterpillar', WM='WM (Waste Management)', BX='Blackstone',
  GOOG='Alphabet (Class C)', GOOGL='Alphabet (Class A)', FOX='Fox Corporation (Class B)', FOXA='Fox Corporation (Class A)',
  NWS='News Corp (Class B)', NWSA='News Corp (Class A)', TKO='TKO Group', KDP='Keurig Dr Pepper', JBHT='J.B. Hunt', FISV='Fiserv', PM='Philip Morris International',
  DD='DuPont', DE='Deere & Company', MKC='McCormick & Company', EXE='Expand Energy', META='Meta Platforms', DIS='Walt Disney', FIS='FIS (Fidelity National Information Services)', **{'BF.B':'Brown-Forman'})
def tidy(n):
    n = re.sub(r'\s*\((The|Eli)\)$', '', n)
    n = re.sub(r',? (Inc\.|plc|Corp\.|Ltd\.|Incorporated|Corporation|Company|Companies)$', '', n) if n not in ('Ford Motor Company',) else n
    return n.strip()
KEEP = {'NDAQ':'Nasdaq, Inc.','F':'Ford Motor Company','WMB':'Williams Companies','TJX':'TJX Companies','EL':'Estée Lauder Companies','TRV':'Travelers Companies','COO':'Cooper Companies',
  'PKG':'Packaging Corporation of America','GPC':'Genuine Parts Company','PEG':'Public Service Enterprise Group','SO':'Southern Company','EQT':'EQT Corporation','ROP':'Roper Technologies','DOV':'Dover Corporation','MCO':"Moody's",'KKR':'KKR','STZ':'Constellation Brands'}
NAMES.update(KEEP)
# Extra spellings accepted in "name the company" answers.
ALIAS = dict(T='att', DE='john deere|deere', GOOGL='google|alphabet|alphabet class a', GOOG='google|alphabet|alphabet class c', META='facebook|meta', XYZ='square|block', IBM='international business machines', GE='ge|general electric', GEV='ge vernova|vernova', AXP='amex', JPM='jp morgan|jpmorgan|chase', BRK_B='berkshire', BNY='bank of new york mellon|bank of new york|bny', PG='p&g|procter and gamble', JNJ='j&j|jnj', KO='coke|coca cola', PEP='pepsi', MCD='mcdonalds', HD='home depot', LOW='lowes', SBUX='starbucks', DIS='disney', MSFT='microsoft', WMT='walmart|wal mart', UPS='ups', FDX='fedex|federal express', RTX='raytheon', HON='honeywell', HONA='honeywell aerospace', GM='gm|general motors', F='ford', BA='boeing', MMM='3m', SLB='schlumberger', SKYD='paramount|paramount skydance|skydance', WM='waste management|wm', BMY='bms|bristol myers|bristol myers squibb', LLY='lilly|eli lilly', MRK='merck', CRM='salesforce', PANW='palo alto', TXN='ti|texas instruments', AMD='amd', HPQ='hp|hewlett packard', HPE='hpe|hewlett packard enterprise', BAC='bofa', WFC='wells', GS='goldman', SCHW='schwab|charles schwab', V='visa', MA='mastercard', COF='capital one', FIS='fis|fidelity national information services|fidelity national', PCG='pge|pacific gas and electric|pg&e', AIG='aig', AEP='aep', ED='con ed|coned|con edison', PEG='pseg', NEE='nextera', P='pure storage|everpure', MSTR='microstrategy|strategy', KDP='dr pepper|keurig', MNST='monster', NCLH='norwegian|norwegian cruise', RCL='royal caribbean', CCL='carnival', EXPE='expedia', BKNG='booking|booking.com|priceline', HLT='hilton', MAR='marriott', CMG='chipotle', YUM='yum', DRI='darden', UAL='united|united airlines', DAL='delta|delta airlines', LUV='southwest', AAL='american airlines', XOM='exxon|exxon mobil|mobil', SNAP='snapchat|snap', RBLX='roblox', TSM='taiwan semiconductor|tsmc', BUD='budweiser|ab inbev|anheuser busch', NVO='novo', GSK='glaxo|glaxosmithkline', AEO='american eagle', QSR='burger king|rbi', GT='goodyear tire', NYT='ny times|the new york times', DKS='dicks', MANU='man united|man u', PZZA='papa johns', CVX='chevron', COP='conoco', HOG='harley', UAA='under armor', BBWI='bath and body works', TPR='coach', DECK='ugg|hoka|deckers|deckers outdoor', GEN='norton|gen digital|gen', AMC='amc theatres|amc theaters', CAKE='the cheesecake factory', MTCH='tinder', INTU='intuit|turbotax', SQ='square', PINS='pinterest', CPNG='coupang', PDD='temu|pinduoduo', SE='shopee|sea', RY='rbc', TD='td bank|td', SHOP='shopify', ELF='elf|elf beauty', WHR='whirlpool', UNH='united health|unitedhealth', CVS='cvs', COR='amerisourcebergen', CPAY='fleetcor', RVTY='perkinelmer', MRSH='marsh|marsh & mclennan', VMRK='avalonbay|equity residential|vivmark', TMUS='tmobile|t mobile', CMCSA='comcast', CHTR='charter|spectrum', FCX='freeport', MDLZ='mondelez', KHC='kraft|heinz', NWSA='news corp|news corp class a', NWS='news corp|news corp class b', FOXA='fox|fox corp', FOX='fox|fox corp', Z='zillow group', CART='maplebear', WDFC='wd40|wd 40', TTWO='take two|take 2', ISRG='intuitive', SMCI='super micro|super micro computer|supermicro', STX='seagate', WDC='western digital', WDAY='workday', LMT='lockheed', NOC='northrop', GD='general dynamics', ICE='ice|intercontinental exchange', CME='cme', L='loews', BF_B='brown forman', DHI='dr horton', JBHT='jb hunt', GWW='grainger', URI='united rentals', ADP='adp', EMR='emerson', ITW='itw|illinois tool works', SWK='stanley|stanley black and decker', CHRW='ch robinson', ODFL='old dominion|old dominion freight line', TROW='t rowe price|t rowe', AJG='arthur j gallagher|gallagher', WTW='willis towers watson|wtw|willis', HIG='the hartford|hartford', ALL='allstate', KEY='keybank|keycorp', FITB='fifth third|fifth third bank', HBAN='huntington|huntington bank', MTB='m and t bank|mt bank', RF='regions|regions bank', CFG='citizens|citizens bank', USB='us bank|us bancorp', PNC='pnc|pnc bank', TFC='truist', KIM='kimco', SPG='simon|simon property', O='realty income', PSA='public storage', SHW='sherwin williams', ACN='accenture', CTSH='cognizant', LCID='lucid|lucid motors', CZR='caesars', SOUN='soundhound', TEM='tempus', DRS='leonardo', CPB='campbell|campbells soup|campbell soup', RL='polo|ralph lauren', TSCO='tractor supply', ULTA='ulta', WSM='williams sonoma', ORLY='oreilly|o reilly', TT='trane', OTIS='otis elevator|otis', SIRI='sirius|sirius xm', LYV='live nation', TKO='tko', HSY='hersheys|hershey', BSX='boston scientific', MDT='medtronic', NOW='service now|servicenow', KR='kroger', CL='colgate', CLX='clorox', FFIV='f5|f5 networks')
ALIAS = {k.replace('_B','.B'): v.split('|') for k, v in ALIAS.items()}

desc = {}
for l in open(H/'sp500.txt'):
    t, f, d = l.rstrip('\n').split('|'); assert t not in desc, t; desc[t] = (f, d)
# New S&P 500 members have no hand-written line yet: use one from the other lists, or the automatic clue.
other = {}
for f in ('nasdaq_extra.txt', 'popular.txt'):
    for l in open(H/f): p = l.rstrip('\n').split('|'); other[p[0]] = (p[1], p[-1])
def words(s): return set(re.findall(r'[a-z0-9]{3,}', s.lower())) - {'the', 'inc', 'corp', 'company', 'holdings', 'group'}
former = [r for r in csv.DictReader(open(H/'sp500_former.csv')) if r['ticker'] in listed and r['ticker'] in desc and words(r['name']) & words(listed[r['ticker']]['name'])] if (H/'sp500_former.csv').exists() else []
def describe(t, industry):
    if t in desc or t in other: return desc.get(t) or other[t]
    print('NEEDS A DESCRIPTION:', t); return '', listed.get(t, {}).get('blurb') or 'Works in ' + industry.lower()
SOFT = {'Application Software', 'Systems Software'}
FOREIGN = {'Ireland','UK','United Kingdom','Switzerland','Bermuda','Netherlands','Singapore','Canada'}
co = []
members = {r['ticker'] for r in wiki}
for r in wiki + former:
    t = r['ticker']; f, d = describe(t, r['industry'])
    ex = 'Nasdaq' if t in nq else {'www.cboe.com':'Cboe','markets.cboe.com':'Cboe'}.get(r['listing_host'], 'NYSE')
    if r['industry'] in SOFT and 'S' not in f: f += 'S'
    y = re.search(r'\b(1[6-9]\d\d|20\d\d)\b', r['founded'])
    ys = [int(x) for x in re.findall(r'\b(1[6-9]\d\d|20\d\d)\b', r['founded'])]
    co.append(dict(t=t, n=NAMES.get(t) or tidy(r['name']), s=r['sector'], i=r['industry'], x=ex, sp=int(t in members), f=f, hq=r['hq'], y=min(ys) if ys else 0, d=d, a=ALIAS.get(t, [])))
sp = {c['t'] for c in co}
for l in open(H/'nasdaq_extra.txt'):
    t, f, s, i, n, d = l.rstrip('\n').split('|')
    if t not in nq: print('NOT ON NASDAQ, dropped:', t, n); continue
    if t in sp: continue
    co.append(dict(t=t, n=n, s=s, i=i, x='Nasdaq', sp=0, f=f, hq='', y=0, d=d, a=ALIAS.get(t, [])))
views = {r['ticker']: int(r['views']) for r in csv.DictReader(open(H/'views.csv'))}
for c in co: c['v'] = views.get(c['t'])
have = {c['t'] for c in co}
# Descriptions must not give the name away.
GENERIC = set('the general american united first group energy international technologies systems global financial bank data digital water power health capital airlines air old public real texas southern western electric applied new best home packaging'.split())
for c in co:
    for w in re.findall(r"[a-z0-9]{4,}", c['n'].lower()):
        if w not in GENERIC and re.search(r'\b'+w+r"\b", c['d'].lower()): print('LEAK?', c['t'], c['n'], '|', c['d'])
cur = {c['t'] for c in co}
for l in open(H/'popular.txt'):
    t, f, n, d = l.rstrip('\n').split('|')
    if t not in listed: print('NOT LISTED, dropped:', t, n); continue
    if t in cur: print('ALREADY IN, skipped:', t); continue
    r = listed[t]; cur.add(t)
    co.append(dict(t=t, n=n, s=r['sector'], i=r['industry'], x=r['exchange'], sp=0, f=f, hq=r['hq'], y=0, d=d, a=ALIAS.get(t, []) + [r['name']], v=None))
for c in co:
    r = listed.get(c['t'], {})
    c.update(cur=1, g=r.get('industry') or c['i'], cap=int(r.get('cap_musd') or 0), ipo=int(r.get('ipo') or 0), co=r.get('country') or '', k='', cik=r.get('cik') or '', hq=c['hq'] or r.get('hq', ''))
    c['f'] += ''.join(x for x in r.get('flags', '') if x == 'Y' and x not in c['f'])
SIZE = {'Mega': 300000, 'Large': 20000, 'Mid': 4000, 'Small': 700, 'Micro': 120, 'Nano': 20}
for t, r in listed.items():
    if t in cur: continue
    f = r['flags'] + ('S' if r['industry'] == 'Software' else '') + ('D' if r['industry'] == 'Aerospace & Defense' else '')
    d = r['blurb']
    if not d and r['industry'] and not r['kind']: d = 'Works in ' + r['industry'].lower().replace('it services', 'IT services').replace('banks', 'banking').replace('reits', 'REITs')
    if d and r['hq'] and r['hq'].split(',')[0].lower() not in d.lower(): d += ', based in ' + r['hq']
    co.append(dict(t=t, n=r['name'], s=r['sector'], i=r['industry'], g=r['industry'], x=r['exchange'], sp=0, f=f, hq=r['hq'], y=0, d=d, a=ALIAS.get(t, []), v=None, cur=0,
      cap=int(r['cap_musd'] or 0) or SIZE.get(r['size'], 0), ipo=int(r['ipo'] or 0), co=r['country'], k=r['kind'] or ('' if r['sector'] else 'other'), cik=r['cik']))
# How well known: page views where we have them, otherwise estimated from company size.
known = sorted((math.log(c['cap']), math.log(1 + c['v'])) for c in co if c['v'] is not None and c['cap'] > 0)
mx = sum(a for a, _ in known) / len(known); my = sum(b for _, b in known) / len(known)
k = sum((a - mx) * (b - my) for a, b in known) / sum((a - mx) ** 2 for a, _ in known)
for c in co:
    if c['v'] is None:
        est = math.exp(my + k * (math.log(max(c['cap'], 1)) - mx)) / 2
        c['v'] = round(max(est, 150 if '1' in c['f'] else 25 if c['cur'] else 0), 2)
# One entry per company in quizzes: the curated ticker, else the US-listed, shortest one.
first = {}
for c in sorted(co, key=lambda c: (-c['cur'], c['x'] == 'OTC', '.' in c['t'], not c['t'].endswith('Y'), len(c['t']), c['t'])):
    key = c['cik'] or re.sub(r'[^a-z0-9]', '', c['n'].lower()); nm = re.sub(r'[^a-z0-9]', '', re.sub(r' \(Class .\)', '', c['n']).lower())
    c['dup'] = 1 if key in first or 'n:' + nm in first else 0
    first[key] = first['n:' + nm] = c['t']
keys = {}
for c in co:
    q = re.sub('[^A-Z]', '', c['t']); assert q not in keys or '.' in c['t'] or '.' in keys[q], (q, c['t'])
    if q in keys: print('same letters:', c['t'], keys[q])
    keys[q] = c['t']
m = re.search(r'(\d\d)(\d\d)(\d{4})\d\d:', stamp)
asof = f'{m[3]}-{m[1]}-{m[2]}'
since = str(datetime.date.fromisoformat(asof) - datetime.timedelta(days=14))
shown = {c['t'] for c in co}
new = [r['ticker'] for r in csv.DictReader(open(H/'new.csv')) if r['date'] >= since and r['ticker'] in shown][::-1]
secs, inds, exs = sorted({c['s'] for c in co}), sorted({c['i'] for c in co} | {c['g'] for c in co}), sorted({c['x'] for c in co})
COLS = 't n s i g x sp f hq y d a v cap ipo co k cur dup'.split()
def row(c):
    c = {**c, 's': secs.index(c['s']), 'i': inds.index(c['i']), 'g': inds.index(c['g']), 'x': exs.index(c['x']), 'a': '|'.join(c['a'])}
    return json.dumps([c[k] for k in COLS], ensure_ascii=False, separators=(',', ':'))
out = ('// Generated by build/build.py. Do not edit by hand.\nconst AS_OF = %s, NEW = %s, SECS = %s, INDS = %s, EXS = %s, COLS = %s;\nconst CO = [\n%s\n].map(r => {\n  const c = Object.fromEntries(COLS.map((k, i) => [k, r[i]]));\n  c.s = SECS[c.s]; c.i = INDS[c.i]; c.g = INDS[c.g]; c.x = EXS[c.x]; c.a = c.a ? c.a.split("|") : [];\n  return c;\n});\n'
  % (*(json.dumps(x, ensure_ascii=False) for x in (asof, new, secs, inds, exs, COLS)), ',\n'.join(map(row, co))))
(H.parent/'data.js').write_text(out)
print(len(co), 'stocks;', sum(not c['dup'] and not c['k'] and c['x'] != 'OTC' for c in co), 'US-listed companies in quizzes;', len(out)//1024, 'KB; as of', asof)
