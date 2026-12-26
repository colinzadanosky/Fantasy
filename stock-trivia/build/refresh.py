"""Downloads today's listings, rebuilds data.js and stops with an error if the result looks wrong.
The scheduled GitHub workflow runs this, then build/test.js, and publishes only if both succeed."""
import csv, datetime, json, re, shutil, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
H = Path(__file__).parent; DATA = H.parent/'data.js'
def stocks():
    s = DATA.read_text(); rows = json.loads('[' + s.split('const CO = [\n')[1].split('\n].map')[0] + ']')
    return {r[0]: r for r in rows}, re.search(r'AS_OF = "([\d-]+)"', s)[1]
def get(url, to):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'ticker-trivia-build/1.0'}), timeout=60) as r: return to.write_bytes(r.read())
        except OSError as e:
            if i == 3: raise
            print('retrying', url, e); time.sleep(5 * 2 ** i)
def run(*a): subprocess.run([sys.executable, *map(str, a)], check=True)
before, was = stocks()
with tempfile.TemporaryDirectory() as d:
    d = Path(d)
    get('https://en.wikipedia.org/wiki/List_of_S%26P_500_companies', d/'sp500.html'); run(H/'fetch_sp500.py', d/'sp500.html')
    get('https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt', d/'nasdaqlisted.txt')
    run(H/'fetch_listed.py', d); shutil.copy(d/'nasdaqlisted.txt', H/'nasdaqlisted.txt')
run(H/'build.py')
after, now = stocks()
new, gone = sorted(set(after) - set(before)), sorted(set(before) - set(after))
if now < was: sys.exit(f'listings went back in time: {was} to {now}')
if len(new) > 250 or len(gone) > 250: sys.exit(f'too much changed at once: {len(new)} new, {len(gone)} gone')
# Remember new companies for the "New on the market" line, then build again with them.
listed = {r['ticker']: r for r in csv.DictReader(open(H/'listed.csv'))}
fresh = [t for t in new if t in listed and not listed[t]['kind'] and listed[t]['exchange'] != 'OTC']
if fresh:
    with open(H/'new.csv', 'a') as f: f.writelines(f'{now},{t}\n' for t in fresh)
    run(H/'build.py')
print(f'{was} to {now}. New: {" ".join(new) or "none"}. Gone: {" ".join(gone) or "none"}.')
