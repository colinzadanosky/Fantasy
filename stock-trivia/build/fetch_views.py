"""Writes views.csv: English Wikipedia page views in six sample hours (Wikimedia bulk files), used as a measure of how well known a company is."""
import csv, gzip, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
H = Path(__file__).parent
FIX = {'GOOG':'Google','GOOGL':'Google','ARM':'Arm Holdings','PDD':'PDD Holdings','GRAB':'Grab Holdings','ZM':'Zoom Communications','TEAM':'Atlassian','MSTR':'Strategy Inc','LI':'Li Auto','LCID':'Lucid Motors','SOFI':'SoFi','UPST':'Upstart (company)','AFRM':'Affirm Holdings','FUTU':'Futu Holdings','DOCU':'Docusign','EXEL':'Exelixis','POOL':'Pool Corporation','MTCH':'Match Group','CHKP':'Check Point','MKSI':'MKS Instruments','CRDO':'Credo Technology Group','NBIS':'Nebius Group','IREN':'IREN Limited','MARA':'MARA Holdings','CAKE':'The Cheesecake Factory','CROX':'Crocs','SIRI':'Sirius XM','CAR':'Avis Budget Group','HTZ':'Hertz Global Holdings','CELH':'Celsius Holdings','CPB':"Campbell's",'EWBC':'East West Bank','CG':'The Carlyle Group','WING':'Wingstop','TEM':'Tempus AI','SOUN':'SoundHound','OLLI':"Ollie's Bargain Outlet",'CZR':'Caesars Entertainment','INSM':'Insmed','WDFC':'WD-40','DBX':'Dropbox','KTOS':'Kratos Defense & Security Solutions','RGTI':'Rigetti Computing','JBLU':'JetBlue','SAIA':'Saia (company)','ALAB':'Astera Labs','MAT':'Mattel','Z':'Zillow','WIX':'Wix.com','MNDY':'Monday.com','BRK.B':'Berkshire Hathaway','MGM':'MGM Resorts International','PCG':'Pacific Gas and Electric Company','KEY':'KeyBank','FITB':'Fifth Third Bank','TSCO':'Tractor Supply Company','MSTR':'MicroStrategy','CHRW':'C. H. Robinson','JBHT':'J. B. Hunt','PODD':'Insulet','TLRY':'Tilray','PDD':'Pinduoduo','FIX':'Comfort Systems USA','COO':'Cooper Companies'}
title = {}
from bs4 import BeautifulSoup
s = BeautifulSoup(open(sys.argv[1]).read(), 'lxml')
for r in s.find('table', id='constituents').find_all('tr')[1:]:
    d = r.find_all('td'); title[d[0].get_text(strip=True)] = urllib.parse.unquote(d[1].a['href'].split('/wiki/')[1]).split('#')[0].replace('_', ' ')
for l in open(H/'nasdaq_extra.txt'):
    p = l.split('|'); title[p[0]] = p[4]
title.update({k: v for k, v in FIX.items() if k in title})
# Other titles the same company is read under.
ALSO = {'TFC':['Truist'],'KEYS':['Keysight'],'IREN':['IREN','Iren (company)'],'COO':['The Cooper Companies'],'SOUN':['SoundHound AI'],'UPST':['Upstart (software)','Upstart Holdings'],'UAL':['United Airlines'],'SIRI':['SiriusXM'],'SAIA':['Saia'],'TJX':['TJX','T.J. Maxx'],'CI':['The Cigna Group'],'TT':['Trane'],'EIX':['Southern California Edison'],'NI':['Columbia Gas'],'CAR':['Avis Car Rental'],'BEN':['Franklin Templeton'],'VST':['Vistra'],'RMD':['Resmed'],'PLUG':['Plug Power Inc.'],'INVH':['Invitation Homes Inc.']}
HOURS = ['20261208-150000', '20261209-210000', '20261210-020000', '20261214-180000', '20261215-130000', '20261216-230000']
WANT = {t.replace(' ', '_') for t in [*title.values(), *(a for v in ALSO.values() for a in v)]}
def hour(h):
    """Streams one hourly file and keeps only our articles (desktop and mobile)."""
    n = {}
    u = f'https://dumps.wikimedia.org/other/pageviews/{h[:4]}/{h[:4]}-{h[4:6]}/pageviews-{h}.gz'
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'ticker-trivia-build/1.0'}), timeout=60) as r, gzip.open(r) as f:
        for l in f:
            if l.startswith((b'en ', b'en.m ')):
                p = l.decode('utf-8', 'replace').split(' ')
                if p[1] in WANT: n[p[1]] = n.get(p[1], 0) + int(p[2])
            elif l > b'en.n': break
    return n
views = {}
with ThreadPoolExecutor(2) as ex:
    for n in ex.map(hour, HOURS):
        for k, v in n.items(): views[k] = views.get(k, 0) + v
def look(t): return views.get(t.replace(' ', '_'), 0)
rows = sorted(((look(v) + sum(map(look, ALSO.get(k, []))), k, v) for k, v in title.items()), reverse=True)
with open(H/'views.csv', 'w') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['ticker', 'views', 'article']); w.writerows((k, n, v) for n, k, v in rows)
print(rows[:25]); print('LOW', rows[-45:])
