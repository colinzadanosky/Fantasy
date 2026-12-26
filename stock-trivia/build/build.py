"""Builds ../data.js from the S&P 500 table, the Nasdaq symbol directory and the hand-written descriptions."""
import csv, json, re
from pathlib import Path
H = Path(__file__).parent
wiki = list(csv.DictReader(open(H/'sp500_wikipedia.csv')))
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
ALIAS = dict(T='att', DE='john deere|deere', GOOGL='google|alphabet|alphabet class a', GOOG='google|alphabet|alphabet class c', META='facebook|meta', XYZ='square|block', IBM='international business machines',
  GE='ge|general electric', GEV='ge vernova|vernova', AXP='amex', JPM='jp morgan|jpmorgan|chase', BRK_B='berkshire', BNY='bank of new york mellon|bank of new york|bny', PG='p&g|procter and gamble',
  JNJ='j&j|jnj', KO='coke|coca cola', PEP='pepsi', MCD='mcdonalds', HD='home depot', LOW='lowes', SBUX='starbucks', DIS='disney', MSFT='microsoft', WMT='walmart|wal mart', UPS='ups', FDX='fedex|federal express',
  RTX='raytheon', HON='honeywell', HONA='honeywell aerospace', GM='gm|general motors', F='ford', BA='boeing', MMM='3m', SLB='schlumberger', SKYD='paramount|paramount skydance|skydance', WM='waste management|wm',
  BMY='bms|bristol myers|bristol myers squibb', LLY='lilly|eli lilly', MRK='merck', CRM='salesforce', PANW='palo alto', TXN='ti|texas instruments', AMD='amd', HPQ='hp|hewlett packard', HPE='hpe|hewlett packard enterprise',
  BAC='bofa', WFC='wells', GS='goldman', SCHW='schwab|charles schwab', V='visa', MA='mastercard', COF='capital one', FIS='fis|fidelity national information services|fidelity national', PCG='pge|pacific gas and electric|pg&e',
  AIG='aig', AEP='aep', ED='con ed|coned|con edison', PEG='pseg', NEE='nextera', P='pure storage|everpure', MSTR='microstrategy|strategy', KDP='dr pepper|keurig', MNST='monster', NCLH='norwegian|norwegian cruise', RCL='royal caribbean',
  CCL='carnival', EXPE='expedia', BKNG='booking|booking.com|priceline', HLT='hilton', MAR='marriott', CMG='chipotle', YUM='yum', DRI='darden', UAL='united|united airlines', DAL='delta|delta airlines', LUV='southwest', AAL='american airlines|american',
  UNH='united health|unitedhealth', CVS='cvs', COR='amerisourcebergen', CPAY='fleetcor', RVTY='perkinelmer', MRSH='marsh|marsh & mclennan', VMRK='avalonbay|equity residential|vivmark', TMUS='tmobile|t mobile', CMCSA='comcast', CHTR='charter|spectrum',
  FCX='freeport', MDLZ='mondelez', KHC='kraft|heinz', NWSA='news corp|news corp class a', NWS='news corp|news corp class b', FOXA='fox|fox corp', FOX='fox|fox corp', Z='zillow group', CART='maplebear', WDFC='wd40|wd 40', TTWO='take two|take 2', ISRG='intuitive', 
  SMCI='super micro|super micro computer|supermicro', STX='seagate', WDC='western digital', WDAY='workday', LMT='lockheed', NOC='northrop', GD='general dynamics', ICE='ice|intercontinental exchange', CME='cme', L='loews', BF_B='brown forman',
  DHI='dr horton', JBHT='jb hunt', GWW='grainger', URI='united rentals', ADP='adp', EMR='emerson', ITW='itw|illinois tool works', SWK='stanley|stanley black and decker', CHRW='ch robinson', ODFL='old dominion|old dominion freight line', TROW='t rowe price|t rowe', 
  AJG='arthur j gallagher|gallagher', WTW='willis towers watson|wtw|willis', HIG='the hartford|hartford', ALL='allstate', KEY='keybank|keycorp', FITB='fifth third|fifth third bank', HBAN='huntington|huntington bank', MTB='m and t bank|mt bank', RF='regions|regions bank', CFG='citizens|citizens bank', USB='us bank|us bancorp', PNC='pnc|pnc bank', TFC='truist', KIM='kimco', SPG='simon|simon property', O='realty income', PSA='public storage', SHW='sherwin williams', ACN='accenture', CTSH='cognizant', TSM='tsmc', LCID='lucid|lucid motors', CZR='caesars', SOUN='soundhound', TEM='tempus', DRS='leonardo', CPB='campbell|campbells soup|campbell soup', DECK='deckers|deckers outdoor', RL='polo|ralph lauren', TSCO='tractor supply', ULTA='ulta', WSM='williams sonoma', ORLY='oreilly|o reilly', TT='trane', OTIS='otis elevator|otis', SIRI='sirius|sirius xm', LYV='live nation', TKO='tko', HSY='hersheys|hershey', BSX='boston scientific', MDT='medtronic', NOW='service now|servicenow', KR='kroger', CL='colgate', CLX='clorox', FFIV='f5|f5 networks', GEN='norton|gen digital|gen')
ALIAS = {k.replace('_B','.B'): v.split('|') for k, v in ALIAS.items()}

desc = {}
for l in open(H/'sp500.txt'):
    t, f, d = l.rstrip('\n').split('|'); assert t not in desc, t; desc[t] = (f, d)
missing = [r['ticker'] for r in wiki if r['ticker'] not in desc]; extra = set(desc) - {r['ticker'] for r in wiki}
assert not missing and not extra, (missing, extra)
SOFT = {'Application Software', 'Systems Software'}
FOREIGN = {'Ireland','UK','United Kingdom','Switzerland','Bermuda','Netherlands','Singapore','Canada'}
co = []
for r in wiki:
    t = r['ticker']; f, d = desc[t]
    ex = 'Nasdaq' if t in nq else {'www.cboe.com':'Cboe','markets.cboe.com':'Cboe'}.get(r['listing_host'], 'NYSE')
    if r['industry'] in SOFT and 'S' not in f: f += 'S'
    y = re.search(r'\b(1[6-9]\d\d|20\d\d)\b', r['founded'])
    ys = [int(x) for x in re.findall(r'\b(1[6-9]\d\d|20\d\d)\b', r['founded'])]
    co.append(dict(t=t, n=NAMES.get(t) or tidy(r['name']), s=r['sector'], i=r['industry'], x=ex, sp=1, f=f, hq=r['hq'], y=min(ys) if ys else 0, d=d, a=ALIAS.get(t, [])))
sp = {c['t'] for c in co}
for l in open(H/'nasdaq_extra.txt'):
    t, f, s, i, n, d = l.rstrip('\n').split('|')
    if t not in nq: print('NOT ON NASDAQ, dropped:', t, n); continue
    assert t not in sp, t
    co.append(dict(t=t, n=n, s=s, i=i, x='Nasdaq', sp=0, f=f, hq='', y=0, d=d, a=ALIAS.get(t, [])))
    print(t, '|', n, '|', nq[t][:60])
views = {r['ticker']: int(r['views']) for r in csv.DictReader(open(H/'views.csv'))}
for c in co: c['v'] = views[c['t']]
have = {c['t'] for c in co}
# Descriptions must not give the name away.
GENERIC = set('the general american united first group energy international technologies systems global financial bank data digital water power health capital airlines air old public real texas southern western electric applied new best home packaging'.split())
for c in co:
    for w in re.findall(r"[a-z0-9]{4,}", c['n'].lower()):
        if w not in GENERIC and re.search(r'\b'+w+r"\b", c['d'].lower()): print('LEAK?', c['t'], c['n'], '|', c['d'])
bad = re.compile(r'warrant|\bunits?\b|\brights?\b|preferred|depositary shares?,? (each )?representing a|notes|debenture|% |closed end fund|\btrust preferred', re.I)
rest = []
for t, n in sorted(nq.items()):
    if t in have or bad.search(n) or not re.fullmatch('[A-Z]{1,5}', t): continue
    m = re.split(r' - | (?:Class [A-Z] )?(?:Common|Ordinary|American Deposit)', n)[0]
    m = re.sub(r',? (Inc|Corp|Corporation|Ltd|Limited|plc|PLC|N\.V|S\.A|Company|Co|Holdings Inc)\.?$', '', m).strip(' ,.')
    rest.append(f'{t}|{m}')
m = re.search(r'(\d\d)(\d\d)(\d{4})\d\d:', stamp)
asof = f'{m[3]}-{m[1]}-{m[2]}'
out = '// Generated by build/build.py. Do not edit by hand.\nconst AS_OF = %s;\nconst CO = [\n%s\n];\n// Other Nasdaq-listed companies: accepted as answers, no sector data.\nconst REST = %s;\n' % (
  json.dumps(asof), ',\n'.join(json.dumps(c, ensure_ascii=False, separators=(',',':')) for c in co), json.dumps('\n'.join(rest), ensure_ascii=False).replace('\\n', '\\n'))
(H.parent/'data.js').write_text(out)
print(len(co), 'companies;', len(rest), 'other Nasdaq;', len(out)//1024, 'KB; as of', asof)
