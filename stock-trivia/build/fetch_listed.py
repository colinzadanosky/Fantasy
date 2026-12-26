"""Writes listed.csv: every company on a US exchange, plus large foreign companies traded over the counter.

Sources: Nasdaq Trader symbol directories; JerBouma/FinanceDatabase (MIT); rreichel3/US-Stock-Symbols.
Usage: python3 fetch_listed.py [folder holding already downloaded files]"""
import bz2, csv, io, json, re, sys, tempfile, urllib.request
from collections import Counter
from pathlib import Path
H = Path(__file__).parent
SRC = {'nasdaqlisted.txt': 'https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt', 'other.txt': 'https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt',
  'fd.bz2': 'https://raw.githubusercontent.com/JerBouma/FinanceDatabase/main/compression/equities.bz2',
  **{e + '.json': f'https://raw.githubusercontent.com/rreichel3/US-Stock-Symbols/main/{e}/{e}_full_tickers.json' for e in ('nasdaq', 'nyse', 'amex')}}
D = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tempfile.mkdtemp())
for f, u in SRC.items():
    if not (D/f).exists():
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'ticker-trivia-build/1.0'}), timeout=60) as r: (D/f).write_bytes(r.read())
csv.field_size_limit(10**9)
fd = {x['symbol']: x for x in csv.DictReader(io.TextIOWrapper(bz2.open(D/'fd.bz2'), encoding='utf-8')) if x['symbol'] and '.' not in x['symbol']}
scr = {x['symbol'].replace('/', '.').strip(): x for e in ('amex', 'nyse', 'nasdaq') for x in json.load(open(D/(e + '.json')))}
off = {}
for l in open(D/'nasdaqlisted.txt'):
    p = l.strip().split('|')
    if len(p) == 8 and p[0] != 'Symbol' and p[3] == 'N' and p[6] == 'N': off[p[0]] = ('Nasdaq', p[1])
EX = {'N': 'NYSE', 'A': 'NYSE American', 'P': 'NYSE Arca', 'Z': 'Cboe', 'F': 'NYSE Texas'}
for l in open(D/'other.txt'):
    p = l.strip().split('|')
    if len(p) == 8 and p[0] != 'ACT Symbol' and p[6] == 'N' and p[4] == 'N': off[p[0]] = (EX.get(p[2], 'NYSE'), p[1])
NOT = re.compile(r'warrant|\bunits?\b(?! repres)|\brights?\b|preferred|preference|notes? |notes$|debenture|\d% |closed end fund|\betn\b|subordinated|\bfund\b|1/\d+', re.I)
SPAC = re.compile(r'blank check|special purpose acquisition|business combination|shell company', re.I)
FUND = re.compile(r'closed[- ]end|mutual fund|fund launched|investment trust|exchange.traded', re.I)
STATE = dict(x.split(':') for x in 'AL:Alabama,AK:Alaska,AZ:Arizona,AR:Arkansas,CA:California,CO:Colorado,CT:Connecticut,DE:Delaware,DC:District of Columbia,FL:Florida,GA:Georgia,HI:Hawaii,ID:Idaho,IL:Illinois,IN:Indiana,IA:Iowa,KS:Kansas,KY:Kentucky,LA:Louisiana,ME:Maine,MD:Maryland,MA:Massachusetts,MI:Michigan,MN:Minnesota,MS:Mississippi,MO:Missouri,MT:Montana,NE:Nebraska,NV:Nevada,NH:New Hampshire,NJ:New Jersey,NM:New Mexico,NY:New York,NC:North Carolina,ND:North Dakota,OH:Ohio,OK:Oklahoma,OR:Oregon,PA:Pennsylvania,PR:Puerto Rico,RI:Rhode Island,SC:South Carolina,SD:South Dakota,TN:Tennessee,TX:Texas,UT:Utah,VT:Vermont,VA:Virginia,WA:Washington,WV:West Virginia,WI:Wisconsin,WY:Wyoming'.split(','))
SUFFIX = r"(,?\s+(Inc|Corp|Corporation|Incorporated|Ltd|Limited|plc|p\.l\.c|N\.?V|S\.?A|S\.?p\.?A|SE|AG|ASA|AB|L\.?P|LLC|L\.L\.C|Co|Company|S\.A\.B\. de C\.V|S\.A\. de C\.V|S\.A\.B)\b\.?)+$"
COMMON = set('inc corp ltd the plc common stock class ordinary shares holdings group company american depositary share limited corporation international global technologies financial energy capital partners and for new first'.split())
def words(s): return set(re.findall(r'[a-z0-9]{2,}', s.lower().replace('.', '').replace("'", ''))) - COMMON
def clean(n):
    n = re.split(r'\s+-\s+(?=.*(share|stock|unit|deposit))', n, flags=re.I)[0]
    n = re.split(r',?\s+(?:Sponsored |Series [A-Z] |\(?New\)? |Class [A-Z] |\d+ )*(?:Common\b|Ordinary\b|American Deposit|ADS\b|ADR\b|Depositary|Registered|Subordinate|Shares? of|Capital Stock|Deposi|NY Registry|Voting|Class [A-Z]\b)', n, flags=re.I)[0]
    n = re.sub(r'\s*\((The|DE|New|Delaware|Canada|Holding Company|MD|NV|Ireland)\)|\s*,?\s+The$|/[A-Z]{2,3}/?$|\s+Sponsored.*$', '', n.strip(), flags=re.I)
    n = re.sub(r'^The (?=\S+ \S)', '', n)
    m = re.sub(r'\s+(&|and)$', '', re.sub(SUFFIX, '', n).strip(' ,.'))
    return m if len(m) > 1 else n
def blurb(name, s):
    """First sentence of the summary, without the company's name, cut to a readable length."""
    s = re.sub(r'\s+', ' ', s or '').strip()
    if not s: return ''
    s = re.sub(r'\b(Inc|Corp|Ltd|Co|L\.P|N\.V|S\.A|U\.S|plc|p\.l\.c|No|St|Bros|S\.p\.A|D\.C|A\.G|Dr|Mr)\.', lambda m: m[0].replace('.', '\u2024'), s)
    s = re.split(r'(?<=[a-z0-9)\u2024])\. |; |\.$', s)[0].replace('\u2024', '.')
    key = [w for w in re.findall(r"[A-Za-z0-9&'.\-]+", name)]
    first = re.escape(key[0]) if key else ''
    m = re.match(rf'^(?:The )?{first}\b.{{0,70}}?(,? (?:together|along) with its [^,]+,|, (an? [^,]{{4,140}}),)?\s*(?:is|was|operates|engages|provides|develops|designs|manufactures|offers|owns|focuses|produces|sells|explores|acquires|invests|markets|creates|distributes|specializes|delivers|builds|runs|makes|supplies|researches|discovers|discover|holds|conducts|publishes|franchises|leases|originates|commercializes|serves|functions|acts|mines|processes|transports|primarily|currently|has|enables|helps|supports|underwrites|manages|purchases|constructs|connects|generates|transforms|treats|imports|offer|provide|develop)\b', s, re.I)
    if not m: return ''
    verb = re.search(r'(\S+)$', m[0])[1]
    rest = s[m.end():].strip()
    if verb.lower() in ('is', 'was'): t = rest
    else: t = verb + ' ' + rest
    t = re.sub(r'^(primarily|currently) ', '', t)
    t = re.sub(r'^(a|an|the) (holding )?company (that|which) ', '', t, flags=re.I)
    t = re.sub(r'^engages in ', '', t); t = re.sub(r'^the ', '', t) if verb.lower() not in ('is', 'was') else t
    t = re.sub(r'^operates as ', '', t); t = re.sub(r'\s+,', ',', t)
    if len(t) > 190:
        cut = max(t.rfind(c, 60, 188) for c in (', ', ' and ', ' in ', ' for ', ' that ', ' to '))
        t = t[:cut] if cut > 0 else ''
    t = re.sub(r'(,|\band|\bor|\bthe|\bof|\bin|\bfor|\bits|\bto|\bwith|\bas well as|\bincluding|\bsuch as|\ba|\ban)+$', '', t.strip(' ,;')).strip(' ,;.')
    if t.count('(') > t.count(')'): t = t[:t.rfind('(')].strip(' ,')
    gen = COMMON | set('health data software water bank banks real power oil gas mining gold insurance medical bio pharma pharmaceuticals therapeutics biosciences systems solutions digital home foods food resources products services american national united states general media communications networks electric industries industrial properties property realty trust bancorp bancshares royalty marine shipping solar steel air airlines china japan canada israel texas california entertainment education semiconductor'.split())
    for w in re.findall(r'[a-z0-9]{4,}', name.lower()):
        if w not in gen and re.search(r'\b' + w, t.lower()): return ''
    return (t[0].upper() + t[1:]) if len(t) >= 35 else ''
rows, seen = [], Counter()
def add(t, ex, name, x, q):
    s = x.get('summary') or ''; nm = clean(name)
    alt = clean(x.get('name') or '')
    if alt and words(alt) & words(nm) and len(alt) <= len(nm) + 6 and ex != 'OTC': nm = alt
    trust = not s or bool(words(nm) & words(s[:170])) or bool(re.sub(r'\W', '', nm.lower())[:6] in re.sub(r'\W', '', s[:120].lower()))
    kind = 'spac' if SPAC.search(s[:600]) and (x.get('sector') or 'Financials') == 'Financials' or re.search(r'acquisition (corp|co|ltd|limited|holdings|inc|group|i|v|x)', name, re.I) else 'fund' if FUND.search(s[:300]) else ''
    fl = '' if kind else ('A' if re.search(r'artificial intelligence|\bAI\b', s[:350]) or re.search(r'\bAI\b|\.ai\b', nm) else '') + ('Y' if re.search(r'cyber ?security', s[:350], re.I) else '')
    c = x.get('country') or q.get('country') or ''; city = x.get('city') or ''
    city = city.title() if city.isupper() else city
    hq = f"{city}, {STATE.get(x.get('state') or '', c) if c == 'United States' else c}" if city else ''
    if c == 'United States' and x.get('state') not in STATE: hq = ''
    try: cap = int(float(f"{float(q.get('marketCap') or 0) / 1e6:.3g}"))
    except ValueError: cap = 0
    size = x.get('market_cap') or ''
    seen[ex] += 1
    rows.append([t, nm, ex, x.get('sector') or '', x.get('industry') or '', hq, c, cap, size.replace(' Cap', ''), q.get('ipoyear') or '', kind, fl, blurb(nm, s) if trust and not kind else '', (x.get('cik') or '').lstrip('0')])
for t, (ex, name) in sorted(off.items()):
    if '$' in t or NOT.search(name) or not re.fullmatch(r'[A-Z]{1,5}(\.[A-Z])?', t): continue
    add(t, ex, name, fd.get(t.replace('.', '-')) or {}, scr.get(t) or {})
for t, x in sorted(fd.items()):
    if x['exchange'] in ('PNK', 'OQX', 'OQB') and x['market_cap'] in ('Mega Cap', 'Large Cap') and x['delisted'] != 'True' and x['country'] not in ('United States', '') and re.fullmatch('[A-Z]{4}[YF]', t) and t not in off:
        add(t, 'OTC', x['name'], x, {})
with open(H/'listed.csv', 'w') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow('ticker,name,exchange,sector,industry,hq,country,cap_musd,size,ipo,kind,flags,blurb,cik'.split(',')); w.writerows(rows)
print(len(rows), dict(seen), 'blurbs', sum(bool(r[12]) for r in rows), 'kinds', Counter(r[10] for r in rows))
