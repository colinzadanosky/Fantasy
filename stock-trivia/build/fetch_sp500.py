"""Writes sp500_wikipedia.csv from a saved copy of Wikipedia's S&P 500 page. Companies that leave the index move to
sp500_former.csv, so their hand-written descriptions stay in use while they are still listed."""
import csv, re, sys, urllib.parse
from pathlib import Path
from bs4 import BeautifulSoup
H = Path(__file__).parent
COLS = 'ticker,name,sector,industry,hq,founded,listing_host'.split(',')
def read(f): return list(csv.DictReader(open(f))) if f.exists() else []
def write(f, rows):
    with open(f, 'w') as o: w = csv.DictWriter(o, COLS, lineterminator='\n'); w.writeheader(); w.writerows(rows)
table = BeautifulSoup(open(sys.argv[1], encoding='utf-8').read(), 'html.parser').find('table', id='constituents')
rows = []
for r in table.find_all('tr')[1:]:
    d = r.find_all('td'); x = [re.sub(r'\s+', ' ', re.sub(r'\[\s*\w+\s*\]', '', c.get_text())).strip() for c in d]
    rows.append(dict(zip(COLS, [x[0], x[1], x[2], x[3], x[4], x[7], urllib.parse.urlparse(d[0].a['href'] if d[0].a else '').netloc])))
tick = {r['ticker'] for r in rows}
assert 495 <= len(tick) <= 510 and all(r['name'] and r['sector'] for r in rows), f'unexpected S&P 500 table: {len(tick)} rows'
old, former = read(H/'sp500_wikipedia.csv'), read(H/'sp500_former.csv')
left = [r for r in old if r['ticker'] not in tick]
write(H/'sp500_former.csv', [r for r in former if r['ticker'] not in tick and r['ticker'] not in {x['ticker'] for x in left}] + left)
write(H/'sp500_wikipedia.csv', rows)
print('S&P 500 joined:', sorted(tick - {r['ticker'] for r in old}), 'left:', [r['ticker'] for r in left])
